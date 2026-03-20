/**
 * @fileoverview Supabase Storage Provider for Genie (Team Sync)
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Task, Annotation, TaskStatus } from './types.js';
import { StorageError, TaskNotFoundError } from './errors.js';
import { IStorageProvider } from './storage-interface.js';

export class SupabaseStorageProvider implements IStorageProvider {
	private supabase: SupabaseClient;

	constructor(url: string, key: string) {
		this.supabase = createClient(url, key);
	}

	/**
	 * Create a new task in Supabase
	 */
	async createTask(task: Task): Promise<void> {
		const { error } = await this.supabase
			.from('tasks')
			.insert({
				uuid: task.uuid,
				description: task.description,
				status: task.status,
				entry: task.entry,
				modified: task.modified,
				tags: task.tags,
				depends: task.depends,
				uda: task.uda
			});

		if (error) {
			throw new StorageError(`Supabase insert failed for task ${task.uuid}`, error);
		}
	}

	/**
	 * Update task in Supabase
	 */
	async updateTask(task: Task): Promise<void> {
		const { error } = await this.supabase
			.from('tasks')
			.update({
				description: task.description,
				status: task.status,
				modified: task.modified,
				tags: task.tags,
				depends: task.depends,
				uda: task.uda,
				end: task.end,
				due: task.due
			})
			.eq('uuid', task.uuid);

		if (error) {
			throw new StorageError(`Supabase update failed for task ${task.uuid}`, error);
		}
	}

	/**
	 * Delete task by UUID
	 */
	async deleteTask(uuid: string): Promise<void> {
		const { error } = await this.supabase
			.from('tasks')
			.delete()
			.eq('uuid', uuid);

		if (error) {
			throw new StorageError(`Supabase delete failed for task ${uuid}`, error);
		}
	}

	/**
	 * Load tasks from Supabase
	 */
	async findTasks(filter: any): Promise<Task[]> {
		const { data, error } = await this.supabase
			.from('tasks')
			.select('*');

		if (error) {
			throw new StorageError('Supabase select failed', error);
		}

		return (data || []).map((row: any) => ({
			uuid: row.uuid,
			description: row.description,
			status: row.status as TaskStatus,
			entry: row.entry,
			modified: row.modified,
			tags: row.tags || [],
			depends: row.depends || [],
			uda: row.uda || {},
			annotations: [], // Annotations would be a separate table
			due: row.due,
			end: row.end
		}));
	}

	/**
	 * Close
	 */
	close(): void {}
}
