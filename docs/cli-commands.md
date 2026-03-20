# CLI Commands Reference

Usage: `genie <command> [arguments] [options]`

## Commands

### `add <description> [+tag] [key:value]`
Add a new task. Supports tags and User-Defined Attributes (UDAs).

### `list [filters...]` (alias: `ls`)
List active tasks. Supports Taskwarrior-style filters.

### `done <id>`
Mark a task as completed.

### `modify <id> [+tag] [-tag] [key:value]`
Update an existing task. Intelligently merges tags and attributes.

### `delete <id>` (alias: `rm`)
Permanently remove a task.

### `config`
View or modify project configuration.
