#!/usr/bin/env bun

/**
 * Spec Regenerator Agent
 * 
 * Regenerates SpecKit specs from existing analysis data.
 * Use this when you've updated spec-generator.ts and want to regenerate
 * specs without re-running all the analysis steps.
 * 
 * Usage:
 *   bun run agents/spec-regenerator.ts --entity "Facility"
 *   bun run agents/spec-regenerator.ts --entity "Vendor"
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { generateSpec } from "../lib/spec-generator";

interface AnalysisData {
	entity: string;
	formStructureSearch?: any;
	formStructureDetail?: any;
	businessLogic?: any;
	dataAccess?: any;
	security?: any;
	validation?: any;
	relatedEntities?: any;
	tabs?: any;
	uiMapping?: any;
	workflow?: any;
}

interface MasterPlanInfo {
	fileName: string;
	filePath: string;
	content: string;
	headings: string[];
}

function extractHeadings(markdown: string): string[] {
	return markdown
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => /^#{1,6}\s+/.test(line))
		.map((line) => line.replace(/^#{1,6}\s+/, "").trim())
		.filter((line) => line.length > 0);
}

function countHeadingMatches(headings: string[], specContent: string): { matched: number; total: number } {
	if (headings.length === 0) {
		return { matched: 0, total: 0 };
	}

	const specLower = specContent.toLowerCase();
	const matched = headings.filter((heading) => specLower.includes(heading.toLowerCase())).length;
	return { matched, total: headings.length };
}

function loadMasterPlan(outputRoot: string, entity: string): MasterPlanInfo | null {
	const masterPlanPatterns = [
		new RegExp(`${entity}_CONVERSION_MASTER_PLAN\\.md$`, "i"),
		new RegExp(`${entity.toUpperCase()}_CONVERSION_MASTER_PLAN\\.md$`, "i"),
		new RegExp(`${entity}_Conversion_Master_Plan\\.md$`, "i"),
		new RegExp(`${entity}ConversionMasterPlan\\.md$`, "i"),
	];

	if (!existsSync(outputRoot)) {
		return null;
	}

	const files = readdirSync(outputRoot);
	for (const file of files) {
		const isMasterPlan = masterPlanPatterns.some((pattern) => pattern.test(file));
		if (isMasterPlan) {
			const filePath = join(outputRoot, file);
			const content = readFileSync(filePath, "utf-8");
			return { fileName: file, filePath, content, headings: extractHeadings(content) };
		}
	}

	return null;
}

function logMasterPlanCoverage(stage: string, masterPlan: MasterPlanInfo, specContent: string | null) {
	if (!specContent) {
		console.log(`ℹ️  ${stage}: spec.md not found for master plan comparison.`);
		return;
	}

	const { matched, total } = countHeadingMatches(masterPlan.headings, specContent);
	if (total === 0) {
		console.log(`⚠️  ${stage}: master plan has no headings to compare.`);
		return;
	}

	const percent = Math.round((matched / total) * 100);
	console.log(`🧭 ${stage}: master plan headings found in spec.md: ${matched}/${total} (${percent}%)`);
	if (matched === 0) {
		console.warn("⚠️  No master plan headings were found in spec.md.");
	}
}

function copyMetadataFiles(sourceRoot: string, destinationRoot: string, baseRoot: string = sourceRoot): number {
	let copiedCount = 0;
	const entries = readdirSync(sourceRoot);

	for (const entry of entries) {
		const sourcePath = join(sourceRoot, entry);
		const stats = statSync(sourcePath);

		if (stats.isDirectory()) {
			copiedCount += copyMetadataFiles(sourcePath, destinationRoot, baseRoot);
			continue;
		}

		if (!entry.endsWith(".md") && !entry.endsWith(".json")) {
			continue;
		}

		const relativePath = relative(baseRoot, sourcePath);
		const destinationPath = join(destinationRoot, relativePath);
		mkdirSync(dirname(destinationPath), { recursive: true });
		copyFileSync(sourcePath, destinationPath);
		copiedCount += 1;
	}

	return copiedCount;
}

async function main() {
	const args = process.argv.slice(2);
	const entityArg = args.find((arg) => arg.startsWith("--entity="));
	const entity = entityArg ? entityArg.split("=")[1] : args.find((arg) => !arg.startsWith("--"));

	if (!entity) {
		console.error("❌ Error: Entity name is required");
		console.error("\nUsage:");
		console.error('  bun run agents/spec-regenerator.ts --entity "Facility"');
		console.error('  bun run agents/spec-regenerator.ts --entity "Vendor"');
		process.exit(1);
	}

	console.log(`\n🔄 Regenerating SpecKit spec for: ${entity}\n`);

	// Load config
	const configPath = join(process.cwd(), "config.json");
	if (!existsSync(configPath)) {
		console.error("❌ Error: config.json not found");
		process.exit(1);
	}
	const config = JSON.parse(readFileSync(configPath, "utf-8"));
	const monorepoPath = config.targetProjects?.monorepo || config.targetProjects?.adminApi?.replace("/src/BargeOps.API", "");

	if (!monorepoPath) {
		console.error("❌ Error: monorepo path not found in config.json");
		process.exit(1);
	}

	// Determine output directory
	const outputRoot = join(process.cwd(), "output", entity);

	if (!existsSync(outputRoot)) {
		console.error(`❌ Error: Output directory not found: ${outputRoot}`);
		console.error(`   Run the orchestrator first to generate analysis data.`);
		process.exit(1);
	}

	// Build analysis data from existing JSON files
	const analysisData: AnalysisData = {
		entity,
	};

	// Determine form names
	const searchFormName = `frm${entity}Search`;
	const detailFormName = `frm${entity}Detail`;

	// Try to find analysis files (support multiple naming patterns)
	const possibleFiles = [
		// Pattern 1: entity-specific files in root
		{ key: "businessLogic", path: join(outputRoot, "business-logic.json") },
		{ key: "tabs", path: join(outputRoot, "tabs.json") },
		{ key: "relatedEntities", path: join(outputRoot, "related-entities.json") },
		{ key: "validation", path: join(outputRoot, "validation.json") },
		{ key: "security", path: join(outputRoot, "security.json") },
		{ key: "dataAccess", path: join(outputRoot, "data-access.json") },
		{ key: "formStructureSearch", path: join(outputRoot, "form-structure-search.json") },
		{ key: "formStructureDetail", path: join(outputRoot, "form-structure-detail.json") },
		{ key: "uiMapping", path: join(outputRoot, "ui-mapping.json") },
		{ key: "workflow", path: join(outputRoot, "workflow.json") },
		// Pattern 2: form-specific files in root
		{ key: "businessLogic", path: join(outputRoot, `business-logic.${searchFormName}.json`) },
		{ key: "tabs", path: join(outputRoot, `tabs.${detailFormName}.json`) },
		{ key: "validation", path: join(outputRoot, `validation.${searchFormName}.json`) },
		{ key: "security", path: join(outputRoot, `security.${searchFormName}.json`) },
		{ key: "dataAccess", path: join(outputRoot, `data-access.${searchFormName}.json`) },
		{ key: "formStructureSearch", path: join(outputRoot, `form-structure-search.${searchFormName}.json`) },
		{ key: "formStructureDetail", path: join(outputRoot, `form-structure-detail.${detailFormName}.json`) },
		{ key: "uiMapping", path: join(outputRoot, `ui-mapping.${searchFormName}.json`) },
		{ key: "workflow", path: join(outputRoot, `workflow.${searchFormName}.json`) },
		{ key: "relatedEntities", path: join(outputRoot, `related-entities.${searchFormName}.json`) },
		// Pattern 3: files in subdirectories (Facility pattern)
		{ key: "businessLogic", path: join(outputRoot, searchFormName, `business-logic.${searchFormName}.json`) },
		{ key: "tabs", path: join(outputRoot, detailFormName, `tabs.${detailFormName}.json`) },
		{ key: "validation", path: join(outputRoot, searchFormName, `validation.${searchFormName}.json`) },
		{ key: "security", path: join(outputRoot, searchFormName, `security.${searchFormName}.json`) },
		{ key: "dataAccess", path: join(outputRoot, searchFormName, `data-access.${searchFormName}.json`) },
		{ key: "formStructureSearch", path: join(outputRoot, searchFormName, `form-structure-search.${searchFormName}.json`) },
		{ key: "formStructureDetail", path: join(outputRoot, detailFormName, `form-structure-detail.${detailFormName}.json`) },
		{ key: "uiMapping", path: join(outputRoot, searchFormName, `ui-mapping.${searchFormName}.json`) },
		{ key: "workflow", path: join(outputRoot, searchFormName, `workflow.${searchFormName}.json`) },
		{ key: "relatedEntities", path: join(outputRoot, searchFormName, `related-entities.${searchFormName}.json`) },
	];

	for (const file of possibleFiles) {
		if (existsSync(file.path)) {
			try {
				const content = JSON.parse(readFileSync(file.path, "utf-8"));
				// Only load if we don't already have this data (first match wins)
				if (!(analysisData as any)[file.key]) {
					(analysisData as any)[file.key] = content;
					console.log(`✓ Loaded: ${file.path}`);
				}
			} catch (error: any) {
				console.warn(`⚠ Warning: Could not parse ${file.path}: ${error.message}`);
			}
		}
	}

	// Check if we have minimum required data
	if (!analysisData.businessLogic && !analysisData.formStructureSearch) {
		console.error(`\n❌ Error: No analysis data found in ${outputRoot}`);
		console.error(`   Expected files like: business-logic.json, form-structure-search.json`);
		console.error(`   Run the orchestrator first to generate analysis data.`);
		process.exit(1);
	}

	// Load all markdown files from output directory (recursive)
	const additionalMarkdownFiles: Array<{ fileName: string; content: string }> = [];
	const masterPlanPatterns = [
		new RegExp(`${entity}_CONVERSION_MASTER_PLAN\\.md$`, "i"),
		new RegExp(`${entity.toUpperCase()}_CONVERSION_MASTER_PLAN\\.md$`, "i"),
		new RegExp(`${entity}_Conversion_Master_Plan\\.md$`, "i"),
		new RegExp(`${entity}ConversionMasterPlan\\.md$`, "i"),
	];

	if (existsSync(outputRoot)) {
		const stack = [outputRoot];
		while (stack.length > 0) {
			const currentDir = stack.pop();
			if (!currentDir) {
				continue;
			}

			const entries = readdirSync(currentDir);
			for (const entry of entries) {
				const entryPath = join(currentDir, entry);
				const stats = statSync(entryPath);

				if (stats.isDirectory()) {
					stack.push(entryPath);
					continue;
				}

				if (!entry.endsWith(".md")) {
					continue;
				}

				const isMasterPlan = masterPlanPatterns.some((pattern) => pattern.test(entry));
				if (isMasterPlan) {
					continue;
				}

				try {
					const content = readFileSync(entryPath, "utf-8");
					const relativeName = relative(outputRoot, entryPath).replace(/\\/g, "/");
					additionalMarkdownFiles.push({ fileName: relativeName, content });
					console.log(`✓ Loaded markdown: ${relativeName}`);
				} catch (error: any) {
					console.warn(`⚠ Warning: Could not read markdown file ${entry}: ${error.message}`);
				}
			}
		}
	}

	// Load master plan (for before/after checks)
	const masterPlan = loadMasterPlan(outputRoot, entity);
	if (masterPlan) {
		console.log(`🧭 Master plan loaded: ${masterPlan.fileName}`);
	} else {
		console.warn("⚠️  Master plan not found in output folder.");
	}

	// Capture current spec before regeneration for comparison
	const specPath = join(monorepoPath, ".speckit", "entities", entity, "spec.md");
	const specBefore = existsSync(specPath) ? readFileSync(specPath, "utf-8") : null;
	if (masterPlan) {
		logMasterPlanCoverage("Before regeneration", masterPlan, specBefore);
	}

	// Generate spec
	try {
		await generateSpec(analysisData, {
			outputPath: `${monorepoPath}/.speckit/entities/${entity}`,
			monorepoPath,
			additionalMarkdownFiles,
		});

		const specAfter = existsSync(specPath) ? readFileSync(specPath, "utf-8") : null;
		if (masterPlan) {
			logMasterPlanCoverage("After regeneration", masterPlan, specAfter);
		}

		const metadataTarget = join(monorepoPath, ".speckit", "entities", entity, "metadata");
		mkdirSync(metadataTarget, { recursive: true });
		const copiedCount = copyMetadataFiles(outputRoot, metadataTarget);

		console.log(`\n✅ SpecKit spec regenerated successfully!`);
		console.log(`   Location: ${monorepoPath}/.speckit/entities/${entity}/`);
		console.log(`   Metadata copied: ${copiedCount} file(s) to ${metadataTarget}`);
		console.log(`\nNext steps:`);
		console.log(`   1. Review spec: ${monorepoPath}/.speckit/entities/${entity}/spec.md`);
		console.log(`   2. Review tasks: ${monorepoPath}/.speckit/entities/${entity}/tasks/`);
		console.log(`   3. Review checklist: ${monorepoPath}/.speckit/entities/${entity}/quality-checklist.md\n`);
	} catch (error: any) {
		console.error(`\n❌ SpecKit spec generation failed: ${error.message}`);
		console.error(error.stack);
		process.exit(1);
	}
}

main().catch((error) => {
	console.error("❌ Fatal error:", error);
	process.exit(1);
});
