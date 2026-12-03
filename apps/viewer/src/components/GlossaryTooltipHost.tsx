import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CategoryMeta, GlossaryEntry, StudyDocument } from "@/types";

interface GlossaryTooltipHostProps {
	glossary: GlossaryEntry[];
	categories: CategoryMeta[];
	documents: StudyDocument[];
	resetKey: string;
	onOpenGlossaryTerm: (termId: string) => void;
	onOpenDocument: (docId: string, tab?: "doc" | "qa") => void;
}

const TOOLTIP_ID = "glossary-inline-tooltip";
const VIEWPORT_PADDING = 12;
const GAP = 10;

type ActiveTooltip = {
	entryId: string;
	trigger: HTMLButtonElement;
	pinned: boolean;
};

export function GlossaryTooltipHost({
	glossary,
	categories,
	documents,
	resetKey,
	onOpenGlossaryTerm,
	onOpenDocument,
}: GlossaryTooltipHostProps) {
	const [active, setActive] = useState<ActiveTooltip | null>(null);
	const [coords, setCoords] = useState<{ top: number; left: number; placement: "top" | "bottom" }>({
		top: -9999,
		left: -9999,
		placement: "top",
	});

	const tooltipRef = useRef<HTMLDivElement | null>(null);
	const activeRef = useRef<ActiveTooltip | null>(null);
	const openTimerRef = useRef<number | null>(null);
	const closeTimerRef = useRef<number | null>(null);
	const prevResetKeyRef = useRef(resetKey);

	activeRef.current = active;

	const entryById = useMemo(() => new Map(glossary.map((e) => [e.id, e])), [glossary]);
	const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
	const docIdSet = useMemo(() => new Set(documents.map((doc) => doc.id)), [documents]);

	const clearTimers = useCallback(() => {
		if (openTimerRef.current !== null) {
			window.clearTimeout(openTimerRef.current);
			openTimerRef.current = null;
		}
		if (closeTimerRef.current !== null) {
			window.clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
	}, []);

	const closeTooltip = useCallback(() => {
		clearTimers();
		setActive(null);
	}, [clearTimers]);

	useEffect(() => {
		if (prevResetKeyRef.current !== resetKey) {
			prevResetKeyRef.current = resetKey;
			closeTooltip();
		}
	}, [resetKey, closeTooltip]);

	const scheduleClose = useCallback(() => {
		if (openTimerRef.current !== null) {
			window.clearTimeout(openTimerRef.current);
			openTimerRef.current = null;
		}
		if (closeTimerRef.current !== null) {
			window.clearTimeout(closeTimerRef.current);
		}
		closeTimerRef.current = window.setTimeout(() => {
			setActive((curr) => (curr?.pinned ? curr : null));
		}, 180);
	}, []);

	// Sync aria-expanded and aria-controls on the active glossary trigger button.
	useEffect(() => {
		const trigger = active?.trigger;
		if (!trigger) return;
		trigger.setAttribute("aria-expanded", "true");
		trigger.setAttribute("aria-controls", TOOLTIP_ID);
		return () => {
			trigger.setAttribute("aria-expanded", "false");
			trigger.removeAttribute("aria-controls");
		};
	}, [active?.trigger]);

	// Position the tooltip above or below the trigger, clamped inside the viewport, or close if the trigger scrolled out of view.
	const updatePosition = useCallback(() => {
		const curr = activeRef.current;
		const tooltip = tooltipRef.current;
		if (!curr || !tooltip || !curr.trigger.isConnected) return;

		const rect = curr.trigger.getBoundingClientRect();
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const scrollParent = curr.trigger.closest<HTMLElement>(".drawer-scroll, .page-surface");
		const bounds = scrollParent
			? scrollParent.getBoundingClientRect()
			: { top: 0, bottom: vh, left: 0, right: vw };

		const isOutOfView =
			rect.bottom <= Math.max(0, bounds.top) ||
			rect.top >= Math.min(vh, bounds.bottom) ||
			rect.right <= Math.max(0, bounds.left) ||
			rect.left >= Math.min(vw, bounds.right);
		if (isOutOfView) {
			closeTooltip();
			return;
		}

		const tipRect = tooltip.getBoundingClientRect();

		const preferredLeft = rect.left + rect.width / 2 - tipRect.width / 2;
		const left = Math.max(
			VIEWPORT_PADDING,
			Math.min(preferredLeft, vw - tipRect.width - VIEWPORT_PADDING),
		);

		const fitsAbove = rect.top - tipRect.height - GAP >= VIEWPORT_PADDING;
		const placement: "top" | "bottom" = fitsAbove ? "top" : "bottom";
		const rawTop = placement === "top" ? rect.top - tipRect.height - GAP : rect.bottom + GAP;
		const top = Math.max(
			VIEWPORT_PADDING,
			Math.min(rawTop, vh - tipRect.height - VIEWPORT_PADDING),
		);

		setCoords({ top, left, placement });
	}, [closeTooltip]);

	useLayoutEffect(() => {
		if (!active) return;
		updatePosition();
	}, [active, updatePosition]);

	useEffect(() => {
		const getTrigger = (target: EventTarget | null): HTMLButtonElement | null => {
			if (!(target instanceof Element)) return null;
			return target.closest<HTMLButtonElement>("button.glossary-ref[data-glossary-id]");
		};

		const onPointerOver = (event: PointerEvent) => {
			if (event.pointerType === "touch") return;
			const trigger = getTrigger(event.target);
			if (!trigger) return;
			const entryId = trigger.dataset.glossaryId;
			if (!entryId || !entryById.has(entryId)) return;

			clearTimers();
			// Open immediately if another tooltip is already visible; otherwise subtle hover intent delay.
			const delay = activeRef.current ? 0 : 120;
			openTimerRef.current = window.setTimeout(() => {
				setActive((curr) => {
					if (curr?.trigger === trigger) return curr;
					return { entryId, trigger, pinned: false };
				});
			}, delay);
		};

		const onPointerOut = (event: PointerEvent) => {
			if (event.pointerType === "touch") return;
			const trigger = getTrigger(event.target);
			if (!trigger) return;
			const related = event.relatedTarget as Node | null;
			if (related && (trigger.contains(related) || tooltipRef.current?.contains(related))) {
				return;
			}
			scheduleClose();
		};

		const onFocusIn = (event: FocusEvent) => {
			const trigger = getTrigger(event.target);
			if (!trigger) return;
			const entryId = trigger.dataset.glossaryId;
			if (!entryId || !entryById.has(entryId)) return;
			clearTimers();
			setActive({ entryId, trigger, pinned: false });
		};

		const onFocusOut = (event: FocusEvent) => {
			const trigger = getTrigger(event.target);
			if (!trigger) return;
			const related = event.relatedTarget as Node | null;
			if (related && tooltipRef.current?.contains(related)) return;
			scheduleClose();
		};

		const onClick = (event: MouseEvent) => {
			const trigger = getTrigger(event.target);
			if (trigger) {
				const entryId = trigger.dataset.glossaryId;
				if (!entryId || !entryById.has(entryId)) return;
				clearTimers();
				setActive((curr) => {
					if (curr?.trigger === trigger && curr.pinned) {
						return null;
					}
					return { entryId, trigger, pinned: true };
				});
				return;
			}

			if (
				activeRef.current &&
				event.target instanceof Node &&
				!tooltipRef.current?.contains(event.target)
			) {
				closeTooltip();
			}
		};

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && activeRef.current) {
				event.stopPropagation();
				closeTooltip();
			}
		};

		const onScrollOrResize = () => {
			if (!activeRef.current) return;
			if (!activeRef.current.trigger.isConnected) {
				closeTooltip();
				return;
			}
			updatePosition();
		};

		document.addEventListener("pointerover", onPointerOver);
		document.addEventListener("pointerout", onPointerOut);
		document.addEventListener("focusin", onFocusIn);
		document.addEventListener("focusout", onFocusOut);
		document.addEventListener("click", onClick);
		window.addEventListener("keydown", onKeyDown, true);
		window.addEventListener("scroll", onScrollOrResize, true);
		window.addEventListener("resize", onScrollOrResize);

		return () => {
			clearTimers();
			document.removeEventListener("pointerover", onPointerOver);
			document.removeEventListener("pointerout", onPointerOut);
			document.removeEventListener("focusin", onFocusIn);
			document.removeEventListener("focusout", onFocusOut);
			document.removeEventListener("click", onClick);
			window.removeEventListener("keydown", onKeyDown, true);
			window.removeEventListener("scroll", onScrollOrResize, true);
			window.removeEventListener("resize", onScrollOrResize);
		};
	}, [clearTimers, closeTooltip, entryById, scheduleClose, updatePosition]);

	const entry = active ? entryById.get(active.entryId) : undefined;
	if (!active || !entry) return null;

	const cat = categoryById.get(entry.category);
	const firstRelatedDocId = entry.relatedDocs.find((id) => docIdSet.has(id));

	return (
		<div
			ref={tooltipRef}
			id={TOOLTIP_ID}
			role="dialog"
			aria-label={`${entry.term} 용어 설명`}
			className={`glossary-tooltip placement-${coords.placement}`}
			style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
			onPointerEnter={clearTimers}
			onPointerLeave={(event) => {
				if (event.pointerType === "touch") return;
				const related = event.relatedTarget as Node | null;
				if (related && active.trigger.contains(related)) return;
				scheduleClose();
			}}
			onBlur={(event) => {
				const related = event.relatedTarget as Node | null;
				if (
					related &&
					(tooltipRef.current?.contains(related) || active.trigger.contains(related))
				) {
					return;
				}
				scheduleClose();
			}}
		>
			<div className="glossary-tooltip-head">
				<div>
					<strong className="glossary-tooltip-term">{entry.term}</strong>
					{entry.fullName && <span className="glossary-tooltip-fullname">{entry.fullName}</span>}
				</div>
				<span className={`category-pill accent-${cat?.color ?? "slate"}`}>
					{cat?.label ?? entry.category}
				</span>
			</div>

			<div
				className="markdown-body glossary-tooltip-body"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time markdown
				dangerouslySetInnerHTML={{ __html: entry.definitionHtml }}
			/>

			<div className="glossary-tooltip-actions">
				<button
					type="button"
					className="inline-link-btn"
					onClick={() => {
						const termId = entry.id;
						closeTooltip();
						onOpenGlossaryTerm(termId);
					}}
				>
					사전에서 보기 →
				</button>
				{firstRelatedDocId && (
					<button
						type="button"
						className="inline-link-btn"
						onClick={() => {
							closeTooltip();
							onOpenDocument(firstRelatedDocId, "doc");
						}}
					>
						관련 문서 →
					</button>
				)}
			</div>
		</div>
	);
}
