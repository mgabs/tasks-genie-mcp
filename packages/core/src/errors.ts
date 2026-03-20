/**
 * @fileoverview Custom error classes for Genie Core
 */

export class CoreError extends Error {
	constructor(
		public readonly message: string,
		public readonly code: string,
		public readonly context?: Record<string, any>
	) {
		super(message);
		this.name = 'CoreError';
	}
}

export class TaskNotFoundError extends CoreError {
	constructor(identifier: string) {
		super(`Task not found: ${identifier}`, 'TASK_NOT_FOUND', { identifier });
		this.name = 'TaskNotFoundError';
	}
}

export class StorageError extends CoreError {
	constructor(message: string, originalError?: unknown) {
		super(message, 'STORAGE_ERROR', { originalError });
		this.name = 'StorageError';
	}
}

export class ValidationError extends CoreError {
	constructor(message: string, details?: any) {
		super(message, 'VALIDATION_ERROR', { details });
		this.name = 'ValidationError';
	}
}

export class FilterError extends CoreError {
	constructor(expression: string, message: string) {
		super(`Invalid filter expression "${expression}": ${message}`, 'FILTER_ERROR', { expression });
		this.name = 'FilterError';
	}
}
