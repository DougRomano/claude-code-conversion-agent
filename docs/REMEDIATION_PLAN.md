# Output Remediation Plan

Generated: 2026-04-28

This document is the operator-facing companion to the
[conversion-agents-completeness-review plan](../.cursor/plans/conversion-agents-completeness-review_e86cd482.plan.md).
Re-run `bun run audit-output` followed by `bun run resume-incomplete -- --write` to refresh the data below.

## How to use this document

```bash
# 1. Refresh the audit
bun run audit-output

# 2. Regenerate this plan from the audit
bun run resume-incomplete -- --write

# 3. Inspect the generated PowerShell script
cat scripts/resume-incomplete-entities.generated.ps1

# 4. Run resume commands one at a time (each is an interactive Claude session)
bun run agents/orchestrator.ts --entity "Facility" --form-name "frmFacilitySearch" --resume
```

## Status snapshot (post-tooling-fix audit)

The corrected audit (running against the nested form-name-suffixed layout)
flags **14 entities** that need attention plus **2 misplaced master-plan-only
folders**.

### Abandoned mid-run (orchestrator status = `running` or `failed`)

| Entity | First incomplete step | Resume command |
|--------|----------------------|----------------|
| `Barge` | step 1 (Form Structure - Search) | `bun run agents/orchestrator.ts --entity "Barge" --form-name "frmBargeSearch" --resume` |
| `BoatStatus` | step 3 (Data Access) | `bun run agents/orchestrator.ts --entity "BoatStatus" --form-name "frmBoatStatus" --resume` |
| `CustomerPortalGroup` | step 2 (Form Structure - Detail) | `bun run agents/orchestrator.ts --entity "CustomerPortalGroup" --resume` |
| `Facility` | step 1 (Form Structure - Search) | `bun run agents/orchestrator.ts --entity "Facility" --form-name "frmFacilitySearch" --resume` |

### Missing required artifacts (status = `completed` but artifacts not on disk)

| Entity | Missing | Resume command |
|--------|---------|----------------|
| `BargePositionHistory` | 3 form-structure / tabs files | `bun run agents/orchestrator.ts --entity "BargePositionHistory" --detail-form "frmBargePositions" --search-form "frmBargePositionHistory" --resume` |
| `BargeTonnages` | 6 search-side artifacts | `bun run agents/orchestrator.ts --entity "BargeTonnages" --detail-form "frmEnterTonnages" --search-form "frmBargeTonnages" --resume` |
| `BoatFuel` | 8 search-side artifacts | `bun run agents/orchestrator.ts --entity "BoatFuel" --resume` |
| `BusinessUnit` | ui-mapping + workflow | `bun run agents/orchestrator.ts --entity "BusinessUnit" --form-name "frmBusinessUnit" --resume` |
| `ConsignmentFacilities` | business-logic | `bun run agents/orchestrator.ts --entity "ConsignmentFacilities" --form-name "frmConsignFacilities" --resume` |
| `Customer` | business-logic | `bun run agents/orchestrator.ts --entity "Customer" --resume` |
| `DivisionCodes` | 7 search-side artifacts | `bun run agents/orchestrator.ts --entity "DivisionCodes" --search-form "frmDivisionCodes" --resume` |
| `LockStatus` | 7 search-side artifacts | `bun run agents/orchestrator.ts --entity "LockStatus" --resume` |

### Empty placeholder

| Entity | Action |
|--------|--------|
| `FuelPrices` | `bun run agents/orchestrator.ts --entity "FuelPrices"` (run from scratch) |

### Special handling

| Folder | Issue | Action |
|--------|-------|--------|
| `Fleet` | Flat layout (`output/Fleet/business-logic.json` etc.) - produced by the alternate master-plan-only pipeline, not by the orchestrator | Audit now correctly classifies Fleet as `flat` mode and reports the 6 missing flat artifacts (`form-structure-search`, `ui-mapping`, `workflow`, `tabs`, `validation`, `related-entities`). Decide: (a) re-run the full orchestrator with `--form-name frmFleetDetail` to produce a canonical nested layout, or (b) accept Fleet as a master-plan-only entity and run only the missing analyzers manually. |
| `frmBusinessUnit/` | Misplaced top-level master-plan-only folder; duplicates `BusinessUnit/` | Move `frmBusinessUnit_Conversion_Master_Plan.md` into `output/BusinessUnit/` and delete the empty top-level folder. |
| `frmConsignFacilities/` | Misplaced top-level master-plan-only folder; duplicates `ConsignmentFacilities/` | Move `frmConsignFacilities_Conversion_Master_Plan.md` into `output/ConsignmentFacilities/` and delete. |
| `Vendor` | All status steps recorded as `skipped`, but actual analysis files exist | No action - the skipped status was from a re-run attempt; the analysis JSONs are real and template generation has already produced `output/Vendor/templates/`. |
| `BargeEvent` | Analysis complete under `frmBargeEvent/` but no master plan / templates | `bun run generate-templates --entity "BargeEvent"` once analysis is verified. |

## Why this isn't fully automated

Each `--resume` invocation launches an interactive `claude` CLI session that
streams from the Anthropic API. Running 14 of these unattended would be:

1. **Expensive** - each step performs deep analysis with large context windows.
2. **Error-prone** - failures need a human to choose between retry / skip / fix.
3. **Stateful** - some entities have non-standard form names that need
   `--search-form`/`--detail-form` overrides; mistakes corrupt
   `conversion-status.json`.

The generated `scripts/resume-incomplete-entities.generated.ps1` is intended as
a checklist - run commands one at a time and inspect the output before moving on.
