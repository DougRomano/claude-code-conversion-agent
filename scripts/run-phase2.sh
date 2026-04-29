#!/usr/bin/env bash
# Phase 2 Orchestrator Runs - Global Admin & Business Unit Admin
#
# Run from the repository root (one level above scripts/):
#   bash scripts/run-phase2.sh
#
# This file is a hand-curated checklist of orchestrator commands - each line is
# usually commented out so you can uncomment and run them one at a time.
# For the auto-generated equivalent that pulls from the latest audit output,
# see scripts/resume-incomplete-entities.ts (`bun run resume-incomplete --write`).
#
# Patterns used:
#   Search/Detail pair (standard):     --entity "EntityName"
#                                      Auto-constructs frm{Entity}Search + frm{Entity}Detail
#
#   Search/Detail pair (non-standard): --entity "EntityName" --search-form frmXxx --detail-form frmXxxDetail
#                                      Used when the search form lacks the "Search" suffix
#
#   Single form:                       --entity "EntityName" --form-name "frmFormName"
#                                      Used when Onshore has one combined form (no Search/Detail split)
#                                      --entity override sets the output directory name to match the Excel entity
#
# Run one at a time. Each call is sequential and interactive.
# Add --generate-templates to also run template generation after analysis.

# ============================================================
# GLOBAL ADMIN - Phase 2
# ============================================================

# Barge Cover Types — frmBargeCoverTypes (single form, no Search/Detail split)
#bun run agents/orchestrator.ts --form-name "frmBargeCoverTypes"

# Barge Event Types — frmEventTypes (single form; Onshore form name omits "Barge" prefix)
#---bun run agents/orchestrator.ts --entity "BargeEventTypes" --form-name "frmEventTypes"

# Barge Tonnages — frmBargeTonnages (search) + frmEnterTonnages (detail/entry)
#--bun run agents/orchestrator.ts --entity "BargeTonnages" --search-form frmBargeTonnages --detail-form frmEnterTonnages

# BargeEx Configs — frmBargeEx (single form; Onshore form name omits "Configs" suffix)
#--bun run agents/orchestrator.ts --entity "BargeExConfigs" --form-name "frmBargeEx"

# Business Units — frmBusinessUnits NOT FOUND in Onshore Forms directory.
# TODO: Verify the correct form name before running. Possible candidates to investigate:
#   - frmBusinessUnit, frmBusUnits, or lives under a sub-project/subdirectory
# bun run agents/orchestrator.ts --entity "BusinessUnits" --form-name "frmBusinessUnits"

# Divisions — frmDivisionCodes + frmDivisionCodesDetail (non-standard: search form lacks "Search" suffix)
#--bun run agents/orchestrator.ts --entity "DivisionCodes" --search-form frmDivisionCodes --detail-form frmDivisionCodesDetail

# Lock & Dam Status — frmLockStatusSearch + frmLockStatusDetail (standard Search/Detail pair)
# Note: Onshore uses "LockStatus" not "LockDamStatus"
#---bun run agents/orchestrator.ts --entity "LockStatus"

# Parts & Service Codes — frmPartsServiceCodes (single form, no Search/Detail split)
#---bun run agents/orchestrator.ts --form-name "frmPartsServiceCodes"

# River Drafts — two separate forms covering different draft views
#---bun run agents/orchestrator.ts --entity "RiverSegmentDraft" --form-name "frmRiverSegmentDraft"
#---bun run agents/orchestrator.ts --entity "BargeDraft" --form-name "frmBargeDraft"

# Validation Lists — frmValidationLists (single form, no Search/Detail split)
#---bun run agents/orchestrator.ts --form-name "frmValidationLists"

# ============================================================
# BUSINESS UNIT ADMIN - Phase 2
# ============================================================

# Consignment Facilities — frmConsignFacilities (single form - Assignment screen only)
# Note: Onshore uses "ConsignFacilities" not "ConsignmentFacilities"
bun run agents/orchestrator.ts --entity "ConsignmentFacilities" --form-name "frmConsignFacilities"
