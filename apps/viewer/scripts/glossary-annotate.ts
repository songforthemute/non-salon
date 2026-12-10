import type { GlossaryEntry } from "../src/types.js";

const SKIP_TAGS = new Set([
	"pre",
	"a",
	"button",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"script",
	"style",
	"svg",
	"kbd",
	"samp",
]);

const ASCII_WORD_CHAR = /[A-Za-z0-9_]/;
const HANGUL_CHAR = /[가-힣]/;

function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeAttr(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

type MatchCandidate = {
	entryId: string;
	patternText: string;
	startsAscii: boolean;
	endsAscii: boolean;
	startsHangul: boolean;
};

export type GlossaryAnnotator = (html: string) => string;

export function createGlossaryAnnotator(entries: GlossaryEntry[]): GlossaryAnnotator {
	const candidates: MatchCandidate[] = [];
	const seenPatterns = new Set<string>();

	for (const entry of entries) {
		const rawLabels = [entry.term, ...entry.aliases];
		for (const rawLabel of rawLabels) {
			const label = rawLabel.trim();
			if (label.length < 2) continue;
			const key = label.toLowerCase();
			if (seenPatterns.has(key)) continue;
			seenPatterns.add(key);
			candidates.push({
				entryId: entry.id,
				patternText: label,
				startsAscii: ASCII_WORD_CHAR.test(label[0]),
				endsAscii: ASCII_WORD_CHAR.test(label[label.length - 1]),
				startsHangul: HANGUL_CHAR.test(label[0]),
			});
		}
	}

	if (candidates.length === 0) {
		return (html: string) => html;
	}

	// Longest patterns first so compound phrases ("Stale Closure") match before shorter ones ("Closure").
	candidates.sort((a, b) => b.patternText.length - a.patternText.length);

	const candidateByLower = new Map(candidates.map((c) => [c.patternText.toLowerCase(), c]));
	const patternSource = candidates.map((c) => escapeRegex(c.patternText)).join("|");
	const combinedRegex = new RegExp(`(&[A-Za-z0-9#]+;)|(${patternSource})`, "gi");

	return (html: string): string => {
		if (!html) return html;

		const annotatedEntryIds = new Set<string>();
		const parts = html.split(/(<[^>]+>)/g);
		const skipStack: string[] = [];

		for (let i = 0; i < parts.length; i++) {
			const part = parts[i];
			if (!part) continue;

			if (part.startsWith("<")) {
				const tagMatch = /^<\s*(\/)?\s*([a-zA-Z0-9]+)/.exec(part);
				if (tagMatch) {
					const isClosing = Boolean(tagMatch[1]);
					const tagName = tagMatch[2].toLowerCase();
					const isSelfClosing = part.endsWith("/>");
					if (SKIP_TAGS.has(tagName) && !isSelfClosing) {
						if (isClosing) {
							const lastIndex = skipStack.lastIndexOf(tagName);
							if (lastIndex !== -1) skipStack.splice(lastIndex, 1);
						} else {
							skipStack.push(tagName);
						}
					}
				}
				continue;
			}

			if (skipStack.length > 0) continue;

			combinedRegex.lastIndex = 0;
			parts[i] = part.replace(
				combinedRegex,
				(fullMatch, entity: string | undefined, term: string | undefined, offset: number) => {
					if (entity || !term) return fullMatch;

					const candidate = candidateByLower.get(term.toLowerCase());
					if (!candidate || annotatedEntryIds.has(candidate.entryId)) {
						return fullMatch;
					}

					const prevChar = offset > 0 ? part[offset - 1] : "";
					const nextChar = offset + term.length < part.length ? part[offset + term.length] : "";

					if (candidate.startsAscii && prevChar && ASCII_WORD_CHAR.test(prevChar)) {
						return fullMatch;
					}
					if (candidate.endsAscii && nextChar && ASCII_WORD_CHAR.test(nextChar)) {
						return fullMatch;
					}
					if (candidate.startsHangul && prevChar && HANGUL_CHAR.test(prevChar)) {
						return fullMatch;
					}

					annotatedEntryIds.add(candidate.entryId);
					return `<button type="button" class="glossary-ref" data-glossary-id="${escapeAttr(candidate.entryId)}" aria-expanded="false">${term}</button>`;
				},
			);
		}

		return parts.join("");
	};
}
