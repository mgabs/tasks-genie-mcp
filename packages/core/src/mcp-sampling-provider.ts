/**
 * @fileoverview MCP Sampling Provider for Genie
 * This provider delegates LLM requests back to the IDE/Client via MCP sampling.
 */

import { AIProvider, AIResponse } from './ai-types.js';
import { CoreError } from './errors.js';

/**
 * Interface for the sampling function provided by the MCP transport
 */
export type SamplingFunction = (prompt: string, options?: any) => Promise<AIResponse>;

/**
 * AI Provider that uses MCP sampling to leverage the IDE's internal LLM.
 */
export class MCPSamplingProvider implements AIProvider {
	constructor(
		public readonly name: string,
		private sampler: SamplingFunction,
		private defaultModel: string = 'auto'
	) {}

	/**
	 * Delegate the completion request to the MCP client (IDE)
	 */
	async generateCompletion(prompt: string, options?: any): Promise<AIResponse> {
		try {
			// Precedence: 
			// 1. Explicit model in options (unless it's 'auto')
			// 2. Default model from provider config
			// 3. undefined (let IDE decide)
			
			let model: string | undefined = options?.model;
			if (!model || model === 'auto') {
				model = this.defaultModel === 'auto' ? undefined : this.defaultModel;
			}

			return await this.sampler(prompt, {
				...options,
				model
			});
		} catch (error) {
			throw new CoreError(
				`MCP Sampling failed: ${error instanceof Error ? error.message : String(error)}`,
				'SAMPLING_ERROR',
				{ originalError: error }
			);
		}
	}
}
