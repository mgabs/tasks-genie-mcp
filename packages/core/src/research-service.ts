/**
 * @fileoverview AI-powered Research Service for Genie
 * Uses the codebase to gather context before performing operations.
 */

import { Orchestrator } from './orchestrator.js';
import { GenieStage } from './ai-types.js';
import { ICodebaseProvider, CodebaseContext } from './codebase-interface.js';

/**
 * Service to automatically research tasks using the codebase
 */
export class ResearchService {
	constructor(
		private orchestrator: Orchestrator,
		private codebase: ICodebaseProvider
	) {}

	/**
	 * Perform codebase research for a specific task
	 * @param description - The task description to research
	 */
	async researchTask(description: string): Promise<CodebaseContext> {
		// 1. Ask AI what to look for
		const planPrompt = `
			You are a codebase researcher. 
			Based on the task description: "${description}"
			What files or keywords should I search for to understand how to implement this?
			Return a JSON object: {"keywords": ["word1", "word2"], "files": ["path/to/likely/file.ts"]}
		`;

		const response = await this.orchestrator.route(GenieStage.REFINEMENT, planPrompt);
		const plan = this.parsePlan(response.content);

		const context: CodebaseContext = { files: [] };

		// 2. Search for keywords
		const foundPaths = new Set<string>(plan.files || []);
		for (const keyword of (plan.keywords || [])) {
			const results = await this.codebase.search(keyword);
			results.slice(0, 3).forEach(p => foundPaths.add(p));
		}

		// 3. Read file contents
		for (const filePath of Array.from(foundPaths).slice(0, 5)) {
			try {
				const content = await this.codebase.readFile(filePath);
				context.files.push({ path: filePath, content: content.substring(0, 2000) }); // Limit context size
			} catch (e) {
				// Skip files that can't be read
			}
		}

		return context;
	}

	private parsePlan(content: string): any {
		try {
			const match = content.match(/\{[\s\S]*\}/);
			if (match) return JSON.parse(match[0]);
			return JSON.parse(content);
		} catch (e) {
			return { keywords: [], files: [] };
		}
	}
}
