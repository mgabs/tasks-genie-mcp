/**
 * @fileoverview Configuration Management for Genie
 */

import fs from 'fs';
import path from 'path';
import { UDASchema } from './schema.js';
import { WorkflowConfig, DEFAULT_WORKFLOW } from './workflow.js';
import { OrchestratorConfig } from './ai-types.js';

/**
 * Provider configuration
 */
export interface ProviderConfig {
	name: string;
	type: 'anthropic' | 'openai' | 'ide-client';
	apiKey?: string; // Can be a string or a reference like "env:ANTHROPIC_API_KEY"
	defaultModel: string;
}

/**
 * Main Genie Configuration Structure
 */
export interface GenieConfig {
	udas: UDASchema;
	workflow: WorkflowConfig;
	orchestrator: {
		routing: Record<string, string>;
		providers: ProviderConfig[];
	};
}

/**
 * Manages loading and persisting Genie configuration from genie.json
 */
export class ConfigManager {
	private config: GenieConfig;
	private configPath: string;

	constructor(projectRoot: string) {
		this.configPath = path.join(projectRoot, '.genie', 'genie.json');
		this.config = this.loadConfig();
	}

	/**
	 * Load configuration from disk or return default
	 */
	private loadConfig(): GenieConfig {
		if (fs.existsSync(this.configPath)) {
			try {
				const content = fs.readFileSync(this.configPath, 'utf8');
				return JSON.parse(content);
			} catch (error) {
				console.error(`Failed to parse genie.json at ${this.configPath}, using defaults.`);
			}
		}

		return {
			udas: {},
			workflow: DEFAULT_WORKFLOW,
			orchestrator: {
				routing: {},
				providers: [
					{ name: 'ide-client', type: 'ide-client', defaultModel: 'auto' }
				]
			}
		};
	}

	/**
	 * Get list of configured providers with resolved API keys
	 */
	getProviders(): ProviderConfig[] {
		return this.config.orchestrator.providers.map(p => {
			let apiKey = p.apiKey;
			if (apiKey?.startsWith('env:')) {
				const envVar = apiKey.substring(4);
				apiKey = process.env[envVar];
			}
			return { ...p, apiKey };
		});
	}

	/**
	 * Persist configuration to disk
	 */
	saveConfig(): void {
		const dir = path.dirname(this.configPath);
		if (!fs.existsSync(dir)) {
			fs.mkdirSync(dir, { recursive: true });
		}

		fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
	}

	/**
	 * Get current UDA schema
	 */
	getUDASchema(): UDASchema {
		return this.config.udas;
	}

	/**
	 * Get workflow configuration
	 */
	getWorkflowConfig(): WorkflowConfig {
		return this.config.workflow;
	}

	/**
	 * Get model routing configuration
	 */
	getModelRouting(): Record<string, string> {
		return this.config.orchestrator.routing;
	}

	/**
	 * Update a specific UDA
	 */
	setUDA(key: string, schema: any): void {
		this.config.udas[key] = schema;
		this.saveConfig();
	}

	/**
	 * Update model routing
	 */
	setRouting(stage: string, provider: string): void {
		this.config.orchestrator.routing[stage] = provider;
		this.saveConfig();
	}

	/**
	 * Update workflow configuration
	 */
	setWorkflow(workflow: WorkflowConfig): void {
		this.config.workflow = workflow;
		this.saveConfig();
	}
}
