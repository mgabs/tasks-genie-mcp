/**
 * @fileoverview Codebase Context Provider Interface for Genie
 * Allows Genie to "see" the codebase to inform task expansion.
 */

export interface CodebaseContext {
	files: { path: string; content: string }[];
	symbols?: string[];
	structure?: string;
}

export interface ICodebaseProvider {
	/**
	 * Search for relevant files based on keywords
	 */
	search(query: string): Promise<string[]>;

	/**
	 * Read content of specific files
	 */
	readFile(path: string): Promise<string>;

	/**
	 * Get an overview of the project structure
	 */
	getStructure(): Promise<string>;
}
