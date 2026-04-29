# Agent Settings

Each Claude-CLI based agent imports a settings JSON file that controls
permissions and hooks. There are three canonical shapes; pick the one that
matches the agent's role and copy verbatim - do not invent new shapes.

## Shapes

### 1. Read-only analyzer (the 9 analysis agents)

Used by: `business-logic`, `data-access`, `form-analyzer`, `related-entity`,
`security`, `tab-analyzer`, `ui-mapper`, `validation`, `workflow`.

```json
{
    "permissions": {
        "defaultMode": "default",
        "allow": ["Read", "Glob", "Grep", "Write", "Edit", "Bash(ls)", "Bash(echo)"],
        "deny": ["Task", "WebSearch", "Bash(rm)", "Bash(del)"]
    }
}
```

`Edit` is allowed so an analyzer can repair its own JSON output if it produces
malformed text on the first pass. `Task` is denied because analysis agents
should not spawn subagents.

### 2. Interactive template generator

Used by: `template-generator` (API + UI). Allowed extra Bash commands for
file scaffolding.

```json
{
	"permissions": {
		"defaultMode": "default",
		"allow": ["Read", "Glob", "Grep", "Write", "Edit", "Bash(ls)", "Bash(cat)", "Bash(echo)", "Bash(mkdir:*)"],
		"deny": ["WebSearch", "Bash(rm)", "Bash(del)"]
	}
}
```

### 3. Conversion / planner agent

Used by: `entity-converter`, `viewmodel-creator`, `conversion-planner`.
Allows running `bun run` for orchestration.

```json
{
	"permissions": {
		"defaultMode": "default",
		"allow": ["Read", "Glob", "Grep", "Write", "Edit", "Bash(ls)", "Bash(echo)", "Bash(mkdir:*)", "Bash(test:*)", "Bash(bun run:*)", "Bash(tree:*)"],
		"deny": ["WebSearch", "Bash(rm)", "Bash(del)"]
	}
}
```

## What about MCP?

There used to be `<agent>.mcp.json` files alongside each settings file. They
contained only `{"mcpServers":{}}` - empty stubs. They were removed in the
April 2026 cleanup; the agents no longer pass `--mcp-config`. If you need an
MCP server (e.g. for SQL access during analysis), wire it up via the user-level
MCP configuration - do **not** reintroduce per-agent `*.mcp.json` files.

## Agents that do NOT need a settings file

The following agents are pure Bun/Node scripts that do not spawn `claude` and
therefore intentionally have no `settings/*.settings.json` file:

- `agents/spec-regenerator.ts` - regenerates SpecKit specs locally via
  `lib/spec-generator.ts`.
- `agents/interactive-template-merge.ts` - merges generated templates into the
  monorepo using local diff logic and the `prompts` package.
- `agents/poc-merge-analyzer.ts` - parser-only proof of concept that doesn't
  call any agent.

If any of these are ever changed to spawn a Claude session, add a settings file
and follow the rules above.

## Adding a new agent

1. Decide which canonical shape applies.
2. Create `settings/<agent>.settings.json` from that template.
3. Import in your agent script:
   ```ts
   import settings from "../settings/<agent>.settings.json" with { type: "json" };
   const settingsJson = JSON.stringify(settings);
   ```
4. Pass via `buildClaudeFlags({ settings: settingsJson, ... })`.
