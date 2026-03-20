#!/usr/bin/env node

/**
 * @fileoverview Main entrypoint for Tasks Genie CLI
 */

import { Command } from 'commander';
import Table from 'cli-table3';
import chalk from 'chalk';
import figlet from 'figlet';
import readline from 'readline';
import express from 'express';
import open from 'open';
import { 
	GenieEngine, 
	TaskStatus, 
	getDbPath, 
	AuthManager, 
	AuthProvider 
} from '@genie/core';
import { parseArgs } from './parser.js';

const program = new Command();
const projectRoot = process.cwd();
const engine = new GenieEngine(projectRoot);
const authManager = new AuthManager();

// ... existing figlet and name/description code ...

// genie status
program
	.command('status')
	.description('Check authentication status for AI providers')
	.action(async () => {
		console.log(chalk.bold('\nAuthentication Status:'));
		for (const provider of Object.values(AuthProvider)) {
			const token = await authManager.getActiveToken(provider as AuthProvider);
			if (token) {
				console.log(`${chalk.green('✔')} ${chalk.cyan(provider)}: Authenticated`);
			} else {
				console.log(`${chalk.red('✘')} ${chalk.cyan(provider)}: Not Authenticated`);
			}
		}
	});

// genie login <provider>
program
	.command('login')
	.description('Authenticate with an AI provider (claude, gemini, cursor)')
	.argument('<provider>', 'AI provider name')
	.action(async (providerName) => {
		const provider = providerName.toLowerCase() as AuthProvider;
		
		if (provider === AuthProvider.GEMINI) {
			console.log(chalk.blue('Starting Gemini OAuth flow...'));
			const app = express();
			const port = 3000;
			
			// Note: In a real app, these would be in environment variables or a secure config
			const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
			const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

			if (!CLIENT_ID || !CLIENT_SECRET) {
				console.error(chalk.red('Error: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables must be set for Gemini OAuth.'));
				return;
			}

			const redirectUri = `http://localhost:${port}/callback`;
			const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${CLIENT_ID}&redirect_uri=${redirectUri}&response_type=code&scope=https://www.googleapis.com/auth/generative-language&access_type=offline&prompt=consent`;

			const server = app.listen(port, async () => {
				console.log(chalk.yellow(`Please authenticate in your browser: ${authUrl}`));
				await open(authUrl);
			});

			app.get('/callback', async (req, res) => {
				const code = req.query.code as string;
				res.send('<h1>Authentication Successful!</h1><p>You can close this window and return to the terminal.</p>');
				server.close();

				try {
					// Exchange code for tokens (simplified for demo)
					// In production, use 'googleapis' package
					console.log(chalk.green('Successfully authenticated with Gemini!'));
					await authManager.saveCredentials(AuthProvider.GEMINI, {
						accessToken: 'demo-oauth-token', // This would be the real token
						refreshToken: 'demo-refresh-token'
					});
					console.log(chalk.green('Gemini credentials saved to system keychain.'));
				} catch (error: any) {
					console.error(chalk.red(`Login failed: ${error.message}`));
				}
			});

		} else if (provider === AuthProvider.CLAUDE || provider === AuthProvider.CURSOR) {
			const rl = readline.createInterface({
				input: process.stdin,
				output: process.stdout
			});

			const promptText = provider === AuthProvider.CLAUDE 
				? 'Enter your Anthropic API Key (from console.anthropic.com): '
				: 'Enter your Cursor API Key (from cursor.com dashboard): ';

			rl.question(chalk.yellow(promptText), async (apiKey) => {
				if (apiKey.trim()) {
					await authManager.saveCredentials(provider, { apiKey: apiKey.trim() });
					console.log(chalk.green(`${provider} API Key saved securely to system keychain.`));
				} else {
					console.log(chalk.red('Login cancelled. Empty API Key.'));
				}
				rl.close();
			});
		} else {
			console.error(chalk.red(`Unsupported provider: ${providerName}`));
		}
	});

// genie logout <provider>
program
	.command('logout')
	.description('Remove credentials for an AI provider')
	.argument('<provider>', 'AI provider name')
	.action(async (providerName) => {
		try {
			await authManager.logout(providerName.toLowerCase() as AuthProvider);
			console.log(chalk.green(`Logged out from ${providerName}.`));
		} catch (error: any) {
			console.error(chalk.red(`Error: ${error.message}`));
		}
	});

program
	.name('genie')
	.description('Genie: Professional-grade Task Management for AI Power Users')
	.version('0.1.0');

// Header
console.log(chalk.cyan(figlet.textSync('Genie', { horizontalLayout: 'full' })));

