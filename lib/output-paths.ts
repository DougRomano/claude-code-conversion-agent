/**
 * Shared resolution of analysis-artifact paths under output/<Entity>/.
 *
 * The orchestrator writes artifacts in a nested, form-name-suffixed layout:
 *   output/<Entity>/<formName>/<artifact>.<formName>.json
 *
 * Some legacy/manual entities also use a flat layout:
 *   output/<Entity>/<artifact>.json
 *
 * This module is the single source of truth used by:
 *   - agents/orchestrator.ts (status writing + spec generation)
 *   - agents/spec-regenerator.ts
 *   - scripts/audit-output.ts
 *   - the conversion-template-generator agents
 *
 * It supports both layouts so older entities don't have to be migrated to be auditable.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

export type ArtifactKey =
	| "formStructure"
	| "formStructureSearch"
	| "formStructureDetail"
	| "businessLogic"
	| "dataAccess"
	| "security"
	| "uiMapping"
	| "workflow"
	| "tabs"
	| "validation"
	| "relatedEntities";

export type LayoutMode = "nested-search-detail" | "nested-single-form" | "flat";

export interface ConversionStatusStep {
	stepNumber: number;
	name: string;
	script?: string;
	description?: string;
	status: "pending" | "running" | "completed" | "failed" | "skipped";
	outputFile?: string;
	outputDir?: string;
}

export interface ConversionStatus {
	entity: string;
	formName?: string;
	overallStatus?: "running" | "completed" | "failed";
	totalSteps?: number;
	completedSteps?: number;
	failedSteps?: number;
	skippedSteps?: number;
	steps?: ConversionStatusStep[];
	childForms?: string[];
}

const ARTIFACT_BASES: Record<Exclude<ArtifactKey, "formStructure" | "formStructureSearch" | "formStructureDetail">, string> = {
	businessLogic: "business-logic",
	dataAccess: "data-access",
	security: "security",
	uiMapping: "ui-mapping",
	workflow: "workflow",
	tabs: "tabs",
	validation: "validation",
	relatedEntities: "related-entities",
};

/** Map an artifact key to its base filename (without form-name suffix or extension). */
export function artifactBaseName(key: ArtifactKey): string {
	switch (key) {
		case "formStructure":
			return "form-structure";
		case "formStructureSearch":
			return "form-structure-search";
		case "formStructureDetail":
			return "form-structure-detail";
		default:
			return ARTIFACT_BASES[key];
	}
}

/** Compose an artifact filename for the nested layout: `<base>.<formName>.json`. */
export function nestedArtifactFileName(key: ArtifactKey, formName: string): string {
	return `${artifactBaseName(key)}.${formName}.json`;
}

/** Compose the flat artifact filename: `<base>.json`. */
export function flatArtifactFileName(key: ArtifactKey): string {
	return `${artifactBaseName(key)}.json`;
}

/**
 * Read conversion-status.json if present.
 */
export function readConversionStatus(entityRoot: string): ConversionStatus | null {
	const statusPath = path.join(entityRoot, "conversion-status.json");
	if (!existsSync(statusPath)) return null;
	try {
		return JSON.parse(readFileSync(statusPath, "utf-8")) as ConversionStatus;
	} catch {
		return null;
	}
}

/**
 * List form subdirectories (`frm*`) under `<outputRoot>/<entity>`.
 */
export function listFormDirectories(entityRoot: string): string[] {
	if (!existsSync(entityRoot)) return [];
	return readdirSync(entityRoot)
		.filter((name) => /^frm/i.test(name) && safeIsDirectory(path.join(entityRoot, name)));
}

function safeIsDirectory(p: string): boolean {
	try {
		return statSync(p).isDirectory();
	} catch {
		return false;
	}
}

/**
 * Detect which layout is in use for an entity's output folder.
 *
 * Heuristics (in order):
 *   1. If status declares formName + outputDir on each step, use those.
 *   2. If status says single-form, use nested-single-form.
 *   3. If `frm*` subdirectories exist with artifact files inside, use nested-*.
 *   4. If artifact files exist directly under entity root, use flat.
 */
