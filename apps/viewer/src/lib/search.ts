import type { GlossaryEntry, StudyDocument } from "@/types";

export type SearchMatch = {
	docId: string;
	glossaryId?: string;
	keyword: string;
	title: string;
	category: string;
	summary: string;
	matchKind: "keyword" | "tag" | "question" | "content" | "glossary";
	matchSnippet?: string;
	score: number;
};

export function searchDocuments(
	documents: StudyDocument[],
	rawQuery: string,
	glossary: GlossaryEntry[] = [],
): SearchMatch[] {
	const query = rawQuery.trim().toLowerCase();
	if (!query) return [];

	const matches: SearchMatch[] = [];

	for (const doc of documents) {
		const keywordLower = doc.keyword.toLowerCase();
		const titleLower = doc.title.toLowerCase();
		const summaryLower = doc.summary.toLowerCase();

		if (keywordLower.includes(query) || titleLower.includes(query)) {
			matches.push({
				docId: doc.id,
				keyword: doc.keyword,
				title: doc.title,
				category: doc.category,
				summary: doc.summary,
				matchKind: "keyword",
				score: keywordLower.startsWith(query) ? 100 : 80,
			});
			continue;
		}

		const matchedTag = doc.tags.find((tag) => tag.toLowerCase().includes(query));
		if (matchedTag) {
			matches.push({
				docId: doc.id,
				keyword: doc.keyword,
				title: doc.title,
				category: doc.category,
				summary: doc.summary,
				matchKind: "tag",
				matchSnippet: `#${matchedTag}`,
				score: 65,
			});
			continue;
		}

		const matchedQuestion = doc.questions.find(
			(q) =>
				q.question.toLowerCase().includes(query) ||
				q.answerText.toLowerCase().includes(query) ||
				q.followUps.some(
					(f) =>
						f.question.toLowerCase().includes(query) ||
						(f.hint?.toLowerCase().includes(query) ?? false) ||
						(f.answerText?.toLowerCase().includes(query) ?? false),
				),
		);
		if (matchedQuestion) {
			matches.push({
				docId: doc.id,
				keyword: doc.keyword,
				title: doc.title,
				category: doc.category,
				summary: doc.summary,
				matchKind: "question",
				matchSnippet: matchedQuestion.question,
				score: 55,
			});
			continue;
		}

		if (summaryLower.includes(query) || doc.bodyText.toLowerCase().includes(query)) {
			matches.push({
				docId: doc.id,
				keyword: doc.keyword,
				title: doc.title,
				category: doc.category,
				summary: doc.summary,
				matchKind: "content",
				score: 40,
			});
		}
	}

	for (const entry of glossary) {
		const termLower = entry.term.toLowerCase();
		const fullLower = entry.fullName?.toLowerCase() ?? "";
		const aliasMatch = entry.aliases.some((alias) => alias.toLowerCase().includes(query));
		const defMatch = entry.definitionText.toLowerCase().includes(query);

		if (termLower.includes(query) || fullLower.includes(query) || aliasMatch || defMatch) {
			const exactOrPrefix = termLower === query || termLower.startsWith(query);
			const score = exactOrPrefix
				? 95
				: termLower.includes(query) || fullLower.includes(query) || aliasMatch
					? 75
					: 45;
			matches.push({
				docId: `glossary:${entry.id}`,
				glossaryId: entry.id,
				keyword: entry.fullName ? `${entry.term} · ${entry.fullName}` : entry.term,
				title: entry.term,
				category: entry.category,
				summary: entry.definitionText,
				matchKind: "glossary",
				matchSnippet: entry.definitionText,
				score,
			});
		}
	}

	return matches.sort((a, b) => b.score - a.score || a.keyword.localeCompare(b.keyword));
}
