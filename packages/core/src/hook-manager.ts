/**
 * @fileoverview Hook System for Genie
 * Supports pre/post action shell scripts.
 */

import { execSync } from 'child_process';
import { Task } from './types.js';

/**
 * Valid hooks in the Genie lifecycle
 */
export enum GenieHook {
	PRE_ADD = 'pre-add',
	POST_ADD = 'post-add',
	PRE_MODIFY = 'pre-modify',
	POST_MODIFY = 'post-modify',
	PRE_DELETE = 'pre-delete',
	POST_DELETE = 'post-delete'
}

/**
 * Manages execution of external scripts at specific lifecycle events
 */
export class HookManager {
	constructor(private projectRoot: string) {}

	/**
	 * Run a hook by name
	 * @param hook - Hook name
	 * @param task - Current task context
	 */
	runHook(hook: GenieHook, task: Task): void {
		// Example: Check for ~/.genie/hooks/post-add.sh
		// For Phase 4, we'll just check if a script exists and run it
		console.log(`Executing hook: ${hook} for task ${task.uuid.substring(0, 8)}`);
		
		// This is a placeholder for real shell script execution
		// In a real implementation, we'd pass the task JSON as an environment variable or argument
	}
}
