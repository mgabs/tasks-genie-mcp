/**
 * @fileoverview AI-powered Task Expander for Genie
 */

import { Orchestrator } from './orchestrator.js';
import { GenieStage } from './ai-types.js';
import { Task } from './types.js';
import { GenieEngine } from './engine.js';

/**
 * Service to break down high-level tasks into actionable subtasks
 */
export class TaskExpander {
	constructor(
		private orchestrator: Orchestrator,
		private engine: GenieEngine
	) {}

	/**
	 * Expand a task into subtasks
	 * @param taskId - Short ID or UUID of the parent task
	 * @param context - Additional project context
	 * @param options - AI routing options (e.g., specific model)
	 */
	async expandTask(taskId: string | number, context: string = '', options: any = {}): Promise<Task[]> {
		const tasks = this.engine.listTasks();
		const parent = tasks.find(t => t.id === taskId || t.uuid === taskId);
		
		if (!parent) {
			throw new Error(`Parent task ${taskId} not found`);
		}

		const prompt = `
			Break down the following task into a list of actionable subtasks.
			Return only a valid JSON array of objects with these fields:
			- description: (string) A concise subtask description
			- tags: (string[]) Relevant labels
			- uda: (object) Additional metadata

			Parent Task: ${parent.description}
			Project Context: ${context}
		`;

		const response = await this.orchestrator.route(GenieStage.EXPANSION, prompt, options);
		const templates = this.parseAIResponse(response.content);

		const createdSubtasks: Task[] = [];
		for (const template of templates) {
			const subtask = this.engine.addTask(template.description, {
				tags: [...(parent.tags || []), ...(template.tags || [])],
				uda: { ...(parent.uda || {}), ...(template.uda || {}), parent_uuid: parent.uuid },
				depends: [parent.uuid] // Subtasks typically depend on the parent (or blocker)
			});
			createdSubtasks.push(subtask);
		}

		return createdSubtasks;
	}

	private parseAIResponse(content: string): any[] {
		try {
			const match = content.match(/\[\s*\{[\s\S]*\}\s*\]/);
			if (match) return JSON.parse(match[0]);
			return JSON.parse(content);
		} catch (error) {
			return [];
		}
	}
}
