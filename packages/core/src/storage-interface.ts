/**
 * @fileoverview Storage Provider Interface for Genie
 */

import { Task } from './types.js';

/**
 * Common interface for all Genie storage backends
 */
export interface IStorageProvider {
	/**
	 * Persist a new task
	 */
	createTask(task: Task): Promise<void> | void;

	/**
	 * Update an existing task
	 */
	updateTask(task: Task): Promise<void> | void;

	/**
	 * Delete a task by UUID
	 */
	deleteTask(uuid: string): Promise<void> | void;

	/**
	 * Load tasks based on a filter
	 */
	findTasks(filter: any): Promise<Task[]> | Task[];

	/**
	 * Clean up and close storage
	 */
	close(): Promise<void> | void;
}
