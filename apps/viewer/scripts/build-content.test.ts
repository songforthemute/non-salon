import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { compileStudiesDirectory } from "./build-content.js";

describe("compileStudiesDirectory", () => {
	it("compiles fixture studies into documents, radial mindmap nodes, and edges", async () => {
		const fixturesDir = path.resolve(process.cwd(), "fixtures/studies");
		const bundle = await compileStudiesDirectory(fixturesDir, "fixtures");

		expect(bundle.source).toBe("fixtures");
		expect(bundle.categories).toHaveLength(5);
		expect(bundle.documents).toHaveLength(9);

		// 1 root + 5 categories + 9 keyword documents
		expect(bundle.nodes).toHaveLength(15);
		expect(bundle.nodes.some((n) => n.kind === "root")).toBe(true);
		expect(bundle.nodes.filter((n) => n.kind === "category")).toHaveLength(5);
		expect(bundle.nodes.filter((n) => n.kind === "keyword")).toHaveLength(9);

		expect(bundle.edges.some((e) => e.kind === "tree")).toBe(true);
		expect(bundle.edges.some((e) => e.kind === "related")).toBe(true);

		const fiberDoc = bundle.documents.find((d) => d.id === "react-fiber");
		expect(fiberDoc).toBeDefined();
		expect(fiberDoc?.toc.length).toBeGreaterThan(0);
		expect(fiberDoc?.questions.length).toBeGreaterThan(0);
		expect(fiberDoc?.questions[0].answerHtml).toContain("<ul>");
		expect(fiberDoc?.questions[0].answerHtml).toContain("<strong>");
		expect(fiberDoc?.questions[0].followUps[0]).toMatchObject({
			question: expect.stringContaining("key"),
			hint: expect.any(String),
			hintHtml: expect.stringContaining("<p>"),
			answerHtml: expect.stringContaining("<strong>"),
		});

		const hooksDoc = bundle.documents.find((d) => d.id === "react-hooks");
		expect(hooksDoc?.parent).toBe("react-fiber");
		expect(
			bundle.edges.some(
				(e) => e.kind === "tree" && e.source === "react-fiber" && e.target === "react-hooks",
			),
		).toBe(true);

		const resumeDoc = bundle.documents.find((d) => d.type === "resume");
		expect(resumeDoc?.id).toBe("resume-profile");

		expect(bundle.glossary.length).toBeGreaterThanOrEqual(15);
		expect(bundle.glossary.some((entry) => entry.id === "crp" && entry.term === "CRP")).toBe(true);
		expect(bundle.documents.some((doc) => doc.bodyHtml.includes('class="glossary-ref"'))).toBe(
			true,
		);

		// Ensure no CJK/punctuation bold syntax leaked as raw `**` in rendered HTML.
		for (const doc of bundle.documents) {
			expect(doc.bodyHtml).not.toContain("**");
			for (const q of doc.questions) {
				expect(q.answerHtml).not.toContain("**");
				for (const f of q.followUps) {
					expect(f.answerHtml ?? "").not.toContain("**");
				}
			}
		}
		for (const entry of bundle.glossary) {
			expect(entry.definitionHtml).not.toContain("**");
		}
	});

	it("includes inferred categories in bundle.categories when map.yaml is absent", async () => {
		const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "viewer-no-map-"));
		try {
			await fs.mkdir(path.join(tempDir, "algorithms"), { recursive: true });
			await fs.writeFile(
				path.join(tempDir, "algorithms/binary-search.md"),
				"---\ntitle: Binary Search\n---\n\nO(log N) search.\n",
			);
			await fs.writeFile(
				path.join(tempDir, "glossary.yaml"),
				"terms:\n  - term: BFS\n    category: graphs\n    definition: Breadth-first search.\n",
			);

			const bundle = await compileStudiesDirectory(tempDir, "local");
			const categoryIds = bundle.categories.map((cat) => cat.id);

			expect(categoryIds).toContain("algorithms");
			expect(categoryIds).toContain("graphs");
			expect(bundle.nodes.some((n) => n.kind === "category" && n.categoryId === "algorithms")).toBe(
				true,
			);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	it("rejects duplicate document ids with conflicting source paths", async () => {
		const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "viewer-dup-id-"));
		try {
			await fs.mkdir(path.join(tempDir, "react"), { recursive: true });
			await fs.mkdir(path.join(tempDir, "browser"), { recursive: true });
			await fs.writeFile(
				path.join(tempDir, "react/overview.md"),
				"---\ntitle: React Overview\n---\n\nReact notes.\n",
			);
			await fs.writeFile(
				path.join(tempDir, "browser/overview.md"),
				"---\ntitle: Browser Overview\n---\n\nBrowser notes.\n",
			);

			await expect(compileStudiesDirectory(tempDir, "local")).rejects.toThrow(
				/Duplicate document id "overview" in "browser\/overview\.md" and "react\/overview\.md"/,
			);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	it("rejects malformed map.yaml and reserved document ids", async () => {
		const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "viewer-invalid-map-"));
		try {
			await fs.writeFile(path.join(tempDir, "map.yaml"), "categories:\n  react: [unclosed\n");
			await expect(compileStudiesDirectory(tempDir, "local")).rejects.toThrow(/Invalid map\.yaml/);

			await fs.rm(path.join(tempDir, "map.yaml"));
			await fs.writeFile(
				path.join(tempDir, "bad.md"),
				'---\nid: "cat:react"\ntitle: Bad\n---\n\nBody.\n',
			);
			await expect(compileStudiesDirectory(tempDir, "local")).rejects.toThrow(
				/Reserved document id "cat:react"/,
			);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});
});
