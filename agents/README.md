# Conversion Agents

This directory contains specialized agents for converting legacy VB.NET Windows Forms to ASP.NET Core MVC. The agents are built using the Claude Agent SDK and leverage system prompts for specialized behavior.

## Agent Types

### 🔧 Analysis Agents (Orchestrated)

These are the extraction agents that analyze legacy forms and generate templates:

- **orchestrator.ts** - Master agent that coordinates all analysis steps (1-10 for search/detail, 1-9 for single forms)
- **form-structure-analyzer.ts** - Step 1: Extracts UI components and controls from forms
- **business-logic-extractor.ts** - Step 2: Extracts business rules and validation logic
- **data-access-analyzer.ts** - Step 3: Analyzes queries and stored procedures
- **security-extractor.ts** - Step 4: Extracts authorization patterns and permissions
- **ui-component-mapper.ts** - Step 5: Maps legacy controls to modern equivalents
- **form-workflow-analyzer.ts** - Step 6: Extracts user flows and state management
- **detail-tab-analyzer.ts** - Step 7: Extracts tab structure and related entities
- **validation-extractor.ts** - Step 8: Extracts all validation logic
- **related-entity-analyzer.ts** - Step 9: Extracts entity relationships
- **conversion-template-generator-api.ts** - Step 10a: API + Shared template generation (run separately)
- **conversion-template-generator-ui.ts** - Step 10b: UI template generation (run separately)
- **conversion-template-generator.ts** - Wrapper to run API + UI generators in sequence

**Orchestrator Usage:**
```bash
# Interactive - prompts for form selection
bun run agents/orchestrator.ts

# With form name (entity auto-extracted)
bun run agents/orchestrator.ts --form-name "frmFacilitySearch"

# With entity and form name
bun run agents/orchestrator.ts --entity "Facility" --form-name "frmFacilitySearch"

# Single form (non-Search/Detail)
bun run agents/orchestrator.ts --form-name "frmFuelPrices"

# Skip specific steps
bun run agents/orchestrator.ts --entity "Facility" --skip-steps "3,5,7"
```

**Template Generator Usage:**
```bash
# Generate API + Shared templates
bun run generate-template-api --entity "Facility"

# Generate UI templates (detail screens)
bun run generate-template-ui --entity "Facility"

# Run both in sequence
bun run generate-templates --entity "Facility"

# Or direct invocation
bun run agents/conversion-template-generator.ts --entity "Facility"
```
Notes:
- Template generation is interactive and runs in Claude Code
- You can rerun templates without re-running analysis steps 1-10
- For corrected patterns and checklists, see [`docs/FIXES_README.md`](../docs/FIXES_README.md) and [`docs/TEMPLATE_GENERATION_FIXES_CORRECTED.md`](../docs/TEMPLATE_GENERATION_FIXES_CORRECTED.md)

### 🛠️ Local-only Tooling Agents

These agents are pure Bun/Node scripts that do **not** spawn `claude` and are
not part of the orchestrated pipeline. They have no `settings/*.settings.json`
file and use no system prompt.

#### spec-regenerator.ts

Regenerates SpecKit specs from existing analysis JSON. Use this when you've
updated `lib/spec-generator.ts` and want to refresh `.speckit/entities/<Entity>/`
without re-running the orchestrator analysis steps. Resolves analysis paths
through [`lib/output-paths.ts`](../lib/output-paths.ts) so it transparently
handles nested-search-detail, nested-single-form, and flat layouts.

```bash
bun run regenerate-spec --entity Facility
```

#### interactive-template-merge.ts

Interactively merges generated templates from `output/<Entity>/templates/` into
the live monorepo (`BargeOps.Admin.Mono`). Detects merge conflicts via local C#
parsing, presents a 3-way diff, and lets the user choose accept / skip /
custom-merge per file. Supports `--dry-run`, `--auto`, and `--rollback`.

