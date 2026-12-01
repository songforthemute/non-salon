import { useMemo, useState } from "react";
import { FollowUpList } from "@/components/FollowUpList";
import type { CategoryMeta, StudyDocument } from "@/types";

interface IndexViewProps {
	mode: "index" | "qa";
	categories: CategoryMeta[];
	documents: StudyDocument[];
	onOpenDocument: (docId: string, tab?: "doc" | "qa") => void;
}

export function IndexView({ mode, categories, documents, onOpenDocument }: IndexViewProps) {
	const [selectedCategory, setSelectedCategory] = useState<string>("all");
	const [shuffleSeed, setShuffleSeed] = useState(0);
	const [openQuestionIds, setOpenQuestionIds] = useState<Set<string>>(() => new Set());

	const categoryById = useMemo(() => new Map(categories.map((cat) => [cat.id, cat])), [categories]);
	const docById = useMemo(() => new Map(documents.map((doc) => [doc.id, doc])), [documents]);

	const filteredDocs = useMemo(
		() =>
			selectedCategory === "all"
				? documents
				: documents.filter((doc) => doc.category === selectedCategory),
		[documents, selectedCategory],
	);

	const allQuestions = useMemo(() => {
		const list = filteredDocs.flatMap((doc) =>
			doc.questions.map((q) => ({
				...q,
				docId: doc.id,
				keyword: doc.keyword,
				category: doc.category,
			})),
		);
		if (shuffleSeed === 0) return list;
		// Deterministic Fisher-Yates shuffle keyed by shuffleSeed.
		const copy = [...list];
		let seed = shuffleSeed * 9301 + 49297;
		for (let i = copy.length - 1; i > 0; i--) {
			seed = (seed * 9301 + 49297) % 233280;
			const j = seed % (i + 1);
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	}, [filteredDocs, shuffleSeed]);

	const openVisibleCount = allQuestions.filter((q) => openQuestionIds.has(q.id)).length;
	const allVisibleOpen = allQuestions.length > 0 && openVisibleCount === allQuestions.length;

	const toggleQuestion = (questionId: string) => {
		setOpenQuestionIds((prev) => {
			const next = new Set(prev);
			if (next.has(questionId)) next.delete(questionId);
			else next.add(questionId);
			return next;
		});
	};

	const toggleAllVisible = () => {
		setOpenQuestionIds((prev) => {
			const next = new Set(prev);
			if (allVisibleOpen) {
				for (const q of allQuestions) next.delete(q.id);
			} else {
				for (const q of allQuestions) next.add(q.id);
			}
			return next;
		});
	};

	return (
		<div className="page-surface">
			<div className="page-container">
				<header className="surface-header">
					<div>
						<h1>{mode === "qa" ? "면접 Q&A 자기점검" : "전체 키워드 인덱스"}</h1>
						<p className="surface-desc">
							{mode === "qa"
								? `총 ${allQuestions.length}개의 예상 질문${openVisibleCount > 0 ? ` (${openVisibleCount}개 열림)` : ""} · 답변을 가린 채 먼저 말해보고 펼쳐 확인하세요.`
								: `총 ${filteredDocs.length}개의 키워드 문서 · 클릭하면 마인드맵에서 해당 위치로 이동하며 문서를 엽니다.`}
						</p>
					</div>
					{mode === "qa" && (
						<div className="qa-global-actions">
							<button
								type="button"
								className="ghost-btn"
								onClick={() => setShuffleSeed((s) => s + 1)}
							>
								랜덤 셔플
							</button>
							<button type="button" className="ghost-btn" onClick={toggleAllVisible}>
								{allVisibleOpen ? "답변 모두 가리기" : "답변 모두 보기"}
							</button>
						</div>
					)}
				</header>

				<fieldset className="filter-bar">
					<legend className="visually-hidden">카테고리 필터</legend>
					<button
						type="button"
						className={`filter-pill ${selectedCategory === "all" ? "is-active" : ""}`}
						aria-pressed={selectedCategory === "all"}
						onClick={() => setSelectedCategory("all")}
					>
						All ({documents.length})
					</button>
					{categories.map((cat) => {
						const count = documents.filter((doc) => doc.category === cat.id).length;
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

				{mode === "index" ? (
					<div className="index-grid">
						{filteredDocs.map((doc) => {
							const cat = categoryById.get(doc.category);
							return (
								<article key={doc.id} className="index-card">
									<div className="index-card-top">
										<span className={`category-pill accent-${cat?.color ?? "slate"}`}>
											{cat?.label ?? doc.category}
										</span>
										{doc.questions.length > 0 && (
											<span className="index-qa-count">{doc.questions.length} Q&amp;A</span>
										)}
									</div>
									<h2>
										<button
											type="button"
											className="card-title-btn"
											onClick={() => onOpenDocument(doc.id, "doc")}
										>
											{doc.keyword}
										</button>
									</h2>
									{doc.summary && <p className="index-card-summary">{doc.summary}</p>}
									<div className="index-card-footer">
										<ul className="tag-list">
											{doc.tags.slice(0, 4).map((tag) => (
												<li key={tag}>#{tag}</li>
											))}
										</ul>
										{doc.questions.length > 0 && (
											<button
												type="button"
												className="inline-link-btn"
												onClick={() => onOpenDocument(doc.id, "qa")}
											>
												Q&amp;A 풀기 →
											</button>
										)}
									</div>
								</article>
							);
						})}
					</div>
				) : (
					<div className="qa-deck">
						{allQuestions.map((item, idx) => {
							const cat = categoryById.get(item.category);
							const isOpen = openQuestionIds.has(item.id);
							const panelId = `deck-qa-panel-${item.id}`;
							return (
								<article key={item.id} className={`qa-card ${isOpen ? "is-open" : ""}`}>
									<button
										type="button"
										className="qa-trigger"
										aria-expanded={isOpen}
										aria-controls={panelId}
										onClick={() => toggleQuestion(item.id)}
									>
										<span className="qa-index">Q{idx + 1}</span>
										<div className="qa-summary-main">
											<span className="qa-question">{item.question}</span>
											<span className={`qa-topic-tag accent-${cat?.color ?? "slate"}`}>
												{item.keyword}
											</span>
										</div>
										<span className="qa-chevron" aria-hidden="true">
											▾
										</span>
									</button>
									{isOpen && (
										<div id={panelId} className="qa-answer">
											<div
												className="markdown-body"
												// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
												dangerouslySetInnerHTML={{ __html: item.answerHtml }}
											/>
											<FollowUpList
												followUps={item.followUps}
												docById={docById}
												onOpenDocument={onOpenDocument}
											/>
											<div className="qa-card-actions">
												<button
													type="button"
													className="inline-link-btn"
													onClick={() => onOpenDocument(item.docId, "doc")}
												>
													맵에서 {item.keyword} 문서 보기 →
												</button>
											</div>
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
