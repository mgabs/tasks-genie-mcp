/**
 * @fileoverview Tasks Genie MCP Gateway
 */

import { FastMCP } from 'fastmcp';
import { z } from 'zod';
import { 
	GenieEngine, 
	TaskStatus, 
	getDbPath, 
	Orchestrator, 
	MCPSamplingProvider, 
	DirectAIProvider, 
	GenieStage, 
	AIProvider,
	TaskExpander,
	PRDParser,
	DependencyDetector
} from '@genie/core';

// Initialize the engine with the standard DB path
const projectRoot = process.cwd();
const engine = new GenieEngine(projectRoot);

// Create FastMCP server
const server = new FastMCP({ name: 'Genie Task Manager', version: '0.1.0' });

// Setup Orchestrator with providers from config + IDE sampling
const configuredProviders = engine.getConfigManager().getProviders();
const providers: AIProvider[] = [];

// Helper to create the IDE sampling function
const createSampler = () => async (prompt: string, options: any) => {
	// Bypass TS checks since fastmcp sampling API varies by version
	const client = (server as any).server || (server as any).client || (server as any)._mcpServer;
	if (client && typeof client.createMessage === 'function') {
		const response = await client.createMessage({
			messages: [{ role: 'user', content: { type: 'text', text: prompt } }],
			maxTokens: options?.maxTokens || 2000,
			modelPreferences: options?.model ? { hints: [{ name: options.model }] } : undefined
		});
		return {
			content: response.content.text,
			model: response.model,
		};
	}
	throw new Error('IDE Sampling is not available on this MCP server instance.');
};

// 1. Process all configured providers
configuredProviders.forEach(p => {
	if (p.type === 'anthropic' || p.type === 'openai') {
		// Only add direct provider if we have a key (explicit or env)
		if (p.apiKey) {
			providers.push(new DirectAIProvider(p.name, p.type as any, p.defaultModel, p.apiKey));
		} else {
			// Fallback: If direct provider is configured but missing key, 
			// use IDE sampling for this named provider but with its default model!
			providers.push(new MCPSamplingProvider(p.name, createSampler(), p.defaultModel));
		}
	} else if (p.type === 'ide-client') {
		providers.push(new MCPSamplingProvider(p.name, createSampler(), p.defaultModel));
	}
});

// 2. Ensure the standard 'ide-client' always exists as a base fallback
if (!providers.find(p => p.name === 'ide-client')) {
	providers.push(new MCPSamplingProvider('ide-client', createSampler(), 'auto'));
}

const orchestrator = new Orchestrator({
	providers,
	routing: engine.getConfigManager().getModelRouting() as any
});

// Ensure default routing if empty
if (Object.keys(orchestrator.getAvailableProviders()).length > 0) {
	const routing = engine.getConfigManager().getModelRouting();
	[GenieStage.STRATEGY, GenieStage.EXPANSION, GenieStage.REFINEMENT, GenieStage.AUTO_DEPENDENCY].forEach(stage => {
		if (!routing[stage]) {
			orchestrator.setRouting(stage, 'ide-client');
		}
	});
}

engine.setOrchestrator(orchestrator);

/**
 * Tool: list_tasks
 * Returns a list of pending tasks with their short IDs
 */
server.addTool({
	name: 'list_tasks',
	description: 'List tasks with optional filters (e.g., status:pending +urgent).',
	parameters: z.object({
		filters: z.array(z.string()).optional().describe('Filter expressions like +tag, status:pending, or key:value')
	}),
	execute: async ({ filters }) => {
		const tasks = engine.listTasks(filters || ['status:pending']);
		
		return JSON.stringify({
			tasks: tasks.map((t: any) => ({
				id: t.id,
				uuid: t.uuid,
				description: t.description,
				status: t.status,
				tags: t.tags,
				uda: t.uda,
				due: t.due
			})),
			count: tasks.length
		});
	}
});

/**
 * Tool: add_task
 * Create a new task
 */
server.addTool({
	name: 'add_task',
	description: 'Add a new task to the system. Returns the created task with its ID.',
	parameters: z.object({
		description: z.string().describe('Short summary of what needs to be done'),
		tags: z.array(z.string()).optional().describe('Labels to organize the task'),
		uda: z.record(z.any()).optional().describe('User-defined attributes (e.g., priority, project)'),
		due: z.string().optional().describe('Due date in ISO format')
	}),
	execute: async (params) => {
		const task = engine.addTask(params.description, {
			tags: params.tags,
			uda: params.uda,
			due: params.due
		});

		return JSON.stringify({
			success: true,
			task: {
				id: task.id,
				uuid: task.uuid,
				description: task.description
			}
		});
	}
});

/**
 * Tool: complete_task
 * Mark a task as completed
 */