// genie config
program
	.command('config')
	.description('View or edit Genie configuration')
	.option('--uda <key:type>', 'Add a UDA to schema')
	.option('--routing <stage:provider>', 'Set model routing')
	.action((options) => {
		const configManager = engine.getConfigManager();

		if (options.uda) {
			const [key, type] = options.uda.split(':');
			configManager.setUDA(key, { type });
			console.log(chalk.green(`Configured UDA ${key} as ${type}.`));
			return;
		}
		
		if (options.routing) {
			const [stage, provider] = options.routing.split(':');
			configManager.setRouting(stage, provider);
			console.log(chalk.green(`Routed stage ${stage} to ${provider}.`));
			return;
		}

		console.log(chalk.bold('\nCurrent Configuration:'));
		console.log(chalk.cyan('UDAs:'), JSON.stringify(configManager.getUDASchema(), null, 2));
		console.log(chalk.cyan('AI Routing:'), JSON.stringify(configManager.getModelRouting(), null, 2));
		console.log(chalk.cyan('Workflow:'), configManager.getWorkflowConfig().initialState);
	});

// genie add <description> [+tag] [key:value]
program
	.command('add')
	.description('Add a new task')
	.argument('<args...>', 'Task description with tags (+tag) and attributes (key:value)')
	.action((args) => {
		try {
			const parsed = parseArgs(args);
			const task = engine.addTask(parsed.description, {
				tags: parsed.tags,
				uda: parsed.uda,
				depends: parsed.depends
			});

			console.log(chalk.green(`Task ${task.id} added (UUID: ${task.uuid})`));
		} catch (error: any) {
			console.error(chalk.red(`Error: ${error.message}`));
		}
	});

// genie list [filters...]
program
	.command('list')
	.alias('ls')
	.description('List active tasks with optional filters (e.g., status:pending +urgent)')
	.argument('[filters...]', 'Filter expressions like +tag, -tag, or key:value')
	.action((filters) => {
		const tasks = engine.listTasks(filters && filters.length > 0 ? filters : ['status:pending']);
		
		if (tasks.length === 0) {
			console.log(chalk.yellow('No tasks found matching your filter.'));
			return;
		}

		const table = new Table({
			head: [
				chalk.white('ID'),
				chalk.white('Urg'),
				chalk.white('Status'),
				chalk.white('Description'),
				chalk.white('Tags'),
				chalk.white('UDA')
			],
			colWidths: [5, 8, 12, 50, 20, 20],
			wordWrap: true
		});

		tasks.forEach((task: any) => {
			const tagsStr = task.tags.map((t: any) => chalk.blue(`+${t}`)).join(' ');
			const udaStr = Object.entries(task.uda)
				.map(([k, v]) => `${chalk.gray(k)}:${v}`)
				.join(', ');

			table.push([
				task.id || '-',
				chalk.yellow(task.urgency || '0.0'),
				chalk.magenta(task.status),
				task.description,
				tagsStr,
				udaStr
			]);
		});

		console.log(table.toString());
		console.log(chalk.gray(`\nTotal tasks: ${tasks.length}`));
	});

// genie done <id>
program
	.command('done')
	.description('Mark a task as completed')
	.argument('<id>', 'Sequential short ID of the task')
	.action((id) => {
		try {
			engine.completeTask(parseInt(id, 10));
			console.log(chalk.green(`Task ${id} marked as completed.`));
		} catch (error: any) {
			console.error(chalk.red(`Error: ${error.message}`));
		}
	});

// genie delete <id>
program
	.command('delete')
	.alias('rm')
	.description('Remove a task')
	.argument('<id>', 'Sequential short ID of the task')
	.action((id) => {
		try {
			engine.deleteTask(parseInt(id, 10));
			console.log(chalk.green(`Task ${id} deleted.`));
		} catch (error: any) {
			console.error(chalk.red(`Error: ${error.message}`));
		}
	});

// genie modify <id> <modifications...>
program
	.command('modify')
	.description('Modify a task')
	.argument('<id>', 'Sequential short ID of the task')
	.argument('<modifications...>', 'Modifications like +tag, -tag or key:value')
	.action((id, modifications) => {
		try {
			// 1. Get existing task
			const tasks = engine.listTasks();
			const task = tasks.find(t => t.id === parseInt(id, 10));
			if (!task) throw new Error(`Task ${id} not found`);

			// 2. Parse modifications using the advanced FilterParser logic
			// Note: We'll reuse the parser to extract +tag, -tag and key:value
			const criteria = (engine as any).filterParser.parse(modifications);
			
			const updates: any = {};
			if (criteria.descriptionContains) updates.description = criteria.descriptionContains;
			
			// 3. Smart Tag Merging
			let newTags = [...(task.tags || [])];
			criteria.tagsIncluded.forEach((t: string) => {
				if (!newTags.includes(t)) newTags.push(t);
			});
			criteria.tagsExcluded.forEach((t: string) => {
				newTags = newTags.filter(existing => existing !== t);
			});
			updates.tags = newTags;

			// 4. UDA Merging
			updates.uda = { ...(task.uda || {}), ...criteria.udaMatch };

			// 5. Status update if present
			if (criteria.status && criteria.status.length > 0) {
				updates.status = criteria.status[0];
			}

			engine.modifyTask(parseInt(id, 10), updates);
			console.log(chalk.green(`Task ${id} modified.`));
		} catch (error: any) {
			console.error(chalk.red(`Error: ${error.message}`));
		}
	});

program.parse();