See [`docs/README_InteractiveTemplateMerge.md`](../docs/README_InteractiveTemplateMerge.md)
and [`docs/DEVELOPER_GUIDE_InteractiveTemplateMerge.md`](../docs/DEVELOPER_GUIDE_InteractiveTemplateMerge.md)
for full usage and architecture.

```bash
bun run agents/interactive-template-merge.ts --entity Customer
bun run agents/interactive-template-merge.ts --entity Customer --dry-run
bun run agents/interactive-template-merge.ts --entity Customer --auto
bun run agents/interactive-template-merge.ts --rollback --entity Customer
```

#### poc-merge-analyzer.ts

Proof-of-concept C# parser used to validate the merge-conflict detection
strategy before `interactive-template-merge.ts` was built. Kept for reference
and one-off file diffing.

```bash
bun run agents/poc-merge-analyzer.ts --generated <generated.cs> --existing <live.cs>
```

### 🚀 System Prompt Agents (New)

These agents use specialized system prompts for guided conversion work:

#### entity-converter.ts
Converts and migrates entities with proper Dapper data access patterns.

**Uses:** `system-prompts/entity-conversion-prompt.md`

**Usage:**
```bash
# Direct command
bun run agents/entity-converter.ts "Convert the Facility entity"

# With entity flag
bun run agents/entity-converter.ts --entity Facility

# Specific task
bun run agents/entity-converter.ts --entity Facility "Add navigation properties for FacilityBerth"

# Via npm script
bun run entity-convert --entity Facility
```

**Features:**
- Entity analysis and relationship mapping
- Dapper repository pattern guidance
- Implementation status documentation
- Safety checks for data integrity
- Follows project architecture patterns

#### viewmodel-creator.ts
Creates ViewModels following MVVM patterns with validation and display attributes.

**Uses:** `system-prompts/viewmodel-generator-prompt.md`

**Usage:**
```bash
# Direct command
bun run agents/viewmodel-creator.ts "Create a ViewModel for Facility list view"

# With entity flag
bun run agents/viewmodel-creator.ts --entity Facility

# Specific form type
bun run agents/viewmodel-creator.ts --entity Facility --form-type Detail

# Via npm script
bun run viewmodel-create --entity Facility --form-type Search
```

**Features:**
- MVVM pattern enforcement
- Common ViewModel patterns (Create/Edit, List, Details)
- Validation best practices
- SelectListItem population patterns
- Display and validation attributes

#### conversion-planner.ts
Creates comprehensive conversion plans with dependency management.

**Uses:** `system-prompts/conversion-orchestrator-prompt.md`

**Usage:**
```bash
# Direct command
bun run agents/conversion-planner.ts "Plan the Facility conversion"

# With entity flag
bun run agents/conversion-planner.ts --entity Facility

# Complex planning
bun run agents/conversion-planner.ts "Create a conversion plan for frmFacilitySearch and frmFacilityDetail"

# Via npm script
bun run plan-conversion --entity Facility
```

**Features:**
- Dependency mapping and sequencing
- Phase-based conversion approach
- Comprehensive documentation templates
- Quality assurance checklists
- Risk assessment and mitigation

## NPM Scripts

### System Prompt Agents (Interactive)
```bash
# Entity conversion with Dapper data access
bun run entity-convert [--entity <name>] [prompt]

# ViewModel creation following MVVM patterns
bun run viewmodel-create [--entity <name>] [--form-type <type>] [prompt]

# Conversion planning and coordination
bun run plan-conversion [--entity <name>] [prompt]
```

### Analysis & Template Generation
```bash
# Run orchestrator (Steps 1-9)
bun run convert [--entity <name>] [--form-name <name>]
bun run agents/orchestrator.ts --entity "Facility"

# Generate templates (Step 10a/10b) - INTERACTIVE
bun run generate-template-api --entity <name>
bun run generate-template-ui --entity <name>
bun run generate-templates --entity <name>
bun run agents/conversion-template-generator.ts --entity "Facility"
```

