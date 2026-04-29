#!/usr/bin/env bash
# Phase 3 Orchestrator Runs - Reference Data & Reports
#
# Run from the repository root (one level above scripts/):
#   bash scripts/run-phase3.sh
#
# Like run-phase2.sh, this is a hand-curated checklist. Each block targets one
# entity from the Phase 3 backlog (Barge Series, Calendars, Price Indexes,
# Reports). Run the orchestrator one entity at a time so you can review each
# analysis run interactively before moving on.
#
# Form-name verification (confirmed against
# C:\Dev\BargeOps.Admin.Mono\OnShore\apps\Onshore\Forms):
#
#   Barge Series   -> frmBargeSeriesSearch + frmBargeSeriesDetail   (standard pair)
#   Calendars      -> frmCalendarSearch    + frmCalendarDetail      (standard pair)
#                     frmCalendarWeekday is a child dialog launched from the
#                     Detail form; it is captured automatically via the
#                     Detail-tab / related-entity analyzers, NOT as its own run.
#   Price Indexes  -> frmPriceIndexes                                (single form,
#                     implements IBaseSearch; no separate Detail form)
#   Reports        -> frmReports                                     (single form,
#                     treeview-driven report runner used by end users)
#                     frmReportSearch / frmReportDetail are the ADMIN CRUD pair
#                     for report definitions and are scheduled separately below
#                     under "Optional - Report admin maintenance".
#
# Patterns used (same as Phase 2):
#   Search/Detail pair (standard):   --entity "EntityName"
#   Single form (custom out dir):    --entity "EntityName" --form-name "frmFormName"
#
# Add --generate-templates to also run template generation after analysis.

set -euo pipefail

# ============================================================
# PHASE 3 - REFERENCE DATA & REPORTS
# ============================================================

# ------------------------------------------------------------
# 1. Barge Series - frmBargeSeriesSearch + frmBargeSeriesDetail
# ------------------------------------------------------------
bun run agents/orchestrator.ts --entity "BargeSeries"

# ------------------------------------------------------------
# 2. Calendars - frmCalendarSearch + frmCalendarDetail
#    (frmCalendarWeekday is picked up via the Detail/related analyzers)
# ------------------------------------------------------------
bun run agents/orchestrator.ts --entity "Calendar"

# ------------------------------------------------------------
# 3. Price Indexes - frmPriceIndexes (single combined form)
#    --entity override keeps the Onshore-style entity-folder name.
# ------------------------------------------------------------
bun run agents/orchestrator.ts --entity "PriceIndexes" --form-name "frmPriceIndexes"

# ------------------------------------------------------------
# 4. Reports - frmReports (single combined form, treeview report runner)
# ------------------------------------------------------------
bun run agents/orchestrator.ts --entity "Reports" --form-name "frmReports"

# ============================================================
# OPTIONAL - Report admin maintenance (uncomment if in scope)
# ============================================================
#
# These cover the admin-side CRUD screens for report DEFINITIONS, not the
# end-user Reports runner above. Enable when the Reports admin module is
# part of the Phase 3 deliverable.
#
# Report definitions (Search/Detail pair)
#bun run agents/orchestrator.ts --entity "Report"
#
# Report Categories (single form lookup)
#bun run agents/orchestrator.ts --entity "ReportCategories" --form-name "frmReportCategories"
#
# Report Parameter Types (single form lookup)
#bun run agents/orchestrator.ts --entity "ReportParameterTypes" --form-name "frmReportParameterTypes"
