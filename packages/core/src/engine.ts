/**
 * @fileoverview Main orchestrator for Genie Task DOM
 */

import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Task, TaskStatus } from './types.js';
import { SQLiteStorageProvider } from './storage.js';
import { IDManager } from './id-manager.js';
import { FilterCriteria, FilterParser, TaskFilter } from './filter.js';
import { TaskNotFoundError } from './errors.js';
import { SchemaValidator } from './schema.js';
import { WorkflowManager } from './workflow.js';
import { ConfigManager } from './config-manager.js';
import { HookManager, GenieHook } from './hook-manager.js';
import { ICodebaseProvider } from './codebase-interface.js';
import { LocalCodebaseProvider } from './local-codebase-provider.js';
import { ResearchService } from './research-service.js';
import { Orchestrator } from './orchestrator.js';
import { UrgencyService } from './urgency.js';

/**
 * The GenieEngine orchestrates task operations, storage, and ID management.
 * This is the primary interface for CLI and MCP interactions.
 */
export class GenieEngine {
	private storage: SQLiteStorageProvider;
	private idManager: IDManager;
	private filterParser: FilterParser;
	private taskFilter: TaskFilter;
	private schemaValidator: SchemaValidator;
	private workflowManager: WorkflowManager;
	private configManager: ConfigManager;
	private hookManager: HookManager;
	private urgencyService: UrgencyService;
	private codebaseProvider: ICodebaseProvider;
	private researchService?: ResearchService;
	private orchestrator?: Orchestrator;

	constructor(projectRoot: string) {
		const dbPath = path.join(projectRoot, '.genie', 'genie.db');
		
		this.storage = new SQLiteStorageProvider(dbPath);
		this.idManager = new IDManager();
		this.filterParser = new FilterParser();
		this.taskFilter = new TaskFilter();
		this.schemaValidator = new SchemaValidator();
		this.configManager = new ConfigManager(projectRoot);
		this.workflowManager = new WorkflowManager(this.configManager.getWorkflowConfig());
		this.hookManager = new HookManager(projectRoot);
		this.urgencyService = new UrgencyService();
		this.codebaseProvider = new LocalCodebaseProvider(projectRoot);
		this.refreshIDs();
	}

	/**
	 * Set the AI Orchestrator for the engine.
	 */
	setOrchestrator(orchestrator: Orchestrator): void {
		this.orchestrator = orchestrator;
		this.researchService = new ResearchService(orchestrator, this.codebaseProvider);
	}

	/**
	 * Get the orchestrator
	 */
	getOrchestrator(): Orchestrator | undefined {
		return this.orchestrator;
	}

	/**
	 * Get the research service
	 */
	getResearchService(): ResearchService | undefined {
		return this.researchService;
	}

	/**
	 * Get the config manager
	 */
	getConfigManager(): ConfigManager {
		return this.configManager;
	}

	/**
	 * Reload tasks from storage and update ID mappings
	 */
	refreshIDs(): void {
		const allTasks = this.storage.findTasks({});
		this.idManager.refreshIDs(allTasks);
	}

	/**
	 * Add a new task
	 */
	addTask(description: string, options: Partial<Task> = {}): Task {
		const now = new Date().toISOString();
		
		// 1. Initial State from Workflow
		const status = (options.status as TaskStatus) || (this.workflowManager.getInitialState() as TaskStatus);
		
		// 2. Validate UDAs against Schema
		const uda = options.uda || {};
		const schema = this.configManager.getUDASchema();
		if (Object.keys(schema).length > 0) {
			this.schemaValidator.validate(uda, schema);
		}

		const task: Task = {
			uuid: uuidv4(),
			description,
			status,
			entry: now,
			modified: now,
			depends: options.depends || [],
			tags: options.tags || [],
			uda,
			annotations: options.annotations || [],
			...options
		};

		this.hookManager.runHook(GenieHook.PRE_ADD, task);
		this.storage.createTask(task);
		this.hookManager.runHook(GenieHook.POST_ADD, task);
		
		this.refreshIDs();
		
		// Set short ID for display
		task.id = this.idManager.getID(task.uuid);
		return task;
	}

