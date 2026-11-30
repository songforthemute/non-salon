import "dotenv/config";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { marked } from "marked";
import { computeMindmapLayout } from "../src/lib/layout.js";
import type {
	AccentColor,
	CategoryMeta,
	DocumentKind,
	InterviewQuestion,
	StudyBundle,
	StudyDocument,
	TocHeading,
} from "../src/types.js";

const FIXTURES_DIR = path.join(process.cwd(), "fixtures/studies");
const OUTPUT_PATH = path.join(process.cwd(), "src/generated/content.json");
const VALID_COLORS = new Set<AccentColor>(["sky", "amber", "violet", "emerald", "rose", "slate"]);
const VALID_TYPES = new Set<DocumentKind>(["doc", "qa", "resume"]);

type RawMapYaml = {
	title?: string;
	subtitle?: string;
	categories?: Record<string, { label?: string; color?: string; order?: number }>;
};

type RawQuestion = {
	q?: string;
	a?: string;
	followUps?: string[];
};

function slugify(value: string): string {
	return value
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s-]/gu, "")
		.replace(/\s+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");
}

function stripHtml(html: string): string {
	return html
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function renderMarkdownWithToc(markdown: string): { html: string; toc: TocHeading[] } {
	const toc: TocHeading[] = [];
	const usedIds = new Set<string>();
	const renderer = new marked.Renderer();
	const defaultHeading = renderer.heading.bind(renderer);

	renderer.heading = function (token) {
		if (token.depth === 2 || token.depth === 3) {
			const plain = stripHtml(this.parser.parseInline(token.tokens));
			let id = slugify(plain) || `section-${toc.length + 1}`;
			let suffix = 2;
			while (usedIds.has(id)) {
				id = `${id}-${suffix++}`;
			}
			usedIds.add(id);
			toc.push({ id, level: token.depth, text: plain });
			return `<h${token.depth} id="${id}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`;
		}
		return defaultHeading(token);
	};

	const html = marked.parse(markdown, { renderer, gfm: true, breaks: false }) as string;
	return { html, toc };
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
	try {
		const raw = await fs.readFile(mapPath, "utf-8");
		const parsed = matter(`---\n${raw}\n---\n`).data as RawMapYaml;
		const categories: CategoryMeta[] = Object.entries(parsed.categories ?? {}).map(
			([id, meta], index) => ({
				id,
				label: meta.label || id,
				color: VALID_COLORS.has(meta.color as AccentColor) ? (meta.color as AccentColor) : "slate",
				order: typeof meta.order === "number" ? meta.order : index + 1,
			}),
		);
		return {
			rootTitle: parsed.title || "non.salon / studies",
			rootSubtitle: parsed.subtitle || "Frontend Interview & CS Map",
			categories,
		};
	} catch {
		return {
			rootTitle: "non.salon / studies",
			rootSubtitle: "Frontend Interview & CS Map",
			categories: [],
		};
	}
}

async function fetchGitHubRepoToTempDir(
	repo: string,
	branch: string,
	token: string,
): Promise<string> {
	const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "non-salon-studies-"));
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
	const { rootTitle, rootSubtitle, categories } = await readMapConfig(sourceDir);
	const files = await collectMarkdownFiles(sourceDir);
	const documents: StudyDocument[] = [];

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
		const defaultCategory = segments.length > 1 ? segments[0] : "general";
		const fileBase = path.basename(relPath, ".md");

		const id = typeof fm.id === "string" && fm.id.trim() ? fm.id.trim() : slugify(fileBase);
		const title = typeof fm.title === "string" && fm.title.trim() ? fm.title.trim() : fileBase;
		const keyword = typeof fm.keyword === "string" && fm.keyword.trim() ? fm.keyword.trim() : title;
		const category =
			typeof fm.category === "string" && fm.category.trim() ? fm.category.trim() : defaultCategory;
		const parent = typeof fm.parent === "string" && fm.parent.trim() ? fm.parent.trim() : null;
		const related = Array.isArray(fm.related)
			? fm.related.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
			: [];
		const tags = Array.isArray(fm.tags)
			? fm.tags.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
			: [];
		const type = VALID_TYPES.has(fm.type as DocumentKind) ? (fm.type as DocumentKind) : "doc";
		const summary = typeof fm.summary === "string" ? fm.summary.trim() : "";

		const { html: bodyHtml, toc } = renderMarkdownWithToc(parsed.content);
		const rawQuestions = Array.isArray(fm.questions) ? (fm.questions as RawQuestion[]) : [];
		const questions: InterviewQuestion[] = rawQuestions
			.filter((item) => typeof item?.q === "string" && item.q.trim().length > 0)
			.map((item, index) => {
				const answerMd = typeof item.a === "string" ? item.a.trim() : "";
				const answerHtml = answerMd ? (marked.parse(answerMd, { gfm: true }) as string) : "";
				return {
					id: `${id}-q-${index + 1}`,
					question: (item.q as string).trim(),
					answerHtml,
					answerText: stripHtml(answerHtml),
					followUps: Array.isArray(item.followUps)
						? item.followUps.filter(
								(f): f is string => typeof f === "string" && f.trim().length > 0,
							)
						: [],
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
			bodyText: stripHtml(bodyHtml),
			toc,
			questions,
		});
	}

	const { nodes, edges } = computeMindmapLayout({
		rootTitle,
		rootSubtitle,
		categories,
		documents,
	});

	return {
		generatedAt: new Date().toISOString(),
		source,
		rootTitle,
		rootSubtitle,
		categories,
		documents,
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
			`✅ Built study map (${bundle.source}): ${bundle.documents.length} docs, ${bundle.nodes.length} nodes, ${bundle.edges.length} edges`,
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
