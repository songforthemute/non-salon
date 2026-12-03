import { FollowUpList } from "@/components/FollowUpList";
import type { AccentColor, InterviewQuestion, StudyDocument } from "@/types";

interface QaCardProps {
	index: number;
	panelId: string;
	question: InterviewQuestion;
	isOpen: boolean;
	docById: Map<string, StudyDocument>;
	onToggle: () => void;
	onOpenDocument: (docId: string, tab?: "doc" | "qa") => void;
	topicTag?: { label: string; color: AccentColor };
	sourceDocAction?: { docId: string; keyword: string };
}

export function QaCard({
	index,
	panelId,
	question,
	isOpen,
	docById,
	onToggle,
	onOpenDocument,
	topicTag,
	sourceDocAction,
}: QaCardProps) {
	return (
		<article className={`qa-card ${isOpen ? "is-open" : ""}`}>
			<button
				type="button"
				className="qa-trigger"
				aria-expanded={isOpen}
				aria-controls={panelId}
				onClick={onToggle}
			>
				<span className="qa-index">Q{index + 1}</span>
				{topicTag ? (
					<div className="qa-summary-main">
						<span className="qa-question">{question.question}</span>
						<span className={`qa-topic-tag accent-${topicTag.color}`}>{topicTag.label}</span>
					</div>
				) : (
					<span className="qa-question">{question.question}</span>
				)}
				<span className="qa-chevron" aria-hidden="true">
					▾
				</span>
			</button>
			{isOpen && (
				<div id={panelId} className="qa-answer">
					<div
						className="markdown-body"
						// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
						dangerouslySetInnerHTML={{ __html: question.answerHtml }}
					/>
					<FollowUpList
						followUps={question.followUps}
						docById={docById}
						onOpenDocument={onOpenDocument}
					/>
					{sourceDocAction && (
						<div className="qa-card-actions">
							<button
								type="button"
								className="inline-link-btn"
								onClick={() => onOpenDocument(sourceDocAction.docId, "doc")}
							>
								맵에서 {sourceDocAction.keyword} 문서 보기 →
							</button>
						</div>
					)}
				</div>
			)}
		</article>
	);
}
