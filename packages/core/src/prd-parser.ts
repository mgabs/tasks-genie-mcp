/**
 * @fileoverview AI-powered PRD Parser for Genie
 */

import { Orchestrator } from './orchestrator.js';
import { GenieStage } from './ai-types.js';
import { Task } from './types.js';
import { GenieEngine } from './engine.js';

/**
 * Service to transform PRD documents into Task DOM entries
 */
export class PRDParser {
	constructor(
		private orchestrator: Orchestrator,
		private engine: GenieEngine
	) {}

	/**
	 * Parse PRD text and add tasks to the engine
	 * @param prdText - Full text of the PRD
	 * @param options - AI routing options (e.g., specific model)
	 */
	async parseToTasks(prdText: string, options: any = {}): Promise<Task[]> {
		const prompt = `
			You are an expert technical product manager.
			Extract a list of actionable tasks from the following PRD.
			Return only a valid JSON array of objects with the following fields:
			- description: (string) A concise task description
			- tags: (string[]) Relevant labels
			- uda: (object) Additional metadata like priority or project
			- depends_on_description: (string[]) Descriptions of tasks this one depends on (for dependency linking)

			PRD:
			"""
			${prdText}
			"""
		`;

		const response = await this.orchestrator.route(GenieStage.STRATEGY, prompt, options);
		const taskTemplates = this.parseAIResponse(response.content);

		const createdTasks: Task[] = [];
		const descriptionToUuid: Map<string, string> = new Map();

		// Step 1: Create tasks (first pass)
		for (const template of taskTemplates) {
			const task = this.engine.addTask(template.description, {
				tags: template.tags,
				uda: template.uda
			});
			createdTasks.push(task);
			descriptionToUuid.set(template.description.toLowerCase(), task.uuid);
		}

		// Step 2: Link dependencies (second pass)
		for (let i = 0; i < taskTemplates.length; i++) {
			const template = taskTemplates[i];
			const task = createdTasks[i];
			
			if (template.depends_on_description && template.depends_on_description.length > 0) {
				const depends: string[] = [];
				for (const depDesc of template.depends_on_description) {
					const depUuid = descriptionToUuid.get(depDesc.toLowerCase());
					if (depUuid) {
						depends.push(depUuid);
					}
				}

				if (depends.length > 0) {
					this.engine.modifyTask(task.uuid, { depends });
				}
			}
		}

		return createdTasks;
	}

	/**
	 * Parse the JSON string returned by AI
	 */
	private parseAIResponse(content: string): any[] {
		try {
			// Find JSON array in content (in case of extra preamble)
			const match = content.match(/\[\s*\{[\s\S]*\}\s*\]/);
			if (match) {
				return JSON.parse(match[0]);
			}
			return JSON.parse(content);
		} catch (error) {
			console.error('Failed to parse AI JSON response:', content);
			return [];
		}
	}
}
