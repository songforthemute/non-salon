import { useEffect, useMemo, useState } from "react";
import { countByCategory, deterministicShuffle, toggleSetItem } from "@/lib/collections";
import type { CategoryMeta, GlossaryEntry, StudyDocument } from "@/types";

interface GlossaryViewProps {
	entries: GlossaryEntry[];
	categories: CategoryMeta[];
	documents: StudyDocument[];
	highlightedTermRequest: { termId: string; nonce: number } | null;
	onOpenDocument: (docId: string, tab?: "doc" | "qa") => void;
}

const HANGUL_INITIALS = [
	"ㄱ",
	"ㄲ",
	"ㄴ",
	"ㄷ",
	"ㄸ",
	"ㄹ",
	"ㅁ",
	"ㅂ",
	"ㅃ",
	"ㅅ",
	"ㅆ",
	"ㅇ",
	"ㅈ",
	"ㅉ",
	"ㅊ",
	"ㅋ",
	"ㅌ",
	"ㅍ",
	"ㅎ",
];

function getIndexBucket(term: string): string {
	const first = term.trim()[0];
	if (!first) return "#";
	const code = first.charCodeAt(0);
	if (code >= 0xac00 && code <= 0xd7a3) {
		const idx = Math.floor((code - 0xac00) / 588);
		const initial = HANGUL_INITIALS[idx] ?? "#";
		// Collapse double consonants into their base consonant for cleaner navigation.
		const baseMap: Record<string, string> = {
			ㄲ: "ㄱ",
			ㄸ: "ㄷ",
			ㅃ: "ㅂ",
			ㅆ: "ㅅ",
			ㅉ: "ㅈ",
		};
		return baseMap[initial] ?? initial;
	}
	if (/[A-Za-z]/.test(first)) {
		return first.toUpperCase();
	}
	return "#";
}

