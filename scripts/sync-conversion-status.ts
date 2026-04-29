#!/usr/bin/env -S bun run
/**
 * Reconciles `output/<Entity>/conversion-status.json` with what's actually on disk.
 *
 * For each step in the status file, if the referenced output file exists, mark
 * the step as `completed`. If not, leave the existing status alone. Recomputes
 * `completedSteps`, `failedSteps`, `skippedSteps`, and `overallStatus`.
 *
 * Useful when a status file shows "skipped" or "running" but the analysis JSON
 * artifacts are present (e.g. after a manual rerun aborted, or after restoring
 * artifacts from git history).
 *
 * Usage:
 *   bun run scripts/sync-conversion-status.ts --entity Vendor
 *   bun run scripts/sync-conversion-status.ts --entity Vendor --dry-run
 *   bun run scripts/sync-conversion-status.ts --all
 */

import { existsSync, readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { resolveStatusArtifactPath, type ConversionStatus, type ConversionStatusStep } from "../lib/output-paths";

interface CliOptions {
	entity?: string;
	all?: boolean;
	dryRun?: boolean;
}

function parseArgs(): CliOptions {
	const args = process.argv.slice(2);
	const opts: CliOptions = {};
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (a === "--entity") opts.entity = args[++i];
		else if (a === "--all") opts.all = true;
		else if (a === "--dry-run") opts.dryRun = true;
	}
	return opts;
}

function syncEntity(entityRoot: string, entity: string, dryRun: boolean): { changed: boolean; summary: string } {
	const statusPath = path.join(entityRoot, "conversion-status.json");
	if (!existsSync(statusPath)) {
		return { changed: false, summary: `${entity}: no conversion-status.json` };
	}

	const status = JSON.parse(readFileSync(statusPath, "utf-8")) as ConversionStatus;
	const steps = status.steps ?? [];
	let updates = 0;

	for (const step of steps) {
		const filePath = resolveStatusArtifactPath(entityRoot, step);
		if (!filePath) continue;
		if (existsSync(filePath) && step.status !== "completed") {
			step.status = "completed";
			step.exitCode = 0;
			step.error = undefined;
			updates++;
		}
	}

	const completedSteps = steps.filter((s: ConversionStatusStep) => s.status === "completed").length;
	const failedSteps = steps.filter((s: ConversionStatusStep) => s.status === "failed").length;
	const skippedSteps = steps.filter((s: ConversionStatusStep) => s.status === "skipped").length;
	const pendingSteps = steps.filter((s: ConversionStatusStep) => s.status === "pending" || s.status === "running").length;

	status.completedSteps = completedSteps;
	status.failedSteps = failedSteps;
	status.skippedSteps = skippedSteps;

	if (failedSteps > 0) status.overallStatus = "failed";
	else if (pendingSteps > 0) status.overallStatus = "running";
	else status.overallStatus = "completed";

	const summary = `${entity}: ${updates} step(s) updated; completed=${completedSteps} failed=${failedSteps} skipped=${skippedSteps} pending=${pendingSteps}`;

	if (updates > 0 && !dryRun) {
		writeFileSync(statusPath, JSON.stringify(status, null, 2), "utf-8");
	}

	return { changed: updates > 0, summary };
}

async function main() {
	const opts = parseArgs();
	const projectRoot = path.resolve(import.meta.dir, "..");
	const outputRoot = path.join(projectRoot, "output");

	let entities: string[] = [];
	if (opts.all) {
		entities = readdirSync(outputRoot).filter((name) => {
			const p = path.join(outputRoot, name);
			return statSync(p).isDirectory() && existsSync(path.join(p, "conversion-status.json"));
		});
	} else if (opts.entity) {
		entities = [opts.entity];
	} else {
		console.error("Usage: --entity <name> | --all  [--dry-run]");
		process.exit(1);
	}

	for (const e of entities) {
		const entityRoot = path.join(outputRoot, e);
		const { summary } = syncEntity(entityRoot, e, opts.dryRun ?? false);
		console.log(summary);
	}

	if (opts.dryRun) console.log("\n(dry run - no files written)");
}

await main();
