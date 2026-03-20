/**
 * @fileoverview SQLite storage provider for Genie
 */

import Database from 'better-sqlite3';
import { Task, Annotation, TaskStatus } from './types.js';
import { StorageError, TaskNotFoundError } from './errors.js';
import { IStorageProvider } from './storage-interface.js';

import fs from 'fs';
import path from 'path';

/**
 * Filter expression structure (stub for Phase 1)
 */
export interface FilterExpression {
	[key: string]: any;
}

/**
 * SQLite implementation of task persistence
 */
export class SQLiteStorageProvider implements IStorageProvider {
	private db: Database.Database;

	constructor(dbPath: string) {
		const dir = path.dirname(dbPath);
		if (!fs.existsSync(dir)) {
			fs.mkdirSync(dir, { recursive: true });
		}
		this.db = new Database(dbPath);
		this.initializeSchema();
	}

	/**
	 * Setup required tables if they don't exist
	 */
	private initializeSchema(): void {
		const schema = `
			CREATE TABLE IF NOT EXISTS tasks (
				uuid TEXT PRIMARY KEY,
				description TEXT NOT NULL,
				status TEXT NOT NULL,
				entry TEXT NOT NULL,
				modified TEXT NOT NULL,
				end TEXT,
				due TEXT,
				tags TEXT, -- JSON array
				depends TEXT, -- JSON array
				uda TEXT -- JSON object
			);

			CREATE TABLE IF NOT EXISTS annotations (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				task_uuid TEXT NOT NULL,
				entry TEXT NOT NULL,
				description TEXT NOT NULL,
				FOREIGN KEY (task_uuid) REFERENCES tasks (uuid) ON DELETE CASCADE
			);

			CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status);
		`;

		try {
			this.db.exec(schema);
		} catch (error) {
			throw new StorageError('Failed to initialize database schema', error);
		}
	}

	/**
	 * Persist a new task
	 */
	createTask(task: Task): void {
		const stmt = this.db.prepare(`
			INSERT INTO tasks (uuid, description, status, entry, modified, end, due, tags, depends, uda)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`);

		try {
			this.db.transaction(() => {
				stmt.run(
					task.uuid,
					task.description,
					task.status,
					task.entry,
					task.modified,
					task.end || null,
					task.due || null,
					JSON.stringify(task.tags),
					JSON.stringify(task.depends),
					JSON.stringify(task.uda)
				);

				if (task.annotations.length > 0) {
					const annStmt = this.db.prepare(`
						INSERT INTO annotations (task_uuid, entry, description)
						VALUES (?, ?, ?)
					`);
					for (const ann of task.annotations) {
						annStmt.run(task.uuid, ann.entry, ann.description);
					}
				}
			})();
		} catch (error) {
			throw new StorageError(`Failed to create task ${task.uuid}`, error);
		}
	}

	/**
	 * Update an existing task
	 */
	updateTask(task: Task): void {
		const stmt = this.db.prepare(`
			UPDATE tasks
			SET description = ?, status = ?, modified = ?, end = ?, due = ?, tags = ?, depends = ?, uda = ?
			WHERE uuid = ?
		`);

		try {
			this.db.transaction(() => {
				const info = stmt.run(
					task.description,
					task.status,
					task.modified,
					task.end || null,
					task.due || null,
					JSON.stringify(task.tags),
					JSON.stringify(task.depends),
					JSON.stringify(task.uda),
					task.uuid
				);

				if (info.changes === 0) {
					throw new TaskNotFoundError(task.uuid);
				}

				// Simplify annotations update by replacing all
				this.db.prepare('DELETE FROM annotations WHERE task_uuid = ?').run(task.uuid);
				const annStmt = this.db.prepare(`
					INSERT INTO annotations (task_uuid, entry, description)
					VALUES (?, ?, ?)
				`);
				for (const ann of task.annotations) {
					annStmt.run(task.uuid, ann.entry, ann.description);
				}
			})();
		} catch (error) {
			if (error instanceof TaskNotFoundError) throw error;
			throw new StorageError(`Failed to update task ${task.uuid}`, error);
		}
	}

	/**
	 * Delete a task by UUID
	 */
	deleteTask(uuid: string): void {
		const stmt = this.db.prepare('DELETE FROM tasks WHERE uuid = ?');
		try {
			const info = stmt.run(uuid);
			if (info.changes === 0) {
				throw new TaskNotFoundError(uuid);
			}
		} catch (error) {
			if (error instanceof TaskNotFoundError) throw error;
			throw new StorageError(`Failed to delete task ${uuid}`, error);
		}
	}

	/**
	 * Load tasks based on filter (stub)
	 */
	findTasks(filter: FilterExpression): Task[] {
		// Currently returns all tasks as a simple implementation
		const rows = this.db.prepare('SELECT * FROM tasks').all() as any[];
		
		return rows.map(row => {
			const annotations = this.db.prepare('SELECT entry, description FROM annotations WHERE task_uuid = ?')
				.all(row.uuid) as Annotation[];

			return {
				uuid: row.uuid,
				description: row.description,
				status: row.status as TaskStatus,
				entry: row.entry,
				modified: row.modified,
				end: row.end || undefined,
				due: row.due || undefined,
				tags: JSON.parse(row.tags),
				depends: JSON.parse(row.depends),
				uda: JSON.parse(row.uda),
				annotations
			};
		});
	}

	/**
	 * Clean up
	 */
	close(): void {
		this.db.close();
	}
}
