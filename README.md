# Tasks Genie MCP 🧞‍♂️

Tasks Genie is a professional-grade task management system that combines the rigorous power of **Taskwarrior** with the AI-native automation of modern LLMs. It is designed to live inside your IDE via the **Model Context Protocol (MCP)**, providing both a powerful CLI and a suite of AI-driven tools.

## 🚀 Key Features

- **Sequential short IDs**: Taskwarrior-style recycled IDs (1, 2, 3...) for fast CLI use, mapped to robust UUIDs.
- **Advanced Filtering**: Use expressions like `+tag`, `-tag`, `status:pending`, or `key:value` to query your task list.
- **AI Brain**:
  - **PRD Ingestion**: Convert complex requirements documents into a structured task graph.
  - **Contextual Expansion**: Break high-level tasks into actionable subtasks informed by your codebase.
  - **Auto-Dependency**: Automatically detect and link blockers between tasks using AI.
- **BYOM+ (Bring Your Own Model)**: Route different stages of the AI pipeline to different LLMs (IDE-local, Anthropic, or OpenAI).
- **Urgency Engine**: Automatic Taskwarrior-style urgency calculation based on due dates, priorities, and dependencies.
- **Project Summaries**: High-level progress reports with completion rates and "Top 5 most urgent" lists.
- **Smart Modification**: The `modify` command intelligently merges tags and UDAs instead of overwriting them.

---

## 📦 Installation

```bash
# Install dependencies
npm install

# Build the project
npx turbo run build
```

---

## 💻 CLI Usage

The `genie` CLI provides a fast way to manage tasks directly from your terminal.

```bash
# Add a task with tags and metadata
genie add "Implement login flow" +urgent project:api priority:high

# List active tasks
genie list
genie ls +urgent

# Mark a task as completed using its short ID
genie done 1

# Modify an existing task
genie modify 2 +refactor project:frontend

# Delete a task
genie rm 3
```

---

## 🤖 MCP Integration

Connect Genie to your favorite AI-powered IDE (Cursor, Windsurf, Claude Desktop) to unlock autonomous task management.

### Available Tools

| Tool | Description |
| --- | --- |
| `list_tasks` | Query tasks using Taskwarrior-style filters. |
| `add_task` | Create new tasks with full metadata support. |
| `expand_task` | Decompose a task into subtasks using the LLM. |
| `research_and_expand_task` | **Power Tool**: Codebase research + Subtask expansion. |
| `parse_prd` | Transform a PRD document into a task graph. |
| `detect_dependencies` | AI analysis of task blockers and relationships. |
| `update_config` | Modify project UDAs or AI model routing via the AI. |

### Available Resources

- `genie://config`: Inspect the current project configuration, schemas, and workflows.

---

## ⚙️ Configuration (BYOM)

Genie stores its project-specific configuration in `.genie/genie.json`. You can configure different models for different "Genie Stages".

See more detailed examples in [.genie/examples/](.genie/examples/):
- `advanced-udas.json`: Complex metadata schemas.
- `custom-workflow.json`: Custom state machines (Backlog -> QA -> Done).
- `direct-routing.json`: Using direct API keys for multi-model pipelines.

### Example Routing

```json
{
  "orchestrator": {
    "providers": [
      { 
        "name": "smart-model", 
        "type": "anthropic", 
        "apiKey": "env:ANTHROPIC_API_KEY", 
        "defaultModel": "claude-3-5-sonnet-latest" 
      },
      {
        "name": "fast-local",
        "type": "ide-client",
        "defaultModel": "auto"
      }
    ],
    "routing": {
      "strategy": "smart-model",
      "expansion": "fast-local",
      "auto_dependency": "fast-local"
    }
  }
}
```

---

## 🛠 Project Structure

- `apps/cli`: The `genie` command-line application.
- `apps/mcp`: The FastMCP server implementation.
- `packages/core`: Shared logic for storage, filtering, and AI orchestration.

---

## 🧪 Testing

```bash
# Run all tests
npx turbo run test
```

---

## 📜 License

MIT
