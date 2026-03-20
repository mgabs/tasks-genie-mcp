/**
 * @fileoverview Urgency calculation service for Genie tasks
 */

import { Task, TaskStatus } from './types.js';

/**
 * Service to calculate the urgency coefficient of a task.
 * Higher coefficients move tasks to the top of the list.
 */
export class UrgencyService {
	/**
	 * Calculate urgency for a single task
	 */
	calculate(task: Task): number {
		let urgency = 0;

		// 1. Status Factor
		if (task.status === TaskStatus.PENDING) urgency += 4.0;
		if (task.status === TaskStatus.WAITING) urgency -= 3.0;

		// 2. Priority Factor (Common UDA)
		const priority = task.uda.priority || '';
		if (priority === 'high' || priority === 'H') urgency += 6.0;
		else if (priority === 'medium' || priority === 'M') urgency += 3.9;
		else if (priority === 'low' || priority === 'L') urgency += 1.8;

		// 3. Due Date Factor
		if (task.due) {
			const dueDate = new Date(task.due);
			const now = new Date();
			const diffDays = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

			if (diffDays < 0) urgency += 12.0; // Overdue
			else if (diffDays < 1) urgency += 10.0; // Due today
			else if (diffDays < 7) urgency += 5.0; // Due this week
		}

		// 4. Tags Factor
		if (task.tags.includes('next')) urgency += 15.0;
		if (task.tags.includes('urgent')) urgency += 10.0;

		// 5. Dependency Factor
		if (task.depends && task.depends.length > 0) {
			urgency -= 5.0; // Blocked tasks are less urgent to start
		}

		// 6. Age Factor (Very slight boost for older tasks)
		const ageDays = (new Date().getTime() - new Date(task.entry).getTime()) / (1000 * 60 * 60 * 24);
		urgency += Math.min(ageDays * 0.01, 2.0);

		return parseFloat(urgency.toFixed(2));
	}

	/**
	 * Sort tasks by urgency (descending)
	 */
	sortByUrgency(tasks: Task[]): Task[] {
		return tasks
			.map(t => ({ ...t, urgency: this.calculate(t) }))
			.sort((a, b) => (b.urgency || 0) - (a.urgency || 0));
	}
}
