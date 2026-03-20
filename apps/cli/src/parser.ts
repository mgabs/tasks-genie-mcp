/**
 * @fileoverview CLI Input Parser
 * Handles +tag and key:value attributes
 */

export interface ParsedInput {
	description: string;
	tags: string[];
	uda: Record<string, any>;
	depends: string[];
}

export function parseArgs(args: string[]): ParsedInput {
	const result: ParsedInput = {
		description: '',
		tags: [],
		uda: {},
		depends: []
	};

	const descriptionParts: string[] = [];

	for (const arg of args) {
		if (arg.startsWith('+')) {
			result.tags.push(arg.substring(1));
		} else if (arg.startsWith('depends:')) {
			result.depends.push(arg.substring(8));
		} else if (arg.includes(':')) {
			const [key, value] = arg.split(':', 2);
			result.uda[key] = value;
		} else {
			descriptionParts.push(arg);
		}
	}

	result.description = descriptionParts.join(' ');
	return result;
}
