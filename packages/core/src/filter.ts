/**
 * @fileoverview Taskwarrior-style filter parsing and application
 */

import { Task, TaskStatus } from './types.js';
import { FilterError } from './errors.js';

/**
 * Parsed filter criteria
 */
export interface FilterCriteria {
	status?: TaskStatus[];
	tagsIncluded: string[];
	tagsExcluded: string[];
	udaMatch: Record<string, string>;
	descriptionContains?: string;
}

/**
 * Parser for Taskwarrior-style filter expressions
 */
export class FilterParser {
	/**
	 * Parse a list of string arguments into FilterCriteria
	 * Example: ["status:pending", "+urgent", "-work", "project:api"]
	 */
	parse(args: string[]): FilterCriteria {
		const criteria: FilterCriteria = {
			tagsIncluded: [],
			tagsExcluded: [],
			udaMatch: {}
		};

		const descriptionParts: string[] = [];

		for (const arg of args) {
			if (arg.startsWith('+')) {
				criteria.tagsIncluded.push(arg.substring(1));
			} else if (arg.startsWith('-')) {
				criteria.tagsExcluded.push(arg.substring(1));
			} else if (arg.includes(':')) {
				const [key, value] = arg.split(':', 2);
				
				if (key === 'status') {
					if (!criteria.status) criteria.status = [];
					criteria.status.push(value as TaskStatus);
				} else {
					criteria.udaMatch[key] = value;
				}
			} else {
				descriptionParts.push(arg);
			}
		}

		if (descriptionParts.length > 0) {
			criteria.descriptionContains = descriptionParts.join(' ');
		}

		return criteria;
	}
}

/**
 * Engine to apply FilterCriteria to task arrays
 */
export class TaskFilter {
	/**
	 * Filter a list of tasks based on criteria
	 */
	apply(tasks: Task[], criteria: FilterCriteria): Task[] {
		return tasks.filter(task => {
			// 1. Status Check
			if (criteria.status && criteria.status.length > 0) {
				if (!criteria.status.includes(task.status)) return false;
			}

			// 2. Included Tags (+tag)
			for (const tag of criteria.tagsIncluded) {
				if (!task.tags.includes(tag)) return false;
			}

			// 3. Excluded Tags (-tag)
			for (const tag of criteria.tagsExcluded) {
				if (task.tags.includes(tag)) return false;
			}

			// 4. UDA Match (key:value)
			for (const [key, value] of Object.entries(criteria.udaMatch)) {
				// Check standard attributes first if they aren't status
				if (key === 'description') {
					if (!task.description.toLowerCase().includes(value.toLowerCase())) return false;
				} else if (key === 'uuid') {
					if (task.uuid !== value) return false;
				} else {
					// Check UDA
					if (task.uda[key] !== value) return false;
				}
			}

			// 5. Description Search (loose words)
			if (criteria.descriptionContains) {
				const search = criteria.descriptionContains.toLowerCase();
				if (!task.description.toLowerCase().includes(search)) return false;
			}

			return true;
		});
	}
}
