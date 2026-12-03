import { describe, expect, it } from "vitest";
import type { GlossaryEntry, StudyDocument } from "@/types";
import {
	createRouteValidationContext,
	normalizeRoute,
	parseRouteFromSearch,
	serializeRouteToSearch,
	shouldFocusOnRouteChange,
} from "./navigation";

function makeDoc(overrides: Partial<StudyDocument>): StudyDocument {
	return {
		id: "react-fiber",
		title: "React Fiber",
		keyword: "React Fiber",
		category: "react",
		parent: null,
		related: [],
		tags: [],
		type: "doc",
		summary: "",
		sourcePath: "react/react-fiber.md",
		bodyHtml: "<p>Fiber</p>",
		bodyText: "Fiber",
		toc: [],
		questions: [],
		...overrides,
	};
}

const docs: StudyDocument[] = [
	makeDoc({
		id: "react-fiber",
		questions: [
			{
				id: "q1",
				question: "What is Fiber?",
				answerHtml: "<p>Architecture</p>",
				answerText: "Architecture",
				followUps: [],
			},
		],
	}),
	makeDoc({ id: "resume-profile", type: "resume", questions: [] }),
];

const glossary: GlossaryEntry[] = [
	{
		id: "sop",
		term: "SOP",
		aliases: [],
		category: "network",
		definitionHtml: "<p>Same-Origin Policy</p>",
		definitionText: "Same-Origin Policy",
		relatedDocs: ["react-fiber"],
	},
];

const ctx = createRouteValidationContext(docs, glossary);

describe("navigation route validation and serialization", () => {
	it("strips invalid node and term ids so map never dims or navigates to missing items", () => {
		expect(parseRouteFromSearch("?node=deleted-doc&tab=qa", ctx)).toEqual({
			view: "map",
			nodeId: null,
			tab: "doc",
			termId: null,
		});
		expect(parseRouteFromSearch("?view=glossary&term=missing", ctx)).toEqual({
			view: "glossary",
			nodeId: null,
			tab: "doc",
			termId: null,
		});
	});

	it("downgrades tab=qa to doc when the document has no interview questions", () => {
		const route = parseRouteFromSearch("?node=resume-profile&tab=qa", ctx);
		expect(route).toEqual({
			view: "map",
			nodeId: "resume-profile",
			tab: "doc",
			termId: null,
		});
		expect(serializeRouteToSearch(route, ctx)).toBe("?node=resume-profile");
	});

	it("keeps tab=qa for documents with questions and strips cross-view params", () => {
		expect(parseRouteFromSearch("?node=react-fiber&tab=qa&term=sop", ctx)).toEqual({
			view: "map",
			nodeId: "react-fiber",
			tab: "qa",
			termId: null,
		});
		expect(parseRouteFromSearch("?view=index&node=react-fiber&tab=qa", ctx)).toEqual({
			view: "index",
			nodeId: null,
			tab: "doc",
			termId: null,
		});
		expect(
			serializeRouteToSearch(
				normalizeRoute({ view: "map", nodeId: "react-fiber", tab: "qa" }, ctx),
				ctx,
			),
		).toBe("?node=react-fiber&tab=qa");
	});

	it("only triggers camera focus when entering or changing the selected map document", () => {
		const docTab = normalizeRoute({ view: "map", nodeId: "react-fiber", tab: "doc" }, ctx);
		const qaTab = normalizeRoute({ view: "map", nodeId: "react-fiber", tab: "qa" }, ctx);
		const otherDoc = normalizeRoute({ view: "map", nodeId: "resume-profile", tab: "doc" }, ctx);
		const indexView = normalizeRoute({ view: "index" }, ctx);

		expect(shouldFocusOnRouteChange(docTab, qaTab)).toBe(false);
		expect(shouldFocusOnRouteChange(qaTab, docTab)).toBe(false);
		expect(shouldFocusOnRouteChange(docTab, otherDoc)).toBe(true);
		expect(shouldFocusOnRouteChange(indexView, docTab)).toBe(true);
	});
});
