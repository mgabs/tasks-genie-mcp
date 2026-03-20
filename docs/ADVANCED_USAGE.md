# Advanced Tasks Genie Usage 🧞‍♂️

Once you're comfortable with the basics, unlock the full power of Genie with these advanced features.

## 📊 Advanced Filtering

Genie supports powerful expressions to slice and dice your task list:
-   **Tags**: `+urgent`, `-done`
-   **Attributes**: `project:genie`, `priority:high`
-   **Combined**: `genie list +urgent project:api status:pending`

## 🧠 BYOM (Bring Your Own Model)

Configure different models for different stages in `.genie/genie.json`:

```json
{
  "orchestrator": {
    "routing": {
      "strategy": "claude-3-5-sonnet",
      "expansion": "gpt-4o-mini",
      "auto_dependency": "gpt-4o"
    }
  }
}
```

## 🔗 Auto-Dependency Detection

Let the AI analyze your task graph and identify relationships:
```bash
# In the MCP console
detect_dependencies()
```
Genie will automatically link tasks based on their descriptions and context.

## 🪝 Custom Hooks

Add logic before or after task actions in `genie.json`:
```json
{
  "hooks": {
    "pre-add": "./scripts/validate-task.sh",
    "post-done": "./scripts/sync-with-jira.py"
  }
}
```

## ☁️ Cloud Sync (Supabase)

Sync your tasks across devices by configuring the Supabase storage provider in your project settings.
