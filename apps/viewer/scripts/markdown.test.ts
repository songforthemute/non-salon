import { describe, expect, it } from "vitest";
import { renderMarkdown, renderMarkdownWithToc } from "./markdown.js";

describe("viewer markdown renderer", () => {
	it("renders bold text ending in punctuation followed immediately by Korean particles", () => {
		const input =
			"구조적 타이핑은 타입의 **이름**이 아니라 **내부 프로퍼티의 형태(구조)**가 호환되면 같은 타입으로 인정합니다.";
		const html = renderMarkdown(input);

		expect(html).toContain("<strong>이름</strong>이");
		expect(html).toContain("<strong>내부 프로퍼티의 형태(구조)</strong>가");
		expect(html).not.toContain("**");
	});

	it("renders bold text wrapping inline code followed by Korean particles", () => {
		const input =
			"1. **Task Queue(Macrotask)**에서 꺼내고, **`defer`**는 파싱 후 실행되며 **'strict' 모드**에서 동작합니다.";
		const html = renderMarkdown(input);

		expect(html).toContain("<strong>Task Queue(Macrotask)</strong>에서");
		expect(html).toContain("<strong><code>defer</code></strong>는");
		expect(html).toContain("<strong>&#39;strict&#39; 모드</strong>에서");
		expect(html).not.toContain("**");
	});

	it("preserves literal asterisks inside inline code and fenced code blocks", () => {
		const input = [
			"인라인 코드 `**not bold**` 와 `a ** b`는 그대로 유지됩니다.",
			"",
			"```ts",
			'const text = "**also not bold**";',
			"```",
		].join("\n");
		const html = renderMarkdown(input);

		expect(html).toContain("<code>**not bold**</code>");
		expect(html).toContain("const text = &quot;**also not bold**&quot;;");
		expect(html).not.toContain("<strong>");
	});

	it("does not treat spaced arithmetic ** as strong emphasis and extracts TOC headings", () => {
		const input = [
			"## 1. **핵심(Core)**의 이해",
			"",
			"계산식 2 ** 3 ** 4 는 굵게 처리되지 않습니다.",
		].join("\n");
		const { html, toc } = renderMarkdownWithToc(input);

		expect(toc).toEqual([{ id: "1-핵심core의-이해", level: 2, text: "1. 핵심(Core)의 이해" }]);
		expect(html).toContain('<h2 id="1-핵심core의-이해">1. <strong>핵심(Core)</strong>의 이해</h2>');
		expect(html).toContain("2 ** 3 ** 4");
	});

	it("assigns sequential suffixes when three or more headings share the same text", () => {
		const input = ["## 개요", "", "## 개요", "", "## 개요"].join("\n");
		const { toc } = renderMarkdownWithToc(input);

		expect(toc.map((heading) => heading.id)).toEqual(["개요", "개요-2", "개요-3"]);
	});
});
