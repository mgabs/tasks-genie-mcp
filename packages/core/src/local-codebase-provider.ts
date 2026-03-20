/**
 * @fileoverview Local Codebase Provider for Genie
 * Uses standard shell tools (grep, find) to gather context.
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { ICodebaseProvider } from './codebase-interface.js';

export class LocalCodebaseProvider implements ICodebaseProvider {
	constructor(private projectRoot: string) {}

	async search(query: string): Promise<string[]> {
		try {
			// Use git grep if available, fallback to regular grep
			const command = `git grep -l "${query}" || grep -rl "${query}" . --exclude-dir=node_modules --exclude-dir=.git`;
			const output = execSync(command, { cwd: this.projectRoot, encoding: 'utf8' });
			return output.split('\n').filter(line => line.trim().length > 0);
		} catch (error) {
			return [];
		}
	}

	async readFile(filePath: string): Promise<string> {
		const fullPath = path.isAbsolute(filePath) ? filePath : path.join(this.projectRoot, filePath);
		if (fs.existsSync(fullPath)) {
			return fs.readFileSync(fullPath, 'utf8');
		}
		throw new Error(`File not found: ${filePath}`);
	}

	async getStructure(): Promise<string> {
		try {
			const output = execSync('find . -maxdepth 2 -not -path "*/.*"', { cwd: this.projectRoot, encoding: 'utf8' });
			return output;
		} catch (error) {
			return '';
		}
	}
}
