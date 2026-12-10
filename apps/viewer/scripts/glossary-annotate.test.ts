import { describe, expect, it } from "vitest";
import type { GlossaryEntry } from "../src/types.js";
import { createGlossaryAnnotator } from "./glossary-annotate.js";

const SAMPLE_GLOSSARY: GlossaryEntry[] = [
	{
		id: "sop",
		term: "SOP",
		fullName: "Same-Origin Policy",
		aliases: ["동일 출처 정책"],
		category: "network",
		definitionHtml: "<p>동일 출처 정책</p>",
		definitionText: "동일 출처 정책",
		relatedDocs: ["http-cache-cors"],
	},
	{
		id: "closure",
		term: "Closure",
		aliases: ["클로저"],
		category: "javascript",
		definitionHtml: "<p>클로저 설명</p>",
		definitionText: "클로저 설명",
		relatedDocs: ["closures-scope"],
	},
	{
		id: "stale-closure",
		term: "Stale Closure",
		aliases: [],
		category: "react",
		definitionHtml: "<p>오래된 클로저 설명</p>",
		definitionText: "오래된 클로저 설명",
		relatedDocs: ["react-hooks"],
	},
];

describe("createGlossaryAnnotator", () => {
	it("annotates ASCII acronyms followed by Korean particles while ignoring partial ASCII words", () => {
		const annotate = createGlossaryAnnotator(SAMPLE_GLOSSARY);
		const html =
			"<p>SOPA나 ESOP은 아니고, 브라우저는 SOP에 따라 차단합니다. SOP 재등장은 생략.</p>";
		const result = annotate(html);

		expect(result).toContain("SOPA나 ESOP은 아니고");
		expect(result).toContain(
			'<button type="button" class="glossary-ref" data-glossary-id="sop" aria-expanded="false">SOP</button>에 따라',
		);
		// Second occurrence in same block is NOT annotated again.
		expect(result).toContain("차단합니다. SOP 재등장은 생략.");
	});

	it("matches longer compound phrases before shorter sub-terms", () => {
		const annotate = createGlossaryAnnotator(SAMPLE_GLOSSARY);
		const html = "<p>Stale Closure 문제는 일반 클로저 특성과 연결됩니다.</p>";
		const result = annotate(html);

		expect(result).toContain(
			'data-glossary-id="stale-closure" aria-expanded="false">Stale Closure</button>',
		);
		expect(result).toContain('data-glossary-id="closure" aria-expanded="false">클로저</button>');
	});

	it("annotates inline code terms while skipping fenced code blocks, headings, links, and existing buttons", () => {
		const annotate = createGlossaryAnnotator(SAMPLE_GLOSSARY);
		const html = [
			"<h2>SOP 개요</h2>",
			'<p><a href="/sop">SOP 링크</a>는 건드리지 않고, 인라인 <code>SOP</code>와 본문 클로저는 표시.</p>',
			"<pre><code>const mode = 'SOP'; const c = 'Closure';</code></pre>",
		].join("");
		const result = annotate(html);

		expect(result).toContain("<h2>SOP 개요</h2>");
		expect(result).toContain('<a href="/sop">SOP 링크</a>');
		expect(result).toContain("const mode = 'SOP'; const c = 'Closure';");
		expect(result).toContain(
			'인라인 <code><button type="button" class="glossary-ref" data-glossary-id="sop" aria-expanded="false">SOP</button></code>와 본문 <button type="button" class="glossary-ref" data-glossary-id="closure" aria-expanded="false">클로저</button>는 표시.',
		);
	});

	it("does not match Hangul terms inside the middle of another Hangul word while allowing trailing particles", () => {
		const annotate = createGlossaryAnnotator([
			...SAMPLE_GLOSSARY,
			{
				id: "jitter",
				term: "Jitter",
				aliases: ["지터"],
				category: "network",
				definitionHtml: "<p>지터 설명</p>",
				definitionText: "지터 설명",
				relatedDocs: ["auth-http-fundamentals"],
			},
		]);
		const html = "<p>컴포지터 레이어에서 백오프에 지터를 섞어 재시도를 분산합니다.</p>";
		const result = annotate(html);

		expect(result).toContain("컴포지터 레이어에서");
		expect(result).toContain(
			'백오프에 <button type="button" class="glossary-ref" data-glossary-id="jitter" aria-expanded="false">지터</button>를 섞어',
		);
	});
});
