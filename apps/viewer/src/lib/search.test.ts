import { describe, expect, it } from "vitest";
import type { GlossaryEntry, StudyDocument } from "@/types";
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
				followUps: [
					{
						id: "q-1-f-1",
						question: "requestAnimationFrame 타이밍은?",
						hint: "페인트 직전 프레임 주기",
						answerText: "브라우저 페인트 직전에 호출됩니다.",
					},
				],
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

	it("also searches glossary terms by term, fullName, alias, and definition", () => {
		const glossary: GlossaryEntry[] = [
			{
				id: "tdz",
				term: "TDZ",
				fullName: "Temporal Dead Zone",
				aliases: ["일시적 사각지대"],
				category: "javascript",
				definitionHtml: "<p>초기화 이전 접근 불가 구간</p>",
				definitionText: "초기화 이전 접근 불가 구간",
				relatedDocs: ["closures-scope"],
			},
		];

		expect(searchDocuments(docs, "tdz", glossary)[0]).toMatchObject({
			glossaryId: "tdz",
			matchKind: "glossary",
		});
		expect(searchDocuments(docs, "사각지대", glossary)[0]).toMatchObject({
			glossaryId: "tdz",
			matchKind: "glossary",
		});
	});
});