server.addTool({
	name: 'complete_task',
	description: 'Mark a task as completed using its short ID.',
	parameters: z.object({
		id: z.number().describe('The short numeric ID of the task from the list')
	}),
	execute: async ({ id }) => {
		try {
			engine.completeTask(id);
			return JSON.stringify({ success: true, message: `Task ${id} marked as completed.` });
		} catch (error: any) {
			return JSON.stringify({ success: false, error: error.message });
		}
	}
});

/**
 * Tool: modify_task
 * Update task fields
 */
server.addTool({
	name: 'modify_task',
	description: 'Modify an existing task attributes or description.',
	parameters: z.object({
		id: z.number().describe('The short numeric ID of the task'),
		description: z.string().optional(),
		tags: z.array(z.string()).optional(),
		uda: z.record(z.any()).optional(),
		due: z.string().optional()
	}),
	execute: async ({ id, ...updates }) => {
		try {
			engine.modifyTask(id, updates);
			return JSON.stringify({ success: true, message: `Task ${id} updated.` });
		} catch (error: any) {
			return JSON.stringify({ success: false, error: error.message });
		}
	}
});

/**
 * Tool: delete_task
 * Remove a task
 */
server.addTool({
	name: 'delete_task',
	description: 'Permanently remove a task from the system.',
	parameters: z.object({
		id: z.number().describe('The short numeric ID of the task')
	}),
	execute: async ({ id }) => {
		try {
			engine.deleteTask(id);
			return JSON.stringify({ success: true, message: `Task ${id} deleted.` });
		} catch (error: any) {
			return JSON.stringify({ success: false, error: error.message });
		}
	}
});

/**
 * Tool: expand_task
 * Use AI to break a task into subtasks
 */
server.addTool({
	name: 'expand_task',
	description: 'Break down a task into smaller, actionable subtasks using AI.',
	parameters: z.object({
		id: z.number().describe('The short numeric ID of the parent task'),
		context: z.string().optional().describe('Additional project context for the AI'),
		model: z.string().optional().default('auto').describe('The specific model to use (e.g., "gpt-4o", "claude-3-5-sonnet") or "auto"')
	}),
	execute: async ({ id, context, model }) => {
		const orchestrator = engine.getOrchestrator();
		if (!orchestrator) {
			return JSON.stringify({ success: false, error: 'AI Orchestrator not initialized' });
		}

		const expander = new TaskExpander(orchestrator, engine);
		const subtasks = await expander.expandTask(id, context, { model });

		return JSON.stringify({
			success: true,
			subtasks: subtasks.map((t: any) => ({
				id: t.id,
				uuid: t.uuid,
				description: t.description
			})),
			count: subtasks.length
		});
	}
});

/**
 * Tool: parse_prd
 * Transform PRD text into a task graph
 */
server.addTool({
	name: 'parse_prd',
	description: 'Convert a Product Requirements Document (PRD) into a set of structured tasks and dependencies.',
	parameters: z.object({
		prdText: z.string().describe('The full text of the PRD'),
		model: z.string().optional().default('auto').describe('The specific model to use (e.g., "gpt-4o", "claude-3-5-sonnet") or "auto"')
	}),
	execute: async ({ prdText, model }) => {
		const orchestrator = engine.getOrchestrator();
		if (!orchestrator) {
			return JSON.stringify({ success: false, error: 'AI Orchestrator not initialized' });
		}

		const parser = new PRDParser(orchestrator, engine);
		const tasks = await parser.parseToTasks(prdText, { model });

		return JSON.stringify({
			success: true,
			tasks: tasks.map((t: any) => ({
				id: t.id,
				uuid: t.uuid,
				description: t.description
			})),
			count: tasks.length
		});
	}
});

/**
 * Tool: detect_dependencies
 * Use AI to automatically link related tasks
 */
server.addTool({
	name: 'detect_dependencies',
	description: 'Analyze all pending tasks and automatically detect/link dependencies using AI.',
	parameters: z.object({
		model: z.string().optional().default('auto').describe('The specific model to use (e.g., "gpt-4o") or "auto"')
	}),
	execute: async ({ model }) => {
		const orchestrator = engine.getOrchestrator();
		if (!orchestrator) {
			return JSON.stringify({ success: false, error: 'AI Orchestrator not initialized' });
		}

		const detector = new DependencyDetector(orchestrator, engine);
		const links = await detector.detectDependencies({ model });

		return JSON.stringify({
			success: true,
			linksCreated: links.length,
			links: links
		});
	}
});

/**
 * Tool: research_and_expand_task
 * One-click research + subtask creation
 */
