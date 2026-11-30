import { describe, expect, it } from "vitest";
import type { StudyDocument } from "@/types";
import { searchDocuments } from "./search";

const docs: StudyDocument[] = [
	{
		id: "event-loop",
		title: "JavaScript Event Loop",
		keyword: "Event Loop",
		category: "javascript",
		parent: null,
		related: [],
		tags: ["Microtask", "Async"],
		type: "doc",
		summary: "Task queue and microtask queue ordering.",
		sourcePath: "javascript/event-loop.md",
		bodyHtml: "<p>Call stack and promise callbacks</p>",
		bodyText: "Call stack and promise callbacks",
		toc: [],
		questions: [
			{
				id: "q-1",
				question: "Promise.then과 setTimeout 실행 순서는?",
				answerHtml: "<p>Microtask first</p>",
				answerText: "Microtask first",
				followUps: ["requestAnimationFrame 타이밍은?"],
			},
		],
	},
	{
		id: "react-fiber",
		title: "React Fiber",
		keyword: "React Fiber",
		category: "react",
		parent: null,
		related: [],
		tags: ["Reconciliation"],
		type: "doc",
		summary: "Render and commit phases.",
		sourcePath: "react/react-fiber.md",
		bodyHtml: "<p>Concurrent rendering</p>",
		bodyText: "Concurrent rendering",
		toc: [],
		questions: [],
	},
];

describe("searchDocuments", () => {
	it("matches keywords, tags, questions, and body content in priority order", () => {
		expect(searchDocuments(docs, "event")[0]).toMatchObject({
			docId: "event-loop",
			matchKind: "keyword",
		});
		expect(searchDocuments(docs, "reconciliation")[0]).toMatchObject({
			docId: "react-fiber",
			matchKind: "tag",
		});
		expect(searchDocuments(docs, "setTimeout")[0]).toMatchObject({
			docId: "event-loop",
			matchKind: "question",
		});
		expect(searchDocuments(docs, "concurrent")[0]).toMatchObject({
			docId: "react-fiber",
			matchKind: "content",
		});
		expect(searchDocuments(docs, "   ")).toEqual([]);
	});
});
