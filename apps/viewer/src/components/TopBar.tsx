import { useEffect, useMemo, useRef, useState } from "react";
import { type SearchMatch, searchDocuments } from "@/lib/search";
import { toggleColorScheme } from "@/lib/theme";
import type { GlossaryEntry, StudyDocument } from "@/types";

export type AppViewMode = "map" | "index" | "qa" | "glossary";

const SEARCH_LISTBOX_ID = "topbar-search-results";

interface TopBarProps {
	viewMode: AppViewMode;
	documents: StudyDocument[];
	glossary: GlossaryEntry[];
	resumeDocId: string | null;
	onChangeView: (view: AppViewMode) => void;
	onSelectSearchResult: (docId: string, tab: "doc" | "qa") => void;
	onSelectGlossaryTerm: (termId: string) => void;
	onOpenResume: () => void;
}

function scrollNavItemIntoView(target: HTMLButtonElement) {
	const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	target.scrollIntoView({
		behavior: prefersReducedMotion ? "auto" : "smooth",
		inline: "nearest",
		block: "nearest",
	});
}

export function TopBar({
	viewMode,
	documents,
	glossary,
	resumeDocId,
	onChangeView,
	onSelectSearchResult,
	onSelectGlossaryTerm,
	onOpenResume,
}: TopBarProps) {
	const [query, setQuery] = useState("");
	const [searchOpen, setSearchOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(0);
	const searchInputRef = useRef<HTMLInputElement | null>(null);
	const searchWrapRef = useRef<HTMLDivElement | null>(null);

	const results = useMemo(
		() => searchDocuments(documents, query, glossary).slice(0, 8),
		[documents, glossary, query],
	);
	const isDropdownVisible = searchOpen && query.trim().length > 0;
	const clampedIndex = results.length > 0 ? Math.min(activeIndex, results.length - 1) : -1;

	const selectMatch = (match: SearchMatch) => {
		if (match.glossaryId) {
			onSelectGlossaryTerm(match.glossaryId);
		} else {
			onSelectSearchResult(match.docId, match.matchKind === "question" ? "qa" : "doc");
		}
		setQuery("");
		setActiveIndex(0);
		setSearchOpen(false);
	};

	const handleNavSelect = (target: HTMLButtonElement, action: () => void) => {
		scrollNavItemIntoView(target);
		action();
	};

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				searchInputRef.current?.focus();
				setSearchOpen(true);
			} else if (
				event.key === "/" &&
				!event.metaKey &&
				!event.ctrlKey &&
				!event.altKey &&
				document.activeElement?.tagName !== "INPUT" &&
				document.activeElement?.tagName !== "TEXTAREA" &&
				!(document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable)
			) {
				event.preventDefault();
				searchInputRef.current?.focus();
				setSearchOpen(true);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	useEffect(() => {
		const onPointerDown = (event: PointerEvent) => {
			if (!searchWrapRef.current?.contains(event.target as Node)) {
				setSearchOpen(false);
			}
		};
		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, []);

	return (
		<header className="topbar">
			<div className="topbar-left">
				<button type="button" className="brand-btn" onClick={() => onChangeView("map")}>
					<span className="brand-dot" aria-hidden="true" />
					<span>non.salon</span>
					<span className="brand-slash">/</span>
					<span className="brand-sub">studies</span>
				</button>

				<nav className="mode-nav" aria-label="Primary">
					<button
						type="button"
						className={viewMode === "map" ? "is-active" : ""}
						aria-current={viewMode === "map" ? "page" : undefined}
						onClick={(event) => handleNavSelect(event.currentTarget, () => onChangeView("map"))}
					>
						Map
					</button>
					<button
						type="button"
						className={viewMode === "index" ? "is-active" : ""}
						aria-current={viewMode === "index" ? "page" : undefined}
						onClick={(event) => handleNavSelect(event.currentTarget, () => onChangeView("index"))}
					>
						Index
					</button>
					<button
						type="button"
						className={viewMode === "qa" ? "is-active" : ""}
						aria-current={viewMode === "qa" ? "page" : undefined}
						onClick={(event) => handleNavSelect(event.currentTarget, () => onChangeView("qa"))}
					>
						Q&amp;A
					</button>
					{glossary.length > 0 && (
						<button
							type="button"
							className={viewMode === "glossary" ? "is-active" : ""}
							aria-current={viewMode === "glossary" ? "page" : undefined}
							onClick={(event) =>
								handleNavSelect(event.currentTarget, () => onChangeView("glossary"))
							}
						>
							Glossary
						</button>
					)}
					{resumeDocId && (
						<button
							type="button"
							onClick={(event) => handleNavSelect(event.currentTarget, onOpenResume)}
						>
							Resume
						</button>
					)}
				</nav>
			</div>

			<div className="topbar-right">
				<div className="search-wrap" ref={searchWrapRef}>
					<search>
						<input
							ref={searchInputRef}
							type="search"
							role="combobox"
							aria-expanded={isDropdownVisible}
							aria-controls={isDropdownVisible ? SEARCH_LISTBOX_ID : undefined}
							aria-autocomplete="list"
							aria-activedescendant={
								isDropdownVisible && clampedIndex >= 0 ? `search-option-${clampedIndex}` : undefined
							}
							value={query}
							placeholder="키워드 · 용어 · Q&A 검색 (⌘K)"
							aria-label="키워드, 용어 및 면접 질문 검색"
							onFocus={() => setSearchOpen(true)}
							onChange={(event) => {
								setQuery(event.target.value);
								setActiveIndex(0);
								setSearchOpen(true);
							}}
							onKeyDown={(event) => {
								if (event.nativeEvent.isComposing) return;
								if (event.key === "ArrowDown") {
									event.preventDefault();
									setSearchOpen(true);
									if (results.length > 0) {
										setActiveIndex((prev) => (prev + 1) % results.length);
									}
								} else if (event.key === "ArrowUp") {
									event.preventDefault();
									setSearchOpen(true);
									if (results.length > 0) {
										setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
									}
								} else if (event.key === "Escape") {
									event.preventDefault();
									event.stopPropagation();
									setSearchOpen(false);
									searchInputRef.current?.blur();
								} else if (event.key === "Enter" && clampedIndex >= 0 && results[clampedIndex]) {
									event.preventDefault();
									selectMatch(results[clampedIndex]);
								}
							}}
						/>
					</search>
					{isDropdownVisible && (
						<div
							id={SEARCH_LISTBOX_ID}
							className="search-dropdown"
							role="listbox"
							aria-label="검색 결과"
						>
							{results.length === 0 ? (
								<p className="search-empty">일치하는 키워드·용어나 질문이 없습니다.</p>
							) : (
								results.map((match, idx) => (
									<button
										key={match.docId}
										id={`search-option-${idx}`}
										type="button"
										role="option"
										aria-selected={idx === clampedIndex}
										className={`search-result-item ${idx === clampedIndex ? "is-active" : ""}`}
										onMouseEnter={() => setActiveIndex(idx)}
										onClick={() => selectMatch(match)}
									>
										<div className="search-result-top">
											<strong>{match.keyword}</strong>
											<span className="search-kind">{match.matchKind}</span>
										</div>
										<span className="search-snippet">
											{match.matchSnippet || match.summary || match.title}
										</span>
									</button>
								))
							)}
						</div>
					)}
				</div>

				<button
					type="button"
					className="theme-toggle"
					onClick={() => toggleColorScheme()}
					aria-label="테마 전환"
				>
					<span className="theme-option-light">
						<span aria-hidden="true">☀</span>
						<span className="visually-hidden">라이트 모드로 전환</span>
					</span>
					<span className="theme-option-dark">
						<span aria-hidden="true">☾</span>
						<span className="visually-hidden">다크 모드로 전환</span>
					</span>
				</button>
			</div>
		</header>
	);
}