### Individual Analysis Agents (Usually run via orchestrator)
```bash
bun run analyze-form            # Step 1: Form structure
bun run analyze-business        # Step 2: Business logic
bun run analyze-data            # Step 3: Data access
bun run analyze-security        # Step 4: Security patterns
```

### Development & Build
```bash
bun run compile                 # Compile all agents to bin/
bun run scripts/compile-all.ts  # Direct compilation
```

## Typical Workflows

### Workflow 1: Full Analysis + Template Generation (Recommended)
When starting conversion of a legacy form:

```bash
# 1. Run orchestrator to extract all data from legacy forms (Steps 1-9)
bun run agents/orchestrator.ts --form-name "frmFacilitySearch"
# OR for single forms:
bun run agents/orchestrator.ts --form-name "frmFuelPrices"

# 2. Review analysis outputs in output/Facility/
# - form-structure-search.json, form-structure-detail.json
# - business-logic.json, data-access.json
# - security.json, ui-mapping.json, workflow.json, tabs.json
# - validation.json, related-entities.json
# - child-forms.json (if child forms detected)

# 3. Generate conversion templates interactively (Step 10a/10b)
bun run generate-template-api --entity "Facility"
bun run generate-template-ui --entity "Facility"
# or run both in sequence:
# bun run generate-templates --entity "Facility"
# This launches interactive Claude sessions to create:
# - conversion-plan-api.md
# - conversion-plan-ui.md
# - Code templates in templates/shared/, templates/api/, templates/ui/

# 4. Review and implement generated templates
```

### Workflow 2: Plan-First Conversion (New Entity)
When creating a new entity from scratch:

```bash
# 1. Create a comprehensive plan
bun run plan-conversion --entity Facility

# 2. Convert the entity based on the plan
bun run entity-convert --entity Facility "Implement the conversion plan"

# 3. Create ViewModels for each form
bun run viewmodel-create --entity Facility --form-type Search
bun run viewmodel-create --entity Facility --form-type Detail
```

### Workflow 3: Iterative Enhancement
When improving existing conversions:

```bash
# Add specific functionality
bun run entity-convert --entity Facility "Add auditing fields CreatedBy and CreatedDate"

# Enhance ViewModels
bun run viewmodel-create --entity Facility "Add pagination support to the list ViewModel"

# Update documentation
bun run plan-conversion --entity Facility "Update implementation status"
```

## Common Flags

All system prompt agents support these Claude CLI flags:

- `--debug` - Enable debug mode
- `--verbose` - Show verbose output
- `--continue` - Continue most recent conversation
- `--model <name>` - Use specific model (sonnet, opus, haiku)
- `--settings <file>` - Load custom settings
- `--add-dir <path>` - Add additional working directory

## Output Locations

The orchestrator writes analysis artifacts in a **nested, form-name-suffixed**
layout under `output/<Entity>/<formName>/`. Filenames carry the form name as a
middle segment so search and detail artifacts coexist without collision.

### Analysis Agents - Search/Detail pair (typical)

```
output/<Entity>/
├── conversion-status.json                                       # written by orchestrator
├── child-forms.json                                             # if child forms detected
├── frm<Entity>Search/
│   ├── form-structure-search.frm<Entity>Search.json            # Step 1a
│   ├── business-logic.frm<Entity>Search.json                   # Step 3 (Search-scoped)
│   ├── data-access.frm<Entity>Search.json                      # Step 4
│   ├── security.frm<Entity>Search.json                         # Step 5
│   ├── ui-mapping.frm<Entity>Search.json                       # Step 6
│   ├── workflow.frm<Entity>Search.json                         # Step 7
│   ├── validation.frm<Entity>Search.json                       # Step 9
│   └── related-entities.frm<Entity>Search.json                 # Step 10
└── frm<Entity>Detail/
    ├── form-structure-detail.frm<Entity>Detail.json            # Step 1b
    └── tabs.frm<Entity>Detail.json                             # Step 8 (Detail-scoped)
```

### Analysis Agents - Single form

