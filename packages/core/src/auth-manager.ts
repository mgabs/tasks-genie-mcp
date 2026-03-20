/**
 * @fileoverview Secure authentication and token management for Genie
 */

import keytar from 'keytar';
import { CoreError } from './errors.js';

export enum AuthProvider {
	CLAUDE = 'claude',
	GEMINI = 'gemini',
	CURSOR = 'cursor'
}

export interface Credentials {
	apiKey?: string;
	accessToken?: string;
	refreshToken?: string;
	expiry?: string;
}

const SERVICE_NAME = 'genie-task-manager';

/**
 * Manages secure storage of API keys and OAuth tokens using the system keychain.
 */
export class AuthManager {
	/**
	 * Save credentials for a specific provider
	 */
	async saveCredentials(provider: AuthProvider, creds: Credentials): Promise<void> {
		try {
			const data = JSON.stringify(creds);
			await keytar.setPassword(SERVICE_NAME, provider, data);
		} catch (error) {
			throw new CoreError(`Failed to save credentials for ${provider}`, 'AUTH_ERROR', { error });
		}
	}

	/**
	 * Retrieve credentials for a provider
	 */
	async getCredentials(provider: AuthProvider): Promise<Credentials | null> {
		try {
			const data = await keytar.getPassword(SERVICE_NAME, provider);
			if (!data) return null;
			return JSON.parse(data);
		} catch (error) {
			throw new CoreError(`Failed to retrieve credentials for ${provider}`, 'AUTH_ERROR', { error });
		}
	}

	/**
	 * Remove credentials
	 */
	async logout(provider: AuthProvider): Promise<void> {
		try {
			await keytar.deletePassword(SERVICE_NAME, provider);
		} catch (error) {
			throw new CoreError(`Failed to delete credentials for ${provider}`, 'AUTH_ERROR', { error });
		}
	}

	/**
	 * Helper to get an active API key or token
	 */
	async getActiveToken(provider: AuthProvider): Promise<string | null> {
		const creds = await this.getCredentials(provider);
		if (!creds) return null;
		return creds.apiKey || creds.accessToken || null;
	}
}