export interface EntityLayout {
	mode: LayoutMode;
	searchFormName?: string;
	detailFormName?: string;
	primaryFormName?: string; // for single-form
}

export function detectEntityLayout(entityRoot: string, entity: string): EntityLayout {
	const status = readConversionStatus(entityRoot);
	const formDirs = listFormDirectories(entityRoot);

	// Strong signal of flat layout: artifact files at entity root and NO frm* form dirs.
	// This catches entities produced by the alternate "master-plan-only" pipeline (e.g. Fleet)
	// where a status file may declare a formName even though no nested layout exists.
	const hasFlatArtifacts =
		existsSync(path.join(entityRoot, "business-logic.json")) ||
		existsSync(path.join(entityRoot, "form-structure-detail.json")) ||
		existsSync(path.join(entityRoot, "form-structure.json"));
	if (formDirs.length === 0 && hasFlatArtifacts) {
		return { mode: "flat" };
	}

	if (status?.formName && status?.steps?.length && status.steps[0]?.outputDir !== undefined) {
		const isSingleForm = status.steps.every((s) => !s.outputDir || s.outputDir === status.formName);
		if (isSingleForm) {
			return { mode: "nested-single-form", primaryFormName: status.formName };
		}
	}

	if (status?.steps?.length) {
		const dirs = new Set<string>();
		for (const step of status.steps) {
			if (step.outputDir) dirs.add(step.outputDir);
		}
		if (dirs.size > 0) {
			const search = [...dirs].find((d) => /Search$/i.test(d));
			const detail = [...dirs].find((d) => /Detail$/i.test(d));
			if (search && detail) {
				return { mode: "nested-search-detail", searchFormName: search, detailFormName: detail };
			}
			if (dirs.size === 1) {
				return { mode: "nested-single-form", primaryFormName: [...dirs][0] };
			}
			// Mixed: fall back to inference below.
		}
	}

	// Inference from disk
	if (formDirs.length > 0) {
		const search = formDirs.find((d) => /Search$/i.test(d));
		const detail = formDirs.find((d) => /Detail$/i.test(d));
		if (search && detail) {
			return { mode: "nested-search-detail", searchFormName: search, detailFormName: detail };
		}
		if (formDirs.length === 1) {
			return { mode: "nested-single-form", primaryFormName: formDirs[0] };
		}
		// Multiple form dirs but no obvious Search/Detail pair — best guess
		return {
			mode: "nested-search-detail",
			searchFormName: search ?? formDirs[0],
			detailFormName: detail ?? formDirs[1],
		};
	}

	// Flat layout (e.g. Fleet)
	if (existsSync(path.join(entityRoot, "business-logic.json")) || existsSync(path.join(entityRoot, "form-structure-detail.json"))) {
		return { mode: "flat" };
	}

	// Default to a guessed search/detail layout based on entity name so callers can resume cleanly.
	return {
		mode: "nested-search-detail",
		searchFormName: `frm${entity}Search`,
		detailFormName: `frm${entity}Detail`,
	};
}

export interface ExpectedArtifactPath {
	key: ArtifactKey;
	/** Absolute (or whatever was passed in) path where this artifact is expected to live. */
	path: string;
	/** Form name segment used to compose this path, when applicable. */
	formName?: string;
}

/**
 * Compute the full set of expected artifact paths required for template generation,
 * given an entity layout. Paths are joined onto `entityRoot`.
 */