```
output/<Entity>/
├── conversion-status.json
└── frm<Form>/
    ├── form-structure.frm<Form>.json
    ├── business-logic.frm<Form>.json
    ├── data-access.frm<Form>.json
    ├── security.frm<Form>.json
    ├── ui-mapping.frm<Form>.json
    ├── workflow.frm<Form>.json
    ├── tabs.frm<Form>.json
    ├── validation.frm<Form>.json
    └── related-entities.frm<Form>.json
```

> Notes:
> - Path resolution is centralized in [`lib/output-paths.ts`](../lib/output-paths.ts).
>   Always go through that helper instead of hard-coding paths.
> - `bun run audit-output` reports any entity whose on-disk artifacts don't match
>   the layout / status file.
> - Some legacy entities (e.g. `Fleet`) use a flat layout produced by the alternate
>   master-plan-only pipeline. The auditor recognizes both.

### Template Generators (Step 10a/10b)
```
output/<Entity>/
├── conversion-plan-api.md        # API + Shared conversion guide
├── conversion-plan-ui.md         # UI conversion guide (detail screens)
└── templates/
    ├── shared/                   # BargeOps.Shared DTOs (create first!)
    │   └── Dto/
    │       ├── {Entity}Dto.cs
    │       ├── {Entity}SearchRequest.cs
    │       └── {Child}Dto.cs
    ├── api/                      # API components
    │   ├── Controllers/
    │   ├── Repositories/
    │   └── Services/
    └── ui/                       # UI components
        ├── Controllers/
        ├── Services/
        ├── ViewModels/
        ├── Views/
        └── wwwroot/js/
```

### System Prompt Agents
```
.claude/tasks/
└── {Entity}_IMPLEMENTATION_STATUS.md  # Implementation tracking
```

## Project Conventions

All agents follow these project standards from BargeOps.Admin.Mono `CLAUDE.md` and `.cursorrules`:

### Critical Conventions

- ✅ Always use `IdentityConstants.ApplicationScheme` (not "Cookies")
- ✅ Use MVVM pattern: ViewModels over @ViewBag/@ViewData
- ✅ Add comments sparingly, only for complex issues
- ✅ Entity-specific files go in `.claude/tasks/{EntityName}_*.md`

### Namespace Conventions

**Shared Project (DTOs and Models):**
- Base DTOs: `BargeOps.Shared.Dto` - Location: `src/BargeOps.Shared/BargeOps.Shared/Dto/`
- Admin DTOs: `BargeOps.Shared.Dto.Admin` - Location: `src/BargeOps.Shared/BargeOps.Shared/Dto/Admin/`
- Repository Interfaces: `BargeOps.Shared.Interfaces`
- Service Interfaces: `BargeOps.Shared.Services`

**API Project:**
- Controllers: `Admin.Api.Controllers`
- Services: `Admin.Api.Services`
- Interfaces: `Admin.Api.Interfaces`
- Repository Abstractions: `Admin.Infrastructure.Abstractions`
- Repository Implementations: `Admin.Infrastructure.Repositories`

**UI Project:**
- Controllers: `BargeOpsAdmin.Controllers`
- ViewModels: `BargeOpsAdmin.ViewModels`
- Services: `BargeOpsAdmin.Services`
- AppClasses: `BargeOpsAdmin.AppClasses`

**Deprecated (DO NOT USE):**
- ❌ `Admin.Domain.Models` → Use `BargeOps.Shared.Dto`
- ❌ `Admin.Domain.Dto` → Use `BargeOps.Shared.Dto`
- ❌ `Admin.Domain.Interfaces` → Use `BargeOps.Shared.Interfaces`

### Naming Conventions

- **ID Fields**: Always uppercase `ID` (e.g., `LocationID`, `BargeID`, `CustomerID`, NOT `LocationId`)
- **File-Scoped Namespaces**: Prefer `namespace BargeOps.Shared.Dto;` over braced namespaces
- **Async Methods**: Must use suffix "Async" (e.g., `GetByIdAsync`, `SaveAsync`)
- **Interfaces**: Prefix with "I" (e.g., `IBoatLocationService`)

