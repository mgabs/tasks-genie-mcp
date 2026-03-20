/**
 * @fileoverview Task entity type definitions for Genie
 */

/**
 * Valid states for a task
 */
export enum TaskStatus {
	PENDING = 'pending',
	COMPLETED = 'completed',
	DELETED = 'deleted',
	WAITING = 'waiting',
	RECURRING = 'recurring'
}

/**
 * Note attached to a task with a timestamp
 */
export interface Annotation {
	/** Timestamp when the note was added */
	entry: string;
	/** Content of the note */
	description: string;
}

/**
 * Core Task structure
 */
export interface Task {
	/** Globally unique identifier */
	uuid: string;
	/** Sequential ID for CLI use (recycled, mapping to UUID) */
	id?: number;
	/** Current state in lifecycle */
	status: TaskStatus;
	/** Short description of the task */
	description: string;
	/** List of UUIDs this task depends on */
	depends: string[];
	/** User-defined labels */
	tags: string[];
	/** User-defined attributes (validated via schema) */
	uda: Record<string, any>;
	/** Chronological list of notes */
	annotations: Annotation[];
	/** When the task was created (ISO format) */
	entry: string;
	/** When the task was completed (ISO format) */
	end?: string;
	/** When the task was modified (ISO format) */
	modified: string;
	/** When the task is due (ISO format) */
	due?: string;
	/** Urgency coefficient calculated based on various factors */
	urgency?: number;
}
