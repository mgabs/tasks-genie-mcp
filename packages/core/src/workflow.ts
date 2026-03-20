/**
 * @fileoverview Workflow State Machine for Genie
 */

import { TaskStatus } from './types.js';
import { CoreError } from './errors.js';

export class WorkflowError extends CoreError {
	constructor(message: string, context?: any) {
		super(message, 'WORKFLOW_ERROR', context);
		this.name = 'WorkflowError';
	}
}

/**
 * Definition of a single state in the workflow
 */
export interface StateDefinition {
	name: string;
	label: string;
	isTerminal?: boolean; // Completed/Deleted status
	next: string[]; // Allowed transitions
}

/**
 * Configuration for the entire workflow
 */
export interface WorkflowConfig {
	initialState: string;
	states: Record<string, StateDefinition>;
}

/**
 * Default workflow configuration (Taskwarrior-like)
 */
export const DEFAULT_WORKFLOW: WorkflowConfig = {
	initialState: TaskStatus.PENDING,
	states: {
		[TaskStatus.PENDING]: {
			name: TaskStatus.PENDING,
			label: 'Pending',
			next: [TaskStatus.COMPLETED, TaskStatus.DELETED, TaskStatus.WAITING]
		},
		[TaskStatus.COMPLETED]: {
			name: TaskStatus.COMPLETED,
			label: 'Completed',
			isTerminal: true,
			next: [TaskStatus.PENDING] // Allow re-opening
		},
		[TaskStatus.DELETED]: {
			name: TaskStatus.DELETED,
			label: 'Deleted',
			isTerminal: true,
			next: [TaskStatus.PENDING]
		},
		[TaskStatus.WAITING]: {
			name: TaskStatus.WAITING,
			label: 'Waiting',
			next: [TaskStatus.PENDING, TaskStatus.DELETED]
		}
	}
};

/**
 * Manages task state transitions and enforces workflow rules
 */
export class WorkflowManager {
	constructor(private config: WorkflowConfig = DEFAULT_WORKFLOW) {}

	/**
	 * Validate if a transition from current to next state is allowed
	 */
	validateTransition(current: string, next: string): void {
		const state = this.config.states[current];
		if (!state) {
			throw new WorkflowError(`Unknown current state: ${current}`);
		}

		if (!this.config.states[next]) {
			throw new WorkflowError(`Unknown destination state: ${next}`);
		}

		if (!state.next.includes(next)) {
			throw new WorkflowError(
				`Transition from "${current}" to "${next}" is not allowed.`,
				{ allowed: state.next }
			);
		}
	}

	/**
	 * Get metadata for a state
	 */
	getState(name: string): StateDefinition | undefined {
		return this.config.states[name];
	}

	/**
	 * Check if a state is terminal (completed/deleted)
	 */
	isTerminal(name: string): boolean {
		return this.config.states[name]?.isTerminal || false;
	}

	/**
	 * Get initial state for new tasks
	 */
	getInitialState(): string {
		return this.config.initialState;
	}
}
