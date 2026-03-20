/**
 * @fileoverview AI Provider interfaces for Genie
 */

export interface AIResponse {
	content: string;
	usage?: {
		promptTokens: number;
		completionTokens: number;
		totalTokens: number;
	};
	model: string;
}

export interface AIProvider {
	name: string;
	generateCompletion(prompt: string, options?: any): Promise<AIResponse>;
}

/**
 * Stages in the Genie pipeline that can be routed to different models
 */
export enum GenieStage {
	STRATEGY = 'strategy',     // High-level PRD analysis
	EXPANSION = 'expansion',   // Breaking tasks into subtasks
	REFINEMENT = 'refinement', // Improving task descriptions/metadata
	AUTO_DEPENDENCY = 'auto_dependency' // Detecting blockers/dependencies
}

/**
 * Configuration for the Orchestrator
 */
export interface OrchestratorConfig {
	routing: Record<GenieStage, string>; // Stage -> Provider Name
	providers: AIProvider[];
}