export function GlossaryView({
	entries,
	categories,
	documents,
	highlightedTermRequest,
	onOpenDocument,
}: GlossaryViewProps) {
	const [selectedCategory, setSelectedCategory] = useState<string>("all");
	const [filterQuery, setFilterQuery] = useState("");
	const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
	const [shuffleSeed, setShuffleSeed] = useState(0);
	const highlightedTermId = highlightedTermRequest?.termId ?? null;

	const categoryById = useMemo(() => new Map(categories.map((cat) => [cat.id, cat])), [categories]);
	const docById = useMemo(() => new Map(documents.map((doc) => [doc.id, doc])), [documents]);
	const categoryCounts = useMemo(() => countByCategory(entries), [entries]);

	// When jumping to a specific term (from Cmd+K or an inline tooltip), clear active filters, reveal its definition, and scroll to it.
	useEffect(() => {
		if (!highlightedTermRequest) return;
		const { termId } = highlightedTermRequest;
		setSelectedCategory("all");
		setFilterQuery("");
		setShuffleSeed(0);
		setHiddenIds((prev) => {
			if (!prev.has(termId)) return prev;
			const next = new Set(prev);
			next.delete(termId);
			return next;
		});
		const frame = window.requestAnimationFrame(() => {
			const el = document.getElementById(`glossary-term-${termId}`);
			const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			el?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
		});
		return () => window.cancelAnimationFrame(frame);
	}, [highlightedTermRequest]);

	const filteredEntries = useMemo(() => {
		const q = filterQuery.trim().toLowerCase();
		const list = entries.filter((entry) => {
			if (selectedCategory !== "all" && entry.category !== selectedCategory) {
				return false;
			}
			if (!q) return true;
			return (
				entry.term.toLowerCase().includes(q) ||
				(entry.fullName?.toLowerCase().includes(q) ?? false) ||
				entry.aliases.some((alias) => alias.toLowerCase().includes(q)) ||
				entry.definitionText.toLowerCase().includes(q)
			);
		});

		return deterministicShuffle(list, shuffleSeed);
	}, [entries, selectedCategory, filterQuery, shuffleSeed]);

	const indexBuckets = useMemo(() => {
		if (shuffleSeed !== 0) return [];
		const seen = new Map<string, string>();
		for (const entry of filteredEntries) {
			const bucket = getIndexBucket(entry.term);
			if (!seen.has(bucket)) {
				seen.set(bucket, entry.id);
			}
		}
		return [...seen.entries()];
	}, [filteredEntries, shuffleSeed]);

	const allVisibleShown =
		filteredEntries.length > 0 && filteredEntries.every((entry) => !hiddenIds.has(entry.id));

	const toggleAllDefinitions = () => {
		setHiddenIds((prev) => {
			const next = new Set(prev);
			if (allVisibleShown) {
				for (const entry of filteredEntries) next.add(entry.id);
			} else {
				for (const entry of filteredEntries) next.delete(entry.id);
			}
			return next;
		});
	};

	const toggleSingleDefinition = (entryId: string) => {
		setHiddenIds((prev) => toggleSetItem(prev, entryId));
	};

	return (
		<div className="page-surface">
			<div className="page-container">
				<header className="surface-header">
					<div>
						<h1>용어 사전</h1>
						<p className="surface-desc">
							총 {filteredEntries.length}개의 핵심 용어 · 면접 직전 빠르게 훑거나 정의를 가리고
							플래시카드처럼 점검하세요.
						</p>
					</div>
					<div className="qa-global-actions">
						<button
							type="button"
							className="ghost-btn"
							onClick={() => setShuffleSeed((s) => (s === 0 ? 1 : s + 1))}
						>
							랜덤 셔플
						</button>
						{shuffleSeed !== 0 && (
							<button type="button" className="ghost-btn" onClick={() => setShuffleSeed(0)}>
								가나다순
							</button>
						)}
						<button type="button" className="ghost-btn" onClick={toggleAllDefinitions}>
							{allVisibleShown ? "정의 모두 숨기기" : "정의 모두 보기"}
						</button>
					</div>
				</header>

				<div className="glossary-controls">
					<input
						type="search"
						className="glossary-filter-input"
						value={filterQuery}
						onChange={(event) => setFilterQuery(event.target.value)}
						placeholder="용어 · 약어 · 별칭 · 설명 빠른 필터..."
						aria-label="용어 사전 빠른 필터"
					/>
					<fieldset className="filter-bar">
						<legend className="visually-hidden">용어 카테고리 필터</legend>
						<button
							type="button"
							className={`filter-pill ${selectedCategory === "all" ? "is-active" : ""}`}
							aria-pressed={selectedCategory === "all"}
							onClick={() => setSelectedCategory("all")}
						>
							All ({entries.length})
						</button>
						{categories.map((cat) => {
							const count = categoryCounts.get(cat.id) ?? 0;
							if (count === 0) return null;
							return (
								<button
									key={cat.id}
									type="button"
									className={`filter-pill accent-${cat.color} ${selectedCategory === cat.id ? "is-active" : ""}`}
									aria-pressed={selectedCategory === cat.id}
									onClick={() => setSelectedCategory(cat.id)}
								>
									{cat.label} ({count})
								</button>
							);
						})}
					</fieldset>
				</div>

				{indexBuckets.length > 1 && (
					<nav className="glossary-index-bar" aria-label="용어 초성·알파벳 빠른 이동">
						{indexBuckets.map(([bucket, firstEntryId]) => (
							<button
								key={bucket}
								type="button"
								className="glossary-index-btn"
								onClick={() => {
									const prefersReducedMotion = window.matchMedia(
										"(prefers-reduced-motion: reduce)",
									).matches;
									document.getElementById(`glossary-term-${firstEntryId}`)?.scrollIntoView({
										behavior: prefersReducedMotion ? "auto" : "smooth",
										block: "start",
									});
								}}
							>
								{bucket}
							</button>
						))}
					</nav>
				)}

				{filteredEntries.length === 0 ? (
					<p className="glossary-empty">조건에 맞는 용어가 없습니다.</p>
				) : (
					<div className="glossary-grid">
						{filteredEntries.map((entry) => {
							const cat = categoryById.get(entry.category);
							const linkedDocs = entry.relatedDocs
								.map((id) => docById.get(id))
								.filter((doc): doc is StudyDocument => Boolean(doc));
							const isHighlighted = highlightedTermId === entry.id;
							const isHidden = hiddenIds.has(entry.id);

							return (
								<article
									key={entry.id}
									id={`glossary-term-${entry.id}`}
									className={`glossary-card ${isHighlighted ? "is-highlighted" : ""}`}
								>
									<div className="glossary-card-head">
										<div className="glossary-term-group">
											<h2>{entry.term}</h2>
											{entry.fullName && (
												<span className="glossary-fullname">{entry.fullName}</span>
											)}
										</div>
										<span className={`category-pill accent-${cat?.color ?? "slate"}`}>
											{cat?.label ?? entry.category}
										</span>
									</div>

									{entry.aliases.length > 0 && (
										<ul className="glossary-aliases">
											{entry.aliases.map((alias) => (
												<li key={alias}>{alias}</li>
											))}
										</ul>
									)}

									{isHidden ? (
										<button
											type="button"
											className="glossary-reveal-btn"
											aria-expanded={false}
											onClick={() => toggleSingleDefinition(entry.id)}
										>
											정의 확인하기
										</button>
									) : (
										<div
											className="markdown-body glossary-definition"
											// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
											dangerouslySetInnerHTML={{ __html: entry.definitionHtml }}
										/>
									)}

									{linkedDocs.length > 0 && (
										<div className="glossary-card-links">
											{linkedDocs.map((doc) => (
												<button
													key={doc.id}
													type="button"
													className="keyword-chip"
													onClick={() => onOpenDocument(doc.id, "doc")}
												>
													{doc.keyword} →
												</button>
											))}
										</div>
									)}
								</article>
							);
						})}
					</div>
				)}
			</div>
		</div>
	);
}
