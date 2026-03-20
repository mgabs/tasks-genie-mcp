import { describe, it, expect } from 'vitest';
import { FilterParser, TaskFilter, FilterCriteria } from '../src/filter.js';
import { Task, TaskStatus } from '../src/types.js';

describe('Filter System', () => {
	const parser = new FilterParser();
	const filter = new TaskFilter();

	const mockTasks: Task[] = [
		{
			uuid: '1',
			description: 'Task One',
			status: TaskStatus.PENDING,
			tags: ['work', 'urgent'],
			uda: { project: 'genie' },
			entry: '2024-01-01',
			modified: '2024-01-01',
			depends: [],
			annotations: []
		},
		{
			uuid: '2',
			description: 'Task Two',
			status: TaskStatus.COMPLETED,
			tags: ['home'],
			uda: { project: 'garden' },
			entry: '2024-01-02',
			modified: '2024-01-02',
			depends: [],
			annotations: []
		}
	];

	it('should parse status filters', () => {
		const criteria = parser.parse(['status:completed']);
		expect(criteria.status).toContain(TaskStatus.COMPLETED);
	});

	it('should parse tags (+ and -)', () => {
		const criteria = parser.parse(['+work', '-home']);
		expect(criteria.tagsIncluded).toContain('work');
		expect(criteria.tagsExcluded).toContain('home');
	});

	it('should apply status filter', () => {
		const criteria = parser.parse(['status:completed']);
		const results = filter.apply(mockTasks, criteria);
		expect(results).toHaveLength(1);
		expect(results[0].uuid).toBe('2');
	});

	it('should apply tag filters', () => {
		const criteria = parser.parse(['+work']);
		const results = filter.apply(mockTasks, criteria);
		expect(results).toHaveLength(1);
		expect(results[0].uuid).toBe('1');
	});

	it('should apply negative tag filters', () => {
		const criteria = parser.parse(['-work']);
		const results = filter.apply(mockTasks, criteria);
		expect(results).toHaveLength(1);
		expect(results[0].uuid).toBe('2');
	});

	it('should apply UDA filters', () => {
		const criteria = parser.parse(['project:genie']);
		const results = filter.apply(mockTasks, criteria);
		expect(results).toHaveLength(1);
		expect(results[0].uuid).toBe('1');
	});
});
