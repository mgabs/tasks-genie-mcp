import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GenieEngine } from '../src/engine.js';
import { TaskStatus } from '../src/types.js';
import fs from 'fs';
import path from 'path';

describe('GenieEngine', () => {
	const testProjectRoot = 'test-genie-project';

	beforeEach(() => {
		if (fs.existsSync(testProjectRoot)) {
			fs.rmSync(testProjectRoot, { recursive: true, force: true });
		}
		fs.mkdirSync(testProjectRoot);
	});

	afterEach(() => {
		if (fs.existsSync(testProjectRoot)) {
			fs.rmSync(testProjectRoot, { recursive: true, force: true });
		}
	});

	it('should add and list tasks', () => {
		const engine = new GenieEngine(testProjectRoot);
		const task = engine.addTask('Test Task', { tags: ['test'] });

		expect(task.description).toBe('Test Task');
		expect(task.id).toBe(1);
		expect(task.tags).toContain('test');

		const tasks = engine.listTasks();
		expect(tasks).toHaveLength(1);
		expect(tasks[0].uuid).toBe(task.uuid);
		
		engine.close();
	});

	it('should complete tasks and refresh IDs', () => {
		const engine = new GenieEngine(testProjectRoot);
		const t1 = engine.addTask('Task 1');
		const t2 = engine.addTask('Task 2');

		expect(t1.id).toBe(1);
		expect(t2.id).toBe(2);

		engine.completeTask(1);
		
		const tasks = engine.listTasks();
		const completedTask = tasks.find(t => t.uuid === t1.uuid);
		expect(completedTask?.status).toBe(TaskStatus.COMPLETED);

		// ID mapping should refresh (t2 should now be ID 1 if we only mapped active ones)
		const activeTasks = tasks.filter(t => t.id !== undefined);
		expect(activeTasks).toHaveLength(1);
		expect(activeTasks[0].uuid).toBe(t2.uuid);
		expect(activeTasks[0].id).toBe(1);

		engine.close();
	});
});
