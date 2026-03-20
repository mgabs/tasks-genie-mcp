/**
 * @fileoverview Sequential ID management for Genie (Taskwarrior-style)
 */

import { Task, TaskStatus } from './types.js';

/**
 * Manages the mapping between sequential short IDs and globally unique UUIDs.
 * Only 'active' tasks (pending, waiting, recurring) typically get a short ID.
 */
export class IDManager {
	private idToUuid: Map<number, string> = new Map();
	private uuidToId: Map<string, number> = new Map();

	/**
	 * Re-calculate the ID mapping based on current active tasks.
	 * Sequential IDs are typically assigned to pending tasks in entry order.
	 */
	refreshIDs(tasks: Task[]): void {
		this.idToUuid.clear();
		this.uuidToId.clear();

		const activeTasks = tasks
			.filter(t => t.status === TaskStatus.PENDING || t.status === TaskStatus.WAITING || t.status === TaskStatus.RECURRING)
			.sort((a, b) => a.entry.localeCompare(b.entry));

		activeTasks.forEach((task, index) => {
			const shortId = index + 1;
			this.idToUuid.set(shortId, task.uuid);
			this.uuidToId.set(task.uuid, shortId);
		});
	}

	/**
	 * Get the UUID associated with a short ID
	 */
	getUUID(id: number): string | undefined {
		return this.idToUuid.get(id);
	}

	/**
	 * Get the short ID associated with a UUID
	 */
	getID(uuid: string): number | undefined {
		return this.uuidToId.get(uuid);
	}

	/**
	 * Get all active IDs
	 */
	getAllIDs(): number[] {
		return Array.from(this.idToUuid.keys()).sort((a, b) => a - b);
	}

	/**
	 * Get the total count of mapped tasks
	 */
	get size(): number {
		return this.idToUuid.size;
	}
}
