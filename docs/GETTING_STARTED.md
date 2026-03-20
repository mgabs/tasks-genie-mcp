# Getting Started with Tasks Genie 🧞‍♂️

Welcome to the future of task management! Tasks Genie combines the reliability of Taskwarrior with the intelligence of modern AI.

## 📦 Installation

1.  **Clone and Build**:
    ```bash
    git clone https://github.com/your-org/tasks-genie-mcp
    cd tasks-genie-mcp
    npm install
    npm run build
    ```

2.  **Link the CLI**:
    ```bash
    npm link -w @genie/cli
    ```
    Now you can run the `genie` command from anywhere!

3.  **Set up MCP**:
    Add the following to your MCP settings (e.g., in Cursor or Claude Desktop):
    ```json
    {
      "mcpServers": {
        "genie": {
          "command": "node",
          "args": ["/absolute/path/to/tasks-genie-mcp/apps/mcp/dist/index.js"]
        }
      }
    }
    ```

## 🪄 Your First Tasks

1.  **Add a Task**:
    ```bash
    genie add "Research OAuth implementations" +research project:genie
    ```

2.  **List Tasks**:
    ```bash
    genie list
    ```

3.  **Complete a Task**:
    ```bash
    genie done 1
    ```

## 🤖 AI Features

Genie is designed to be used with an AI assistant. Once the MCP server is linked, your assistant can:
-   **Decompose**: "Genie, expand task 2 into subtasks."
-   **Analyze**: "What are the blockers for the UI task?"
-   **Ingest**: "Parse this PRD and create the task graph."
