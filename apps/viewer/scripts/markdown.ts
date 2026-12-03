import { Marked, type TokenizerAndRendererExtension, type Tokens } from "marked";
import type { TocHeading } from "../src/types.js";

export function slugify(value: string): string {
	return value
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s-]/gu, "")
		.replace(/\s+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");
}

const BLOCK_TAG_RE = /<\/?(?:p|div|li|ul|ol|h[1-6]|blockquote|pre|tr|th|td|br|hr)\b[^>]*>/gi;

export function stripHtml(html: string): string {
	return html
		.replace(BLOCK_TAG_RE, " ")
		.replace(/<[^>]+>/g, "")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * CommonMark treats a closing `**` preceded by punctuation (e.g. `)`, `]`, `` ` ``)
 * and immediately followed by a non-whitespace word character (such as Korean
 * particles like `가`, `에서`, `는`) as non-right-flanking, leaving raw `**...**`
 * in rendered HTML. This inline extension handles `**...**` safely while skipping
 * escaped characters and inline backtick code spans.
 */
const cjkStrongExtension: TokenizerAndRendererExtension = {
	name: "cjkStrong",
	level: "inline",
	start(src) {
		const idx = src.indexOf("**");
		return idx === -1 ? undefined : idx;
	},
	tokenizer(src) {
		if (!src.startsWith("**") || src.startsWith("***")) return undefined;
		if (src.length < 5 || /\s/.test(src[2])) return undefined;

		let i = 2;
		while (i < src.length - 1) {
			const ch = src[i];
			if (ch === "\n" && src[i + 1] === "\n") {
				return undefined;
			}
			if (ch === "\\") {
				i += 2;
				continue;
			}
			if (ch === "`") {
				let ticks = 1;
				while (i + ticks < src.length && src[i + ticks] === "`") {
					ticks++;
				}
				const closeIdx = src.indexOf("`".repeat(ticks), i + ticks);
				if (closeIdx === -1) {
					i += ticks;
				} else {
					i = closeIdx + ticks;
				}
				continue;
			}
			if (ch === "*" && src[i + 1] === "*") {
				const prev = src[i - 1];
				const next = src[i + 2];
				if (!/\s/.test(prev) && next !== "*") {
					const inner = src.slice(2, i);
					if (inner.length > 0) {
						return {
							type: "cjkStrong",
							raw: src.slice(0, i + 2),
							text: inner,
							tokens: this.lexer.inlineTokens(inner),
						};
					}
				}
			}
			i++;
		}

		return undefined;
	},
	renderer(token) {
		const inlineTokens = (token as Tokens.Generic & { tokens?: Tokens.Generic[] }).tokens ?? [];
		return `<strong>${this.parser.parseInline(inlineTokens)}</strong>`;
	},
};

function createViewerMarked(): Marked {
	const instance = new Marked({ gfm: true, breaks: false });
	instance.use({ extensions: [cjkStrongExtension] });
	return instance;
}

const inlineMarked = createViewerMarked();

export function renderMarkdown(markdown: string): string {
	return inlineMarked.parse(markdown) as string;
}

export function renderMarkdownWithToc(markdown: string): { html: string; toc: TocHeading[] } {
	const toc: TocHeading[] = [];
	const usedIds = new Set<string>();
	const instance = createViewerMarked();
	const renderer = new instance.Renderer();
	const defaultHeading = renderer.heading.bind(renderer);

	renderer.heading = function (token) {
		if (token.depth === 2 || token.depth === 3) {
			const plain = stripHtml(this.parser.parseInline(token.tokens));
			const baseId = slugify(plain) || `section-${toc.length + 1}`;
			let id = baseId;
			let suffix = 2;
			while (usedIds.has(id)) {
				id = `${baseId}-${suffix++}`;
			}
			usedIds.add(id);
			toc.push({ id, level: token.depth, text: plain });
			return `<h${token.depth} id="${id}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`;
		}
		return defaultHeading(token);
	};

	const html = instance.parse(markdown, { renderer }) as string;
	return { html, toc };
}
