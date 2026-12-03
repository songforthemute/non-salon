import { useEffect, useMemo, useRef, useState } from "react";
import { FollowUpList } from "@/components/FollowUpList";
import type { CategoryMeta, StudyDocument } from "@/types";

export type DrawerTab = "doc" | "qa";

interface DocumentDrawerProps {
	document: StudyDocument;
	category: CategoryMeta | undefined;
	allDocuments: StudyDocument[];
	activeTab: DrawerTab;
	onChangeTab: (tab: DrawerTab) => void;
	onNavigateToDoc: (docId: string) => void;
	onClose: () => void;
}

export function DocumentDrawer({
	document: doc,
	category,
	allDocuments,
	activeTab,
	onChangeTab,
	onNavigateToDoc,
	onClose,
}: DocumentDrawerProps) {
	const [openQuestionIds, setOpenQuestionIds] = useState<Set<string>>(() => new Set());
	const bodyRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !event.defaultPrevented) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [onClose]);

	const docById = useMemo(
		() => new Map(allDocuments.map((item) => [item.id, item])),
		[allDocuments],
	);

	const connectedDocs = useMemo(() => {
		const ids = new Set<string>();
		if (doc.parent) ids.add(doc.parent);
		for (const rel of doc.related) ids.add(rel);
		for (const candidate of allDocuments) {
			if (candidate.parent === doc.id || candidate.related.includes(doc.id)) {
				ids.add(candidate.id);
			}
		}
		ids.delete(doc.id);
		return [...ids]
			.map((id) => docById.get(id))
			.filter((item): item is StudyDocument => Boolean(item));
	}, [allDocuments, doc, docById]);

	const hasQuestions = doc.questions.length > 0;
	const effectiveTab: DrawerTab = activeTab === "qa" && !hasQuestions ? "doc" : activeTab;

	const openCount = doc.questions.filter((q) => openQuestionIds.has(q.id)).length;
	const allOpen = hasQuestions && openCount === doc.questions.length;

	const toggleQuestion = (questionId: string) => {
		setOpenQuestionIds((prev) => {
			const next = new Set(prev);
			if (next.has(questionId)) next.delete(questionId);
			else next.add(questionId);
			return next;
		});
	};

	const toggleAllQuestions = () => {
		if (allOpen) {
			setOpenQuestionIds(new Set());
		} else {
			setOpenQuestionIds(new Set(doc.questions.map((q) => q.id)));
		}
	};

	return (
		<aside className="doc-drawer" aria-label={doc.title}>
			<div className="drawer-header">
				<div className="drawer-meta-row">
					<span className={`category-pill accent-${category?.color ?? "slate"}`}>
						{category?.label ?? doc.category}
					</span>
					<span className="source-path">{doc.sourcePath}</span>
				</div>
				<button type="button" className="drawer-close" onClick={onClose} aria-label="문서 닫기">
					✕
				</button>
			</div>

			<div className="drawer-scroll">
				<header className="doc-hero">
					<h1>{doc.title}</h1>
					{doc.summary && <p className="doc-summary">{doc.summary}</p>}
					{doc.tags.length > 0 && (
						<ul className="tag-list">
							{doc.tags.map((tag) => (
								<li key={tag}>#{tag}</li>
							))}
						</ul>
					)}
				</header>

				{connectedDocs.length > 0 && (
					<div className="connected-strip">
						<span className="strip-label">연결된 키워드</span>
						<div className="connected-chips">
							{connectedDocs.map((item) => (
								<button
									key={item.id}
									type="button"
									className="keyword-chip"
									onClick={() => onNavigateToDoc(item.id)}
								>
									{item.keyword}
								</button>
							))}
						</div>
					</div>
				)}

				{hasQuestions && (
					<div className="drawer-tabs" role="tablist" aria-label="문서 보기 전환">
						<button
							type="button"
							role="tab"
							aria-selected={effectiveTab === "doc"}
							className={effectiveTab === "doc" ? "is-active" : ""}
							onClick={() => onChangeTab("doc")}
						>
							문서
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={effectiveTab === "qa"}
							className={effectiveTab === "qa" ? "is-active" : ""}
							onClick={() => onChangeTab("qa")}
						>
							면접 Q&amp;A ({doc.questions.length})
						</button>
					</div>
				)}

				{effectiveTab === "doc" ? (
					<div className="doc-body-wrap">
						{doc.toc.length > 1 && (
							<nav className="doc-toc" aria-label="문서 목차">
								<span className="strip-label">목차</span>
								<ul>
									{doc.toc.map((heading) => (
										<li key={heading.id} className={heading.level === 3 ? "toc-sub" : ""}>
											<a
												href={`#${heading.id}`}
												onClick={(event) => {
													event.preventDefault();
													const target = bodyRef.current?.querySelector(
														`[id="${CSS.escape(heading.id)}"]`,
													);
													target?.scrollIntoView({ behavior: "smooth", block: "start" });
												}}
											>
												{heading.text}
											</a>
										</li>
									))}
								</ul>
							</nav>
						)}
						<div
							ref={bodyRef}
							className="markdown-body"
							// Markdown HTML is compiled at build time from the user's own study repo.
							// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
							dangerouslySetInnerHTML={{ __html: doc.bodyHtml }}
						/>
					</div>
				) : (
					<div className="qa-panel">
						<div className="qa-toolbar">
							<span className="qa-hint">
								질문을 보고 스스로 답한 뒤 펼쳐서 확인하세요.
								{openCount > 0 && (
									<span className="qa-open-count">
										{" "}
										({openCount}/{doc.questions.length} 열림)
									</span>
								)}
							</span>
							<button type="button" className="ghost-btn" onClick={toggleAllQuestions}>
								{allOpen ? "답변 모두 가리기" : "답변 모두 보기"}
							</button>
						</div>
						<div className="qa-list">
							{doc.questions.map((item, idx) => {
								const isOpen = openQuestionIds.has(item.id);
								const panelId = `drawer-qa-panel-${item.id}`;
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
											<span className="qa-question">{item.question}</span>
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
													onOpenDocument={(docId) => onNavigateToDoc(docId)}
												/>
											</div>
										)}
									</article>
								);
							})}
						</div>
					</div>
				)}
			</div>
		</aside>
	);
}
