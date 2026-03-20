import { describe, it, expect } from 'vitest';
import { UrgencyService } from '../src/urgency.js';
import { Task, TaskStatus } from '../src/types.js';

describe('UrgencyService', () => {
	const service = new UrgencyService();

	const baseTask: Task = {
		uuid: '1',
		description: 'Base Task',
		status: TaskStatus.PENDING,
		tags: [],
		uda: {},
		entry: new Date().toISOString(),
		modified: new Date().toISOString(),
		depends: [],
		annotations: []
	};

	it('should give boost to urgent and next tags', () => {
		const urgentTask = { ...baseTask, tags: ['urgent'] };
		const nextTask = { ...baseTask, tags: ['next'] };
		
		expect(service.calculate(urgentTask)).toBeGreaterThan(service.calculate(baseTask));
		expect(service.calculate(nextTask)).toBeGreaterThan(service.calculate(urgentTask));
	});

	it('should give massive boost to overdue tasks', () => {
		const pastDate = new Date();
		pastDate.setDate(pastDate.getDate() - 1);
		
		const overdueTask = { ...baseTask, due: pastDate.toISOString() };
		expect(service.calculate(overdueTask)).toBeGreaterThan(service.calculate(baseTask) + 10);
	});

	it('should reduce urgency for blocked tasks', () => {
		const blockedTask = { ...baseTask, depends: ['uuid-of-blocker'] };
		expect(service.calculate(blockedTask)).toBeLessThan(service.calculate(baseTask));
	});
});
