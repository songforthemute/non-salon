import { useState } from "react";
import { toggleSetItem } from "@/lib/collections";
import type { FollowUpItem, StudyDocument } from "@/types";

interface FollowUpListProps {
	followUps: FollowUpItem[];
	docById: Map<string, StudyDocument>;
	onOpenDocument: (docId: string, tab?: "doc" | "qa") => void;
}

export function FollowUpList({ followUps, docById, onOpenDocument }: FollowUpListProps) {
	const [openHints, setOpenHints] = useState<Set<string>>(() => new Set());
	const [openAnswers, setOpenAnswers] = useState<Set<string>>(() => new Set());

	if (followUps.length === 0) return null;

	const toggleHint = (id: string) => setOpenHints((prev) => toggleSetItem(prev, id));
	const toggleAnswer = (id: string) => setOpenAnswers((prev) => toggleSetItem(prev, id));

	return (
		<div className="qa-followups">
			<span className="strip-label">꼬리질문</span>
			<ul className="followup-list">
				{followUps.map((item) => {
					const hintOpen = openHints.has(item.id);
					const answerOpen = openAnswers.has(item.id);
					const linkedDoc = item.relatedDocId ? docById.get(item.relatedDocId) : undefined;
					const hasExtras = Boolean(item.hint || item.answerHtml || linkedDoc);

					return (
						<li key={item.id} className="followup-item">
							<p className="followup-question">{item.question}</p>

							{hasExtras && (
								<div className="followup-controls">
									{item.hint && (
										<button
											type="button"
											className={`followup-pill ${hintOpen ? "is-open" : ""}`}
											aria-expanded={hintOpen}
											onClick={() => toggleHint(item.id)}
										>
											{hintOpen ? "힌트 숨기기" : "힌트 · 원리"}
										</button>
									)}
									{item.answerHtml && (
										<button
											type="button"
											className={`followup-pill is-answer ${answerOpen ? "is-open" : ""}`}
											aria-expanded={answerOpen}
											onClick={() => toggleAnswer(item.id)}
										>
											{answerOpen ? "답변 숨기기" : "핵심 답변"}
										</button>
									)}
									{linkedDoc && (
										<button
											type="button"
											className="inline-link-btn followup-doc-link"
											onClick={() => onOpenDocument(linkedDoc.id, "doc")}
										>
											{linkedDoc.keyword} →
										</button>
									)}
								</div>
							)}

							{hintOpen && (item.hintHtml || item.hint) && (
								<div className="followup-hint">
									<span className="followup-badge">원리 힌트</span>
									{item.hintHtml ? (
										<div
											className="markdown-body followup-hint-body"
											// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
											dangerouslySetInnerHTML={{ __html: item.hintHtml }}
										/>
									) : (
										<p>{item.hint}</p>
									)}
								</div>
							)}

							{answerOpen && item.answerHtml && (
								<div
									className="markdown-body followup-answer"
									// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
									dangerouslySetInnerHTML={{ __html: item.answerHtml }}
								/>
							)}
						</li>
					);
				})}
			</ul>
		</div>
	);
}
