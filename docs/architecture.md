# Tasks Genie Architecture

Tasks Genie is a multi-tier task management system designed for AI collaboration.

## Components

1.  **Genie Core (@genie/core)**: Shared logic for storage, filtering, AI orchestration, and urgency calculation.
2.  **Genie CLI (@genie/cli)**: Command-line interface for manual task management.
3.  **Genie MCP (@genie/mcp)**: Model Context Protocol server for AI interaction.

## Data Flow

-   **Storage**: Uses SQLite (`.genie/genie.db`) for local persistence.
-   **ID Management**: Maps robust UUIDs to sequential short IDs (1, 2, 3...) for user convenience.
-   **Filtering**: Advanced Taskwarrior-style filtering engine.
-   **AI Orchestration**: Stage-based routing (BYOM) for different LLM tasks.

## AI Stages

-   **Strategy**: High-level planning.
-   **Expansion**: Breaking tasks into subtasks.
-   **Refinement**: Improving task descriptions.
-   **Auto-Dependency**: Detecting blockers between tasks.