export function getExpectedArtifactPaths(entityRoot: string, layout: EntityLayout): ExpectedArtifactPath[] {
	const out: ExpectedArtifactPath[] = [];

	if (layout.mode === "flat") {
		const flatKeys: ArtifactKey[] = [
			"formStructureSearch",
			"formStructureDetail",
			"businessLogic",
			"dataAccess",
			"security",
			"uiMapping",
			"workflow",
			"tabs",
			"validation",
			"relatedEntities",
		];
		for (const key of flatKeys) {
			out.push({ key, path: path.join(entityRoot, flatArtifactFileName(key)) });
		}
		return out;
	}

	if (layout.mode === "nested-single-form") {
		const formName = layout.primaryFormName!;
		const dir = path.join(entityRoot, formName);
		const keys: ArtifactKey[] = [
			"formStructure",
			"businessLogic",
			"dataAccess",
			"security",
			"uiMapping",
			"workflow",
			"tabs",
			"validation",
			"relatedEntities",
		];
		for (const key of keys) {
			out.push({ key, path: path.join(dir, nestedArtifactFileName(key, formName)), formName });
		}
		return out;
	}

	// nested-search-detail
	const searchFormName = layout.searchFormName!;
	const detailFormName = layout.detailFormName!;
	const searchDir = path.join(entityRoot, searchFormName);
	const detailDir = path.join(entityRoot, detailFormName);

	out.push({
		key: "formStructureSearch",
		path: path.join(searchDir, nestedArtifactFileName("formStructureSearch", searchFormName)),
		formName: searchFormName,
	});
	out.push({
		key: "formStructureDetail",
		path: path.join(detailDir, nestedArtifactFileName("formStructureDetail", detailFormName)),
		formName: detailFormName,
	});

	// All non-form-structure analysis artifacts live under the search form folder
	// (orchestrator binds `primaryFormName` to the Search form when no --form-name is given).
	const searchScopedKeys: ArtifactKey[] = [
		"businessLogic",
		"dataAccess",
		"security",
		"uiMapping",
		"workflow",
		"validation",
		"relatedEntities",
	];
	for (const key of searchScopedKeys) {
		out.push({
			key,
			path: path.join(searchDir, nestedArtifactFileName(key, searchFormName)),
			formName: searchFormName,
		});
	}

	// Tabs artifact lives under the Detail form folder
	out.push({
		key: "tabs",
		path: path.join(detailDir, nestedArtifactFileName("tabs", detailFormName)),
		formName: detailFormName,
	});

	return out;
}

/**
 * Compute the absolute path for a status step's expected output file.
 * Returns null if the step doesn't declare an output file.
 */
export function resolveStatusArtifactPath(entityRoot: string, step: ConversionStatusStep): string | null {
	if (!step.outputFile) return null;
	const dir = step.outputDir ? path.join(entityRoot, step.outputDir) : entityRoot;
	return path.join(dir, step.outputFile);
}

/**
 * Best-effort search for an artifact across all known layout patterns.
 * Used by the spec regenerator to be tolerant of mixed historical layouts.
 *
 * Returns the first existing path found (or `null` if none exists). Order:
 *   1. Nested layout (search/detail/primary), with form-name suffix.
 *   2. Flat-but-suffixed at entity root: `<base>.<formName>.json`.
 *   3. Flat unsuffixed at entity root: `<base>.json`.
 */
export function findArtifactPath(entityRoot: string, layout: EntityLayout, key: ArtifactKey): string | null {
	const candidates: string[] = [];

	const tryNested = (formName: string | undefined) => {
		if (!formName) return;
		candidates.push(path.join(entityRoot, formName, nestedArtifactFileName(key, formName)));
		candidates.push(path.join(entityRoot, nestedArtifactFileName(key, formName)));
	};

	if (layout.mode === "nested-search-detail") {
		// Tabs and form-structure-detail are detail-scoped; everything else is search-scoped.
		if (key === "tabs" || key === "formStructureDetail") {
			tryNested(layout.detailFormName);
			tryNested(layout.searchFormName);
		} else {
			tryNested(layout.searchFormName);
			tryNested(layout.detailFormName);
		}
	} else if (layout.mode === "nested-single-form") {
		tryNested(layout.primaryFormName);
	}

	candidates.push(path.join(entityRoot, flatArtifactFileName(key)));

	for (const candidate of candidates) {
		if (existsSync(candidate)) return candidate;
	}
	return null;
}
