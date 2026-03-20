/**
 * @fileoverview CLI Utilities
 */

import path from 'path';
import os from 'os';
import fs from 'fs';

/**
 * Get the path to the Genie database
 * Defaults to ~/.genie/genie.db
 */
export function getDbPath(): string {
	const genieDir = path.join(os.homedir(), '.genie');
	if (!fs.existsSync(genieDir)) {
		fs.mkdirSync(genieDir, { recursive: true });
	}
	return path.join(genieDir, 'genie.db');
}