	/**
	 * List tasks based on a filter
	 * @param filter - Either FilterCriteria or an array of string filter arguments (Taskwarrior-style)
	 */
	listTasks(filter: FilterCriteria | string[] = []): Task[] {
		let criteria: FilterCriteria;
		
		if (Array.isArray(filter)) {
			criteria = this.filterParser.parse(filter);
		} else {
			criteria = filter;
		}

		// Initial load of all tasks (Phase 1)
		const allTasks = this.storage.findTasks({});
		
		// Apply filtering engine
		const filteredTasks = this.taskFilter.apply(allTasks, criteria);
		
		// Calculate urgency and sort
		const sortedTasks = this.urgencyService.sortByUrgency(filteredTasks);
		
		// Enrich with short IDs
		return sortedTasks.map(task => ({
			...task,
			id: this.idManager.getID(task.uuid)
		}));
	}

	/**
	 * Transition a task status
	 */
	transitionTask(identifier: string | number, nextStatus: string): void {
		const uuid = this.resolveUUID(identifier);
		const tasks = this.storage.findTasks({});
		const task = tasks.find(t => t.uuid === uuid);

		if (!task) {
			throw new TaskNotFoundError(String(identifier));
		}

		// 1. Validate Workflow Transition
		this.workflowManager.validateTransition(task.status, nextStatus);

		const now = new Date().toISOString();
		task.status = nextStatus as TaskStatus;
		task.modified = now;

		if (this.workflowManager.isTerminal(nextStatus)) {
			task.end = now;
		}

		this.storage.updateTask(task);
		this.refreshIDs();
	}

	/**
	 * Mark a task as completed
	 */
	completeTask(identifier: string | number): void {
		this.transitionTask(identifier, TaskStatus.COMPLETED);
	}

	/**
	 * Modify an existing task
	 */
	modifyTask(identifier: string | number, updates: Partial<Task>): void {
		const uuid = this.resolveUUID(identifier);
		const tasks = this.storage.findTasks({});
		const task = tasks.find(t => t.uuid === uuid);

		if (!task) {
			throw new TaskNotFoundError(String(identifier));
		}

		// 1. Validate Status Transition if status is being updated
		if (updates.status && updates.status !== task.status) {
			this.workflowManager.validateTransition(task.status, updates.status);
		}

		// 2. Validate UDAs against Schema if UDAs are being updated
		if (updates.uda) {
			const mergedUDA = { ...task.uda, ...updates.uda };
			const schema = this.configManager.getUDASchema();
			if (Object.keys(schema).length > 0) {
				this.schemaValidator.validate(mergedUDA, schema);
			}
		}

		const updatedTask = {
			...task,
			...updates,
			uuid, // Ensure UUID remains unchanged
			modified: new Date().toISOString()
		};

		this.hookManager.runHook(GenieHook.PRE_MODIFY, updatedTask);
		this.storage.updateTask(updatedTask);
		this.hookManager.runHook(GenieHook.POST_MODIFY, updatedTask);
		
		this.refreshIDs();
	}

	/**
	 * Delete a task
	 */
	deleteTask(identifier: string | number): void {
		const uuid = this.resolveUUID(identifier);
		const tasks = this.storage.findTasks({});
		const task = tasks.find(t => t.uuid === uuid);

		if (task) {
			this.hookManager.runHook(GenieHook.PRE_DELETE, task);
			this.storage.deleteTask(uuid);
			this.hookManager.runHook(GenieHook.POST_DELETE, task);
		}

		this.refreshIDs();
	}

	/**
	 * Resolve either a short ID (number) or UUID (string) to a UUID
	 */
	private resolveUUID(identifier: string | number): string {
		if (typeof identifier === 'number') {
			const uuid = this.idManager.getUUID(identifier);
			if (!uuid) {
				throw new TaskNotFoundError(String(identifier));
			}
			return uuid;
		}
		return identifier;
	}

	/**
	 * Close database connection
	 */
	close(): void {
		this.storage.close();
	}
}
