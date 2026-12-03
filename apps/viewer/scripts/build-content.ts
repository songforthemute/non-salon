import "dotenv/config";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { computeMindmapLayout, normalizeCategories, ROOT_NODE_ID } from "../src/lib/layout.js";
import type {
	AccentColor,
	CategoryMeta,
	DocumentKind,
	FollowUpItem,
	GlossaryEntry,
	InterviewQuestion,
	StudyBundle,
	StudyDocument,
} from "../src/types.js";
import { createGlossaryAnnotator } from "./glossary-annotate.js";
import { renderMarkdown, renderMarkdownWithToc, slugify, stripHtml } from "./markdown.js";

const FIXTURES_DIR = path.join(process.cwd(), "fixtures/studies");
const OUTPUT_PATH = path.join(process.cwd(), "src/generated/content.json");
const VALID_COLORS = new Set<AccentColor>(["sky", "amber", "violet", "emerald", "rose", "slate"]);
const VALID_TYPES = new Set<DocumentKind>(["doc", "qa", "resume"]);

type RawMapYaml = {
	title?: string;
	subtitle?: string;
	categories?: Record<string, { label?: string; color?: string; order?: number }>;
};

type RawFollowUp =
	| string
	| {
			q?: string;
			hint?: string;
			a?: string;
			doc?: string;
	  };

type RawQuestion = {
	q?: string;
	a?: string;
	followUps?: RawFollowUp[];
};

type RawGlossaryItem = {
	id?: string;
	term?: string;
	fullName?: string;
	aliases?: unknown;
	category?: string;
	definition?: string;
	relatedDocs?: unknown;
};

async function readGlossaryConfig(sourceDir: string): Promise<GlossaryEntry[]> {
	const glossaryPath = path.join(sourceDir, "glossary.yaml");
	let raw: string;
	try {
		raw = await fs.readFile(glossaryPath, "utf-8");
	} catch (err) {
		if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
			return [];
		}
		throw err;
	}

	let data: unknown;
	try {
		data = matter(`---\n${raw}\n---\n`).data;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		throw new Error(`Invalid glossary.yaml: ${message}`);
	}

	const rawList: RawGlossaryItem[] = Array.isArray(data)
		? (data as RawGlossaryItem[])
		: Array.isArray((data as { terms?: unknown })?.terms)
			? (data as { terms: RawGlossaryItem[] }).terms
			: [];

	const seenIds = new Set<string>();
	const entries: GlossaryEntry[] = [];

	for (const item of rawList) {
		const term = typeof item?.term === "string" ? item.term.trim() : "";
		const definitionMd = typeof item?.definition === "string" ? item.definition.trim() : "";
		if (!term || !definitionMd) continue;

		const baseId =
			typeof item.id === "string" && item.id.trim()
				? item.id.trim()
				: slugify(term) || `term-${entries.length + 1}`;
		let id = baseId;
		let suffix = 2;
		while (seenIds.has(id)) {
			id = `${baseId}-${suffix++}`;
		}
		seenIds.add(id);

		const fullName =
			typeof item.fullName === "string" && item.fullName.trim() ? item.fullName.trim() : undefined;
		const aliases = Array.isArray(item.aliases)
			? item.aliases
					.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
					.map((v) => v.trim())
			: [];
		const category =
			typeof item.category === "string" && item.category.trim() ? item.category.trim() : "general";
		const relatedDocs = Array.isArray(item.relatedDocs)
			? item.relatedDocs
					.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
					.map((v) => v.trim())
			: [];

		const definitionHtml = renderMarkdown(definitionMd);
		entries.push({
			id,
			term,
			...(fullName ? { fullName } : {}),
			aliases,
			category,
			definitionHtml,
			definitionText: stripHtml(definitionHtml),
			relatedDocs,
		});
	}

	return entries.sort((a, b) => a.term.localeCompare(b.term, "ko", { sensitivity: "base" }));
}

