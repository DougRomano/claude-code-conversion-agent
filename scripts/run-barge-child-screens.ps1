# Run Orchestrator for All 7 Barge Child Screens
# Usage: .\run-barge-child-screens.ps1 [--GenerateTemplates] [--CreateSpec] [--ResumeOnly]
#
# Options:
#   -GenerateTemplates  Run --generate-templates after each analysis (interactive)
#   -CreateSpec         Run --create-spec after each analysis
#   -ResumeOnly         Resume incomplete forms only (skip already-completed)

param(
    [switch]$GenerateTemplates,
    [switch]$CreateSpec,
    [switch]$ResumeOnly
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$agentRoot = Split-Path -Parent $scriptDir

Set-Location $agentRoot

$forms = @(
    "frmBargeCharters",
    "frmBargeDraft",
    "frmBargePositions",
    "frmBargeEvent",
    "frmBargeTokenColors",
    "frmBargeTokenMap",
    "frmBargeConditions"
)

$step = 1
foreach ($form in $forms) {
    $entity = $form -replace "^frm", ""
    $statusFile = Join-Path $agentRoot "output\$entity\conversion-status.json"

    if ($ResumeOnly -and (Test-Path $statusFile)) {
        $status = Get-Content $statusFile | ConvertFrom-Json
        if ($status.overallStatus -eq "completed") {
            Write-Host "`nSkipping $form (already completed)" -ForegroundColor Gray
            $step++
            continue
        }
        Write-Host "`n========================================" -ForegroundColor Cyan
        Write-Host "RESUMING $step of $($forms.Count): $form" -ForegroundColor Cyan
        Write-Host "========================================`n" -ForegroundColor Cyan
        $runArgs = @("run", "agents/orchestrator.ts", "--entity", $entity, "--resume")
    } else {
        Write-Host "`n========================================" -ForegroundColor Cyan
        Write-Host "STEP $step of $($forms.Count): $form" -ForegroundColor Cyan
        Write-Host "========================================`n" -ForegroundColor Cyan
        $runArgs = @("run", "agents/orchestrator.ts", "--form-name", $form)
    }
    if ($CreateSpec) {
        $runArgs += "--create-spec"
    }
    if ($GenerateTemplates) {
        $runArgs += "--generate-templates"
    }

    & bun $runArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "`nOrchestrator failed for $form. Exit code: $LASTEXITCODE" -ForegroundColor Red
        Write-Host "Resume with: bun run agents/orchestrator.ts --entity `"$($form -replace '^frm', '')`" --resume" -ForegroundColor Yellow
        exit $LASTEXITCODE
    }
    $step++
}

Write-Host "`nAll 7 Barge child screen analyses completed successfully." -ForegroundColor Green
