#!/usr/bin/env -S bun run
/**
 * Audit conversion analysis outputs in /output to find:
 *  - Failed / pending steps from conversion-status.json
 *  - Step output files referenced in conversion-status.json that are missing on disk
 *  - Missing "required" analysis files for template generation, in whichever
 *    layout the entity actually uses (nested form-name-suffixed, nested single-form, or flat).
 *
 * Usage:
 *   bun run scripts/audit-output.ts
 *   bun run audit-output
 *
 * The audit script and the orchestrator share a single source of truth for output
 * paths via lib/output-paths.ts; do NOT hard-code layout assumptions here.
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import {
	type ConversionStatus,
	type ConversionStatusStep,
	type EntityLayout,
	detectEntityLayout,
	getExpectedArtifactPaths,
	resolveStatusArtifactPath,
} from "../lib/output-paths";

interface EntityAudit {
	folder: string;
	entity: string;
	formName?: string;
	overallStatus?: string;
	layout: EntityLayout;
	hasTemplatesFolder: boolean;
	problemSteps: ConversionStatusStep[];
	missingStepOutputs: Array<{ stepNumber: number; outputFile: string; stepName: string; status: string; expectedAt: string }>;
	missingForTemplateGen: string[];
}

async function exists(p: string): Promise<boolean> {
	try {
		await fs.access(p);
		return true;
	} catch {
		return false;
	}
}

async function readJson<T>(p: string): Promise<T> {
	const raw = await fs.readFile(p, "utf8");
	return JSON.parse(raw) as T;
}

async function findEntityFolders(outputRoot: string): Promise<string[]> {
	const entries = await fs.readdir(outputRoot, { withFileTypes: true });
	return entries
		.filter((e) => e.isDirectory() && !e.name.startsWith("_"))
		.map((e) => e.name)
		.sort();
}

async function auditEntity(outputRoot: string, folder: string): Promise<EntityAudit | null> {
	const entityRoot = path.join(outputRoot, folder);
	const layout = detectEntityLayout(entityRoot, folder);

	const statusPath = path.join(entityRoot, "conversion-status.json");
	const hasStatus = await exists(statusPath);
	const status: ConversionStatus | null = hasStatus ? await readJson<ConversionStatus>(statusPath) : null;

	const hasTemplatesFolder = await exists(path.join(entityRoot, "templates"));

	const steps = status?.steps ?? [];
	const problemSteps = steps.filter((s) => s.status === "failed" || s.status === "pending" || s.status === "running");

	const missingStepOutputs: EntityAudit["missingStepOutputs"] = [];
	for (const s of steps) {
		if (!s.outputFile) continue;
		if (s.status === "skipped") continue;
		const p = resolveStatusArtifactPath(entityRoot, s);
		if (!p) continue;
		if (!(await exists(p))) {
			missingStepOutputs.push({
				stepNumber: s.stepNumber,
				outputFile: s.outputFile,
				stepName: s.name,
				status: s.status,
				expectedAt: path.relative(outputRoot, p),
			});
		}
	}

	const expected = getExpectedArtifactPaths(entityRoot, layout);
	const missingForTemplateGen: string[] = [];
	for (const ep of expected) {
		if (!(await exists(ep.path))) {
			missingForTemplateGen.push(path.relative(entityRoot, ep.path));
		}
	}

	// If there's no status file and no expected artifacts found at all, treat as empty placeholder.
	if (!hasStatus && missingForTemplateGen.length === expected.length) {
		// Still report as needing attention so empty placeholders surface in the audit.
		return {
			folder,
			entity: folder,
			overallStatus: "no-status",
			layout,
			hasTemplatesFolder,
			problemSteps: [],
			missingStepOutputs: [],
			missingForTemplateGen,
		};
	}

	return {
		folder,
		entity: status?.entity ?? folder,
		formName: status?.formName,
		overallStatus: status?.overallStatus ?? "unknown",
		layout,
		hasTemplatesFolder,
		problemSteps,
		missingStepOutputs,
		missingForTemplateGen,
	};
}

function describeLayout(layout: EntityLayout): string {
	switch (layout.mode) {
		case "nested-search-detail":
			return `nested search/detail (${layout.searchFormName ?? "?"} + ${layout.detailFormName ?? "?"})`;
		case "nested-single-form":
			return `nested single-form (${layout.primaryFormName ?? "?"})`;
		case "flat":
			return "flat";
	}
}

function printReport(audits: EntityAudit[]): void {
	const needsAttention = audits.filter(
		(a) => a.problemSteps.length > 0 || a.missingStepOutputs.length > 0 || a.missingForTemplateGen.length > 0,
	);

	console.log("\n=== Output Audit Summary ===\n");
	console.log(`Entities scanned: ${audits.length}`);
	console.log(`Entities needing attention: ${needsAttention.length}\n`);

	if (needsAttention.length === 0) {
		console.log("All entities have complete analysis outputs for their detected layout.");
		return;
	}

	for (const a of needsAttention) {
		console.log(`- ${a.folder} (entity: ${a.entity}${a.formName ? `, form: ${a.formName}` : ""}, status: ${a.overallStatus}, layout: ${describeLayout(a.layout)})`);
		if (a.problemSteps.length) {
			console.log("  - problem steps:");
			for (const s of a.problemSteps) {
				console.log(`    - step ${s.stepNumber}: ${s.status} (${s.name})${s.outputFile ? ` -> ${s.outputFile}` : ""}`);
			}
		}
		if (a.missingStepOutputs.length) {
			console.log("  - missing step output files referenced by conversion-status.json:");
			for (const m of a.missingStepOutputs) {
				console.log(`    - step ${m.stepNumber}: ${m.stepName} (${m.status}) -> missing ${m.expectedAt}`);
			}
		}
		if (a.missingForTemplateGen.length) {
			console.log("  - missing files required for template generation:");
			for (const f of a.missingForTemplateGen) console.log(`    - ${f}`);
		}
		console.log("");
	}
}

async function main() {
	const projectRoot = path.resolve(import.meta.dir, "..");
	const outputRoot = path.join(projectRoot, "output");

	const folders = await findEntityFolders(outputRoot);
	const audits: EntityAudit[] = [];
	for (const folder of folders) {
		const audit = await auditEntity(outputRoot, folder);
		if (audit) audits.push(audit);
	}

	printReport(audits);

	const outPath = path.join(outputRoot, "_audit-output.json");
	await fs.writeFile(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), audits }, null, 2), "utf8");
	console.log(`Wrote: ${path.relative(projectRoot, outPath)}\n`);
}

await main();