async function collectMarkdownFiles(dir: string, rootDir = dir): Promise<string[]> {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	const files: string[] = [];

	for (const entry of entries) {
		if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await collectMarkdownFiles(fullPath, rootDir)));
		} else if (
			entry.isFile() &&
			entry.name.endsWith(".md") &&
			entry.name.toLowerCase() !== "readme.md"
		) {
			files.push(path.relative(rootDir, fullPath));
		}
	}

	return files.sort();
}

async function readMapConfig(sourceDir: string): Promise<{
	rootTitle: string;
	rootSubtitle: string;
	categories: CategoryMeta[];
}> {
	const mapPath = path.join(sourceDir, "map.yaml");
	let raw: string;
	try {
		raw = await fs.readFile(mapPath, "utf-8");
	} catch (err) {
		if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
			return {
				rootTitle: "non.salon / studies",
				rootSubtitle: "Frontend Interview & CS Map",
				categories: [],
			};
		}
		throw err;
	}

	let parsed: RawMapYaml;
	try {
		parsed = (matter(`---\n${raw}\n---\n`).data ?? {}) as RawMapYaml;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		throw new Error(`Invalid map.yaml: ${message}`);
	}

	const rawCategories =
		parsed.categories && typeof parsed.categories === "object" ? parsed.categories : {};
	const categories: CategoryMeta[] = Object.entries(rawCategories).map(([id, rawMeta], index) => {
		const meta = rawMeta && typeof rawMeta === "object" ? rawMeta : {};
		return {
			id,
			label: typeof meta.label === "string" && meta.label.trim() ? meta.label.trim() : id,
			color: VALID_COLORS.has(meta.color as AccentColor) ? (meta.color as AccentColor) : "slate",
			order: typeof meta.order === "number" ? meta.order : index + 1,
		};
	});
	return {
		rootTitle:
			typeof parsed.title === "string" && parsed.title.trim()
				? parsed.title.trim()
				: "non.salon / studies",
		rootSubtitle:
			typeof parsed.subtitle === "string" && parsed.subtitle.trim()
				? parsed.subtitle.trim()
				: "Frontend Interview & CS Map",
		categories,
	};
}

async function fetchGitHubRepoToTempDir(
	repo: string,
	branch: string,
	token: string,
): Promise<string> {
	const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "non-salon-studies-"));
	try {
		const tarballPath = path.join(tempDir, "repo.tar.gz");
		const extractDir = path.join(tempDir, "extracted");
		await fs.mkdir(extractDir, { recursive: true });

		const url = `https://api.github.com/repos/${repo}/tarball/${encodeURIComponent(branch)}`;
		const response = await fetch(url, {
			headers: {
				Authorization: `Bearer ${token}`,
				Accept: "application/vnd.github+json",
				"User-Agent": "non-salon-viewer",
			},
		});
		if (!response.ok) {
			throw new Error(`Failed to fetch ${repo}@${branch}: HTTP ${response.status}`);
		}

		const bytes = Buffer.from(await response.arrayBuffer());
		await fs.writeFile(tarballPath, bytes);
		execFileSync("tar", ["-xzf", tarballPath, "-C", extractDir, "--strip-components=1"]);
		return extractDir;
	} catch (err) {
		await fs.rm(tempDir, { recursive: true, force: true });
		throw err;
	}
}

async function resolveSourceDirectory(forceFixtures: boolean): Promise<{
	dir: string;
	source: StudyBundle["source"];
	cleanup?: () => Promise<void>;
}> {
	if (forceFixtures) {
		return { dir: FIXTURES_DIR, source: "fixtures" };
	}

	const localDir = process.env.STUDIES_LOCAL_DIR?.trim();
	if (localDir) {
		const resolved = path.resolve(process.cwd(), localDir);
		return { dir: resolved, source: "local" };
	}

	const repo = process.env.STUDIES_REPO?.trim();
	const token = (process.env.STUDIES_GITHUB_TOKEN || process.env.GH_TOKEN)?.trim();
	const branch = process.env.STUDIES_BRANCH?.trim() || "main";
	if (repo && token) {
		const dir = await fetchGitHubRepoToTempDir(repo, branch, token);
		return {
			dir,
			source: "github",
			cleanup: () => fs.rm(path.dirname(dir), { recursive: true, force: true }),
		};
	}

	return { dir: FIXTURES_DIR, source: "fixtures" };
}

