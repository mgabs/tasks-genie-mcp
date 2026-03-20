/**
 * @fileoverview Git-based Storage Provider for Genie
 * Each task is stored as a JSON file, tracked by git.
 */

import fs from 'fs';
import path from 'path';
import simpleGit, { SimpleGit } from 'simple-git';
import { Task, Annotation, TaskStatus } from './types.js';
import { StorageError, TaskNotFoundError } from './errors.js';
import { IStorageProvider } from './storage-interface.js';

export class GitStorageProvider implements IStorageProvider {
	private git: SimpleGit;
	private tasksDir: string;

	constructor(projectRoot: string) {
		this.tasksDir = path.join(projectRoot, '.genie', 'tasks');
		if (!fs.existsSync(this.tasksDir)) {
			fs.mkdirSync(this.tasksDir, { recursive: true });
		}
		// In some environments, simpleGit is exported as a module rather than a default function
		const initGit = typeof simpleGit === 'function' ? simpleGit : (simpleGit as any).default || simpleGit;
		this.git = initGit(projectRoot);
	}

	/**
	 * Persist a new task and commit
	 */
	async createTask(task: Task): Promise<void> {
		const filePath = this.getTaskPath(task.uuid);
		fs.writeFileSync(filePath, JSON.stringify(task, null, 2));
		
		try {
			await this.git.add(filePath);
			await this.git.commit(`feat(task): add task ${task.uuid.substring(0, 8)}`);
		} catch (error) {
			throw new StorageError(`Git commit failed for task ${task.uuid}`, error);
		}
	}

	/**
	 * Update task and commit
	 */
	async updateTask(task: Task): Promise<void> {
		const filePath = this.getTaskPath(task.uuid);
		if (!fs.existsSync(filePath)) {
			throw new TaskNotFoundError(task.uuid);
		}
		
		fs.writeFileSync(filePath, JSON.stringify(task, null, 2));
		
		try {
			await this.git.add(filePath);
			await this.git.commit(`fix(task): update task ${task.uuid.substring(0, 8)}`);
		} catch (error) {
			throw new StorageError(`Git update failed for task ${task.uuid}`, error);
		}
	}

	/**
	 * Delete task and commit
	 */
	async deleteTask(uuid: string): Promise<void> {
		const filePath = this.getTaskPath(uuid);
		if (!fs.existsSync(filePath)) {
			throw new TaskNotFoundError(uuid);
		}
		
		fs.unlinkSync(filePath);
		
		try {
			await this.git.add(filePath); // git rm if we're formal, but add --all or individual works
			await this.git.commit(`docs(task): delete task ${uuid.substring(0, 8)}`);
		} catch (error) {
			throw new StorageError(`Git delete failed for task ${uuid}`, error);
		}
	}

	/**
	 * Load all tasks from JSON files
	 */
	findTasks(filter: any): Task[] {
		const files = fs.readdirSync(this.tasksDir).filter(f => f.endsWith('.json'));
		return files.map(file => {
			const content = fs.readFileSync(path.join(this.tasksDir, file), 'utf8');
			return JSON.parse(content);
		});
	}

	/**
	 * Close (no-op for Git)
	 */
	close(): void {}

	private getTaskPath(uuid: string): string {
		return path.join(this.tasksDir, `${uuid}.json`);
	}
}
