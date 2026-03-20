/**
 * @fileoverview Multi-model Orchestrator (BYOM) for Genie
 */

import { GenieStage, AIProvider, AIResponse, OrchestratorConfig } from './ai-types.js';
import { CoreError } from './errors.js';

export class OrchestratorError extends CoreError {
	constructor(message: string, context?: any) {
		super(message, 'ORCHESTRATOR_ERROR', context);
		this.name = 'OrchestratorError';
	}
}

/**
 * Manages model routing and fallback logic across Genie stages
 */
export class Orchestrator {
	private providers: Map<string, AIProvider> = new Map();
	private routing: Map<GenieStage, string> = new Map();

	constructor(config: OrchestratorConfig) {
		config.providers.forEach(p => this.providers.set(p.name, p));
		
		Object.entries(config.routing).forEach(([stage, providerName]) => {
			this.routing.set(stage as GenieStage, providerName);
		});
	}

	/**
	 * Route a prompt to the appropriate provider for a given stage
	 */
	async route(stage: GenieStage, prompt: string, options: any = {}): Promise<AIResponse> {
		const providerName = this.routing.get(stage);
		if (!providerName) {
			throw new OrchestratorError(`No provider routed for stage: ${stage}`, { stage });
		}

		const provider = this.providers.get(providerName);
		if (!provider) {
			throw new OrchestratorError(`Provider "${providerName}" not found for stage: ${stage}`, { 
				stage, 
				providerName 
			});
		}

		try {
			return await provider.generateCompletion(prompt, options);
		} catch (error) {
			// Basic fallback mechanism (if implemented) could go here
			throw new OrchestratorError(`Provider "${providerName}" failed in stage "${stage}": ${error instanceof Error ? error.message : String(error)}`, {
				stage,
				providerName,
				originalError: error
			});
		}
	}

	/**
	 * Get list of available providers
	 */
	getAvailableProviders(): string[] {
		return Array.from(this.providers.keys());
	}

	/**
	 * Dynamically update routing
	 */
	setRouting(stage: GenieStage, providerName: string): void {
		if (!this.providers.has(providerName)) {
			throw new OrchestratorError(`Cannot route to unknown provider: ${providerName}`);
		}
		this.routing.set(stage, providerName);
	}
}