## System Prompts

The system prompt agents use markdown files in `system-prompts/`:

- `entity-conversion-prompt.md` - Entity conversion guidelines
- `viewmodel-generator-prompt.md` - ViewModel creation patterns
- `conversion-orchestrator-prompt.md` - Conversion planning strategies

See `system-prompts/README.md` for details on creating custom prompts.

## Adding New Agents

To create a new system-prompt-based agent:

1. **Create system prompt** in `system-prompts/my-agent-prompt.md`
2. **Create agent script** in `agents/my-agent.ts`:
   ```typescript
   #!/usr/bin/env -S bun run
   import { spawn } from "bun";
   import { buildClaudeFlags, getPositionals, parsedArgs, resolvePath } from "../lib/flags";
   import myPrompt from "../system-prompts/my-agent-prompt.md" with { type: "text" };
   import mySettings from "../settings/my-agent.settings.json" with { type: "json" };

   const projectRoot = resolvePath("../", import.meta.url);

   async function main() {
       const prompt = getPositionals().join(" ").trim();
       const flags = buildClaudeFlags({
           "append-system-prompt": myPrompt,
           settings: JSON.stringify(mySettings),
       });

       const child = spawn(["claude", ...flags, prompt], {
           stdin: "inherit",
           stdout: "inherit",
           stderr: "inherit",
           env: { ...process.env, CLAUDE_PROJECT_DIR: projectRoot },
       });

       await child.exited;
       process.exit(child.exitCode ?? 0);
   }
   await main();
   ```

3. **Create settings file** in `settings/my-agent.settings.json`
4. **Add npm script** to `package.json`:
   ```json
   "my-agent": "bun run agents/my-agent.ts"
   ```
5. **Make executable**: `chmod +x agents/my-agent.ts`
6. **Document** in this README

## Troubleshooting

### Agent won't run
- Ensure Bun is installed: `bun --version`
- Check file is executable: `chmod +x agents/<agent>.ts` (Unix/Mac)
- Verify Claude CLI is installed: `claude --version`
- For Windows: Use `bun run agents/<agent>.ts` instead of direct execution

### "MCP config file not found" error
The empty `settings/*.mcp.json` stubs were removed in the April 2026 cleanup;
agents no longer pass `--mcp-config`. If you're seeing a stale error referring
to one of these files, you're on an outdated branch - rebuild with
`bun install` and re-run. Configure MCP servers at the user level if you need
SQL or other external tools during analysis.

### "Input must be provided" error (Template Generator)
- The conversion-template-generator requires an initial prompt
- This is automatically provided by the script
- If you see this error, check that the `initialPrompt` variable is being passed to args

### System prompt not applied
- Check the import path in the agent file
- Verify system prompt file exists in `system-prompts/`
- Ensure `with { type: "text" }` is used in import
- Verify it's passed via `--append-system-prompt` flag, not as positional arg

### Settings not loading
- Verify settings file exists in `settings/`
- Check JSON syntax is valid
- Ensure `with { type: "json" }` is used in import
- Settings should be stringified: `JSON.stringify(settings)`

### Orchestrator fails mid-step
- Check output directory exists and is writable
- Review the specific agent's output for errors
- Use `--skip-steps` to skip problematic steps: `--skip-steps "3,5"`
- Each step outputs to `output/<Entity>/<file>.json`

### Child forms not detected
- Ensure the Forms directory path is correct
- Check that form files exist in the expected location
- Child forms are detected by scanning for `ShowDialog()` calls

## Resources

- [Claude Agent SDK Documentation](https://docs.anthropic.com/claude/docs)
- [System Prompts Guide](../system-prompts/README.md)
- [Project Conventions](../CLAUDE.md)
- [Conversion Task Documentation](../.claude/tasks/)

## Support

For issues or questions:
- Check existing documentation in `.claude/tasks/`
- Review system prompt guidelines
- Consult the main project CLAUDE.md
- Review conversion examples in the codebase