server.addTool({
	name: 'research_and_expand_task',
	description: 'Autonomously research a task using the codebase and then break it into actionable subtasks.',
	parameters: z.object({
		id: z.number().describe('The short numeric ID of the parent task'),
		model: z.string().optional().default('auto').describe('The model to use for research and expansion')
	}),
	execute: async ({ id, model }) => {
		const orchestrator = engine.getOrchestrator();
		const researcher = engine.getResearchService();
		
		if (!orchestrator || !researcher) {
			return JSON.stringify({ success: false, error: 'AI services not initialized' });
		}

		// 1. Get task details
		const tasks = engine.listTasks();
		const parent = tasks.find((t: any) => t.id === id);
		if (!parent) return JSON.stringify({ success: false, error: `Task ${id} not found` });

		// 2. Perform automated research
		const researchContext = await researcher.researchTask(parent.description);
		const contextStr = researchContext.files.map((f: any) => `File: ${f.path}\nContent:\n${f.content}`).join('\n\n');

		// 3. Expand task using research
		const expander = new TaskExpander(orchestrator, engine);
		const subtasks = await expander.expandTask(id, contextStr, { model });

		return JSON.stringify({
			success: true,
			researchPerformed: researchContext.files.map((f: any) => f.path),
			subtasks: subtasks.map((t: any) => ({
				id: t.id,
				description: t.description
			}))
		});
	}
});

/**
 * Tool: get_config
 * Retrieve current Genie configuration
 */
server.addTool({
	name: 'get_config',
	description: 'Retrieve the current Genie configuration, including UDA schemas, workflows, and AI routing.',
	parameters: z.object({}),
	execute: async () => {
		const configManager = engine.getConfigManager();
		return JSON.stringify({
			udas: configManager.getUDASchema(),
			workflow: configManager.getWorkflowConfig(),
			routing: configManager.getModelRouting(),
			providers: configManager.getProviders().map(p => ({ ...p, apiKey: p.apiKey ? '***' : undefined }))
		});
	}
});

/**
 * Tool: update_config
 * Update Genie configuration
 */
server.addTool({
	name: 'update_config',
	description: 'Update Genie configuration settings like UDAs, AI model routing, or workflow states.',
	parameters: z.object({
		uda: z.object({
			key: z.string(),
			schema: z.any()
		}).optional().describe('Add or update a User-Defined Attribute schema'),
		routing: z.object({
			stage: z.nativeEnum(GenieStage),
			provider: z.string()
		}).optional().describe('Update AI routing for a specific stage'),
		workflow: z.any().optional().describe('Update the entire workflow state machine configuration')
	}),
	execute: async ({ uda, routing, workflow }) => {
		const configManager = engine.getConfigManager();
		
		if (uda) {
			configManager.setUDA(uda.key, uda.schema);
		}
		
		if (routing) {
			configManager.setRouting(routing.stage, routing.provider);
			// Refresh orchestrator if routing changed
			const orchestrator = engine.getOrchestrator();
			if (orchestrator) {
				orchestrator.setRouting(routing.stage, routing.provider);
			}
		}

		if (workflow) {
			configManager.setWorkflow(workflow);
		}

		return JSON.stringify({ success: true, message: 'Configuration updated successfully.' });
	}
});

/**
 * Resource: genie_config
 * Expose current configuration as a resource
 */
server.addResource({
	uri: 'genie://config',
	name: 'Genie Configuration',
	description: 'The current configuration for the Genie task management system.',
	mimeType: 'application/json',
	async load() {
		const configManager = engine.getConfigManager();
		return {
			text: JSON.stringify({
				udas: configManager.getUDASchema(),
				workflow: configManager.getWorkflowConfig(),
				routing: configManager.getModelRouting(),
				providers: configManager.getProviders().map(p => ({ ...p, apiKey: p.apiKey ? '***' : undefined }))
			}, null, 2)
		};
	}
});

/**
 * Prompt: setup_genie
 * Guide the user through Genie configuration
 */
server.addPrompt({
	name: 'setup_genie',
	description: 'A prompt to help the user configure Genie task management for their project.',
	arguments: [],
	load: async () => {
		return {
			messages: [
				{
					role: 'user',
					content: {
						type: 'text',
						text: 'I want to set up Genie task management for this project. Please help me define my User-Defined Attributes (UDAs), custom workflow states, and AI model routing. What information do you need from me?'
					}
				}
			]
		};
	}
});

/**
 * Tool: get_summary
 * High-level project progress report
 */
server.addTool({
	name: 'get_summary',
	description: 'Get a high-level summary of project progress, including completion rates and urgent tasks.',
	parameters: z.object({}),
	execute: async () => {
		const allTasks = engine.listTasks([]);
		const total = allTasks.length;
		const completed = allTasks.filter(t => t.status === TaskStatus.COMPLETED).length;
		const pending = allTasks.filter(t => t.status === TaskStatus.PENDING).length;
		const urgent = allTasks.filter(t => (t.urgency || 0) > 10).slice(0, 5);

		return JSON.stringify({
			stats: {
				total,
				completed,
				pending,
				completionRate: total > 0 ? `${Math.round((completed / total) * 100)}%` : '0%'
			},
			mostUrgent: urgent.map(t => ({
				id: t.id,
				description: t.description,
				urgency: t.urgency
			}))
		});
	}
});

// Start the server
server.start({ transportType: 'stdio' });
