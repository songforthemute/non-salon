import { describe, expect, it } from "vitest";
import type { CategoryMeta, StudyDocument } from "@/types";
import { computeMindmapLayout, getConnectedNodeIds, ROOT_NODE_ID } from "./layout";

function makeDoc(overrides: Partial<StudyDocument>): StudyDocument {
	return {
		id: "doc-1",
		title: "Doc 1",
		keyword: "Doc 1",
		category: "frontend",
		parent: null,
		related: [],
		tags: [],
		type: "doc",
		summary: "",
		sourcePath: "frontend/doc-1.md",
		bodyHtml: "<p>hello</p>",
		bodyText: "hello",
		toc: [],
		questions: [],
		...overrides,
	};
}

describe("computeMindmapLayout", () => {
	it("lays out root, categories, nested parent trees, and deduplicated cross-links", () => {
		const categories: CategoryMeta[] = [
			{ id: "frontend", label: "Frontend", color: "sky", order: 1 },
			{ id: "network", label: "Network", color: "emerald", order: 2 },
		];
		const documents: StudyDocument[] = [
			makeDoc({ id: "fiber", keyword: "React Fiber", category: "frontend", related: ["http"] }),
			makeDoc({ id: "hooks", keyword: "Hooks", category: "frontend", parent: "fiber" }),
			makeDoc({ id: "http", keyword: "HTTP", category: "network", related: ["fiber", "missing"] }),
		];

		const { nodes, edges } = computeMindmapLayout({
			rootTitle: "Studies",
			rootSubtitle: "Map",
			categories,
			documents,
		});

		expect(nodes.find((n) => n.id === ROOT_NODE_ID)).toMatchObject({ x: 0, y: 0, depth: 0 });
		expect(nodes.find((n) => n.id === "fiber")?.depth).toBe(2);
		expect(nodes.find((n) => n.id === "hooks")?.depth).toBe(3);

		const treeEdges = edges.filter((e) => e.kind === "tree");
		expect(treeEdges.some((e) => e.source === "fiber" && e.target === "hooks")).toBe(true);

		const relatedEdges = edges.filter((e) => e.kind === "related");
		expect(relatedEdges).toHaveLength(1);
		expect(getConnectedNodeIds("fiber", edges)).toEqual(
			new Set(["fiber", "cat:frontend", "hooks", "http"]),
		);
	});

	it("handles cyclic parent references without infinite recursion", () => {
		const documents: StudyDocument[] = [
			makeDoc({ id: "a", category: "cs", parent: "b" }),
			makeDoc({ id: "b", category: "cs", parent: "a" }),
		];

		const { nodes } = computeMindmapLayout({
			rootTitle: "Studies",
			rootSubtitle: "",
			categories: [],
			documents,
		});

		expect(nodes.some((n) => n.id === "a")).toBe(true);
		expect(nodes.some((n) => n.id === "b")).toBe(true);
	});

	it("keeps child radii beyond expanded parent radii when a category has many siblings", () => {
		const documents: StudyDocument[] = [];
		for (let i = 0; i < 40; i++) {
			documents.push(makeDoc({ id: `parent-${i}`, category: "cs" }));
			documents.push(makeDoc({ id: `child-${i}`, category: "cs", parent: `parent-${i}` }));
		}

		const { nodes } = computeMindmapLayout({
			rootTitle: "Studies",
			rootSubtitle: "",
			categories: [{ id: "cs", label: "CS", color: "sky", order: 1 }],
			documents,
		});

		const byId = new Map(nodes.map((node) => [node.id, node]));
		for (let i = 0; i < 40; i++) {
			const parent = byId.get(`parent-${i}`);
			const child = byId.get(`child-${i}`);
			expect(parent).toBeDefined();
			expect(child).toBeDefined();
			if (!parent || !child) continue;
			const parentRadius = Math.hypot(parent.x, parent.y);
			const childRadius = Math.hypot(child.x, child.y);
			expect(childRadius - parentRadius).toBeGreaterThanOrEqual(270);
		}
	});
});