export async function compileStudiesDirectory(
	sourceDir: string,
	source: StudyBundle["source"],
): Promise<StudyBundle> {
	const [{ rootTitle, rootSubtitle, categories }, glossary, files] = await Promise.all([
		readMapConfig(sourceDir),
		readGlossaryConfig(sourceDir),
		collectMarkdownFiles(sourceDir),
	]);
	const annotateGlossary = createGlossaryAnnotator(glossary);
	const documents: StudyDocument[] = [];
	const seenDocIds = new Map<string, string>();

	for (const relPath of files) {
		const raw = await fs.readFile(path.join(sourceDir, relPath), "utf-8");
		let parsed: matter.GrayMatterFile<string>;
		try {
			parsed = matter(raw);
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Invalid frontmatter in ${relPath}: ${message}`);
		}
		const fm = parsed.data as Record<string, unknown>;

		const segments = relPath.split(path.sep);
		const normalizedRelPath = segments.join("/");
		const defaultCategory = segments.length > 1 ? segments[0] : "general";
		const fileBase = path.basename(relPath, ".md");

		const id = typeof fm.id === "string" && fm.id.trim() ? fm.id.trim() : slugify(fileBase);
		if (!id) {
			throw new Error(
				`Unable to derive a document id for "${normalizedRelPath}". Set a non-empty "id" in frontmatter.`,
			);
		}
		if (id === ROOT_NODE_ID || id.startsWith("cat:")) {
			throw new Error(
				`Reserved document id "${id}" in "${normalizedRelPath}". Avoid "${ROOT_NODE_ID}" and "cat:*" prefixes.`,
			);
		}
		const existingPath = seenDocIds.get(id);
		if (existingPath) {
			throw new Error(
				`Duplicate document id "${id}" in "${existingPath}" and "${normalizedRelPath}". Set a unique "id" in frontmatter or rename one of the files.`,
			);
		}
		seenDocIds.set(id, normalizedRelPath);
		const title = typeof fm.title === "string" && fm.title.trim() ? fm.title.trim() : fileBase;
		const keyword = typeof fm.keyword === "string" && fm.keyword.trim() ? fm.keyword.trim() : title;
		const category =
			typeof fm.category === "string" && fm.category.trim() ? fm.category.trim() : defaultCategory;
		const parent = typeof fm.parent === "string" && fm.parent.trim() ? fm.parent.trim() : null;
		const related = Array.isArray(fm.related)
			? fm.related
					.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
					.map((v) => v.trim())
			: [];
		const tags = Array.isArray(fm.tags)
			? fm.tags
					.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
					.map((v) => v.trim())
			: [];
		const type = VALID_TYPES.has(fm.type as DocumentKind) ? (fm.type as DocumentKind) : "doc";
		const summary = typeof fm.summary === "string" ? fm.summary.trim() : "";

		const { html: rawBodyHtml, toc } = renderMarkdownWithToc(parsed.content);
		const bodyText = stripHtml(rawBodyHtml);
		const bodyHtml = annotateGlossary(rawBodyHtml);
		const rawQuestions = Array.isArray(fm.questions) ? (fm.questions as RawQuestion[]) : [];
		const questions: InterviewQuestion[] = rawQuestions
			.filter((item) => typeof item?.q === "string" && item.q.trim().length > 0)
			.map((item, index) => {
				const answerMd = typeof item.a === "string" ? item.a.trim() : "";
				const rawAnswerHtml = answerMd ? renderMarkdown(answerMd) : "";
				const answerText = stripHtml(rawAnswerHtml);
				const answerHtml = annotateGlossary(rawAnswerHtml);
				const followUps: FollowUpItem[] = Array.isArray(item.followUps)
					? item.followUps.flatMap((rawFollowUp, fIndex): FollowUpItem[] => {
							if (typeof rawFollowUp === "string") {
								const trimmed = rawFollowUp.trim();
								return trimmed
									? [{ id: `${id}-q-${index + 1}-f-${fIndex + 1}`, question: trimmed }]
									: [];
							}
							if (rawFollowUp && typeof rawFollowUp === "object") {
								const question = typeof rawFollowUp.q === "string" ? rawFollowUp.q.trim() : "";
								if (!question) return [];
								const hintMd = typeof rawFollowUp.hint === "string" ? rawFollowUp.hint.trim() : "";
								const rawHintHtml = hintMd ? renderMarkdown(hintMd) : "";
								const hint = rawHintHtml ? stripHtml(rawHintHtml) : undefined;
								const hintHtml = rawHintHtml ? annotateGlossary(rawHintHtml) : undefined;
								const followAnswerMd =
									typeof rawFollowUp.a === "string" ? rawFollowUp.a.trim() : "";
								const rawFollowAnswerHtml = followAnswerMd ? renderMarkdown(followAnswerMd) : "";
								const followAnswerText = rawFollowAnswerHtml
									? stripHtml(rawFollowAnswerHtml)
									: undefined;
								const followAnswerHtml = rawFollowAnswerHtml
									? annotateGlossary(rawFollowAnswerHtml)
									: undefined;
								const relatedDocId =
									typeof rawFollowUp.doc === "string" && rawFollowUp.doc.trim()
										? rawFollowUp.doc.trim()
										: undefined;
								return [
									{
										id: `${id}-q-${index + 1}-f-${fIndex + 1}`,
										question,
										...(hint ? { hint } : {}),
										...(hintHtml ? { hintHtml } : {}),
										...(followAnswerHtml ? { answerHtml: followAnswerHtml } : {}),
										...(followAnswerText ? { answerText: followAnswerText } : {}),
										...(relatedDocId ? { relatedDocId } : {}),
									},
								];
							}
							return [];
						})
					: [];

				return {
					id: `${id}-q-${index + 1}`,
					question: (item.q as string).trim(),
					answerHtml,
					answerText,
					followUps,
				};
			});

		documents.push({
			id,
			title,
			keyword,
			category,
			parent,
			related,
			tags,
			type,
			summary,
			sourcePath: relPath.split(path.sep).join("/"),
			bodyHtml,
			bodyText,
			toc,
			questions,
		});
	}

	const normalizedCategories = normalizeCategories(categories, documents, glossary);
	const { nodes, edges } = computeMindmapLayout({
		rootTitle,
		rootSubtitle,
		categories: normalizedCategories,
		documents,
	});

	return {
		generatedAt: new Date().toISOString(),
		source,
		rootTitle,
		rootSubtitle,
		categories: normalizedCategories,
		documents,
		glossary,
		nodes,
		edges,
	};
}

async function main() {
	const forceFixtures = process.argv.includes("--fixtures");
	const resolved = await resolveSourceDirectory(forceFixtures);

	try {
		const bundle = await compileStudiesDirectory(resolved.dir, resolved.source);
		await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
		await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(bundle, null, 2)}\n`);
		console.log(
			`✅ Built study map (${bundle.source}): ${bundle.documents.length} docs, ${bundle.glossary.length} glossary terms, ${bundle.nodes.length} nodes, ${bundle.edges.length} edges`,
		);
	} finally {
		await resolved.cleanup?.();
	}
}

const isDirectRun =
	process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
	main().catch((err) => {
		console.error("Failed to build viewer content:", err);
		process.exit(1);
	});
}
