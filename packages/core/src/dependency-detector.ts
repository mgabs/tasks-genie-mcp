/**
 * @fileoverview AI-powered Dependency Detector for Genie
 */

import { Orchestrator } from './orchestrator.js';
import { GenieStage } from './ai-types.js';
import { Task } from './types.js';
import { GenieEngine } from './engine.js';

/**
 * Service to automatically detect blockers and dependencies between tasks
 */
export class DependencyDetector {
	constructor(
		private orchestrator: Orchestrator,
		private engine: GenieEngine
	) {}

	/**
	 * Analyze active tasks and detect potential dependencies
	 * @param options - AI routing options (e.g., specific model)
	 */
	async detectDependencies(options: any = {}): Promise<{ taskUuid: string, dependsOnUuid: string }[]> {
		const tasks = this.engine.listTasks(['status:pending']);
		
		if (tasks.length < 2) return [];

		const prompt = `
			Analyze the following list of tasks and identify dependencies.
			A task depends on another if it cannot start before the other is finished.
			Return only a valid JSON array of pairs like this:
			[{"task": "uuid_of_dependent", "depends_on": "uuid_of_blocker"}]

			Tasks:
			${tasks.map(t => `- [${t.uuid}] ${t.description}`).join('\n')}
		`;

		const response = await this.orchestrator.route(GenieStage.AUTO_DEPENDENCY, prompt, options);
		const links = this.parseAIResponse(response.content);

		const updatedLinks: { taskUuid: string, dependsOnUuid: string }[] = [];
		for (const link of links) {
			if (link.task && link.depends_on) {
				const task = tasks.find(t => t.uuid === link.task);
				const blocker = tasks.find(t => t.uuid === link.depends_on);

				if (task && blocker) {
					const currentDepends = task.depends || [];
					if (!currentDepends.includes(blocker.uuid)) {
						this.engine.modifyTask(task.uuid, {
							depends: [...currentDepends, blocker.uuid]
						});
						updatedLinks.push({ taskUuid: task.uuid, dependsOnUuid: blocker.uuid });
					}
				}
			}
		}

		return updatedLinks;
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
