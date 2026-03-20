/**
 * @fileoverview Direct AI Provider for Genie
 * Supports API-key based providers like Anthropic and OpenAI.
 */

import { generateText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';
import { AIProvider, AIResponse } from './ai-types.js';
import { CoreError } from './errors.js';

export type ProviderType = 'anthropic' | 'openai';

/**
 * AI Provider that connects directly to model APIs using an API key.
 */
export class DirectAIProvider implements AIProvider {
	private providerInstance: any;

	constructor(
		public readonly name: string,
		private type: ProviderType,
		private defaultModel: string,
		private apiKey?: string
	) {
		if (type === 'anthropic') {
			this.providerInstance = createAnthropic({ apiKey: this.apiKey });
		} else if (type === 'openai') {
			this.providerInstance = createOpenAI({ apiKey: this.apiKey });
		} else {
			throw new CoreError(`Unsupported provider type: ${type}`, 'INVALID_PROVIDER');
		}
	}

	/**
	 * Generate completion using the direct API
	 */
	async generateCompletion(prompt: string, options?: any): Promise<AIResponse> {
		try {
			const model = options?.model || this.defaultModel;
			
			const { text, usage } = await generateText({
				model: this.providerInstance(model),
				prompt: prompt,
				...options
			});

			return {
				content: text,
				model: model,
				usage: usage ? {
					promptTokens: usage.promptTokens,
					completionTokens: usage.completionTokens,
					totalTokens: usage.totalTokens
				} : undefined
			};
		} catch (error) {
			throw new CoreError(
				`Direct AI request failed: ${error instanceof Error ? error.message : String(error)}`,
				'AI_ERROR',
				{ originalError: error }
			);
		}
	}
}
