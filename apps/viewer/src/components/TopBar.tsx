import { useEffect, useMemo, useRef, useState } from "react";
import { searchDocuments } from "@/lib/search";
import { toggleColorScheme } from "@/lib/theme";
import type { GlossaryEntry, StudyDocument } from "@/types";

export type AppViewMode = "map" | "index" | "qa" | "glossary";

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
	const searchInputRef = useRef<HTMLInputElement | null>(null);
	const searchWrapRef = useRef<HTMLDivElement | null>(null);

	const results = useMemo(
		() => searchDocuments(documents, query, glossary).slice(0, 8),
		[documents, glossary, query],
	);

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
						onClick={(event) => {
							event.currentTarget.scrollIntoView({
								behavior: "smooth",
								inline: "nearest",
								block: "nearest",
							});
							onChangeView("map");
						}}
					>
						Map
					</button>
					<button
						type="button"
						className={viewMode === "index" ? "is-active" : ""}
						aria-current={viewMode === "index" ? "page" : undefined}
						onClick={(event) => {
							event.currentTarget.scrollIntoView({
								behavior: "smooth",
								inline: "nearest",
								block: "nearest",
							});
							onChangeView("index");
						}}
					>
						Index
					</button>
					<button
						type="button"
						className={viewMode === "qa" ? "is-active" : ""}
						aria-current={viewMode === "qa" ? "page" : undefined}
						onClick={(event) => {
							event.currentTarget.scrollIntoView({
								behavior: "smooth",
								inline: "nearest",
								block: "nearest",
							});
							onChangeView("qa");
						}}
					>
						Q&amp;A
					</button>
					{glossary.length > 0 && (
						<button
							type="button"
							className={viewMode === "glossary" ? "is-active" : ""}
							aria-current={viewMode === "glossary" ? "page" : undefined}
							onClick={(event) => {
								event.currentTarget.scrollIntoView({
									behavior: "smooth",
									inline: "nearest",
									block: "nearest",
								});
								onChangeView("glossary");
							}}
						>
							Glossary
						</button>
					)}
					{resumeDocId && (
						<button
							type="button"
							onClick={(event) => {
								event.currentTarget.scrollIntoView({
									behavior: "smooth",
									inline: "nearest",
									block: "nearest",
								});
								onOpenResume();
							}}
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
							value={query}
							placeholder="키워드 · 용어 · Q&A 검색 (⌘K)"
							aria-label="키워드, 용어 및 면접 질문 검색"
							onFocus={() => setSearchOpen(true)}
							onChange={(event) => {
								setQuery(event.target.value);
								setSearchOpen(true);
							}}
							onKeyDown={(event) => {
								if (event.nativeEvent.isComposing) return;
								if (event.key === "Escape") {
									event.preventDefault();
									event.stopPropagation();
									setSearchOpen(false);
									searchInputRef.current?.blur();
								} else if (event.key === "Enter" && results[0]) {
									const match = results[0];
									if (match.glossaryId) {
										onSelectGlossaryTerm(match.glossaryId);
									} else {
										onSelectSearchResult(
											match.docId,
											match.matchKind === "question" ? "qa" : "doc",
										);
									}
									setQuery("");
									setSearchOpen(false);
								}
							}}
						/>
					</search>
					{searchOpen && query.trim().length > 0 && (
						<div className="search-dropdown" role="listbox" aria-label="검색 결과">
							{results.length === 0 ? (
								<p className="search-empty">일치하는 키워드·용어나 질문이 없습니다.</p>
							) : (
								results.map((match) => (
									<button
										key={match.docId}
										type="button"
										role="option"
										aria-selected={false}
										className="search-result-item"
										onClick={() => {
											if (match.glossaryId) {
												onSelectGlossaryTerm(match.glossaryId);
											} else {
												onSelectSearchResult(
													match.docId,
													match.matchKind === "question" ? "qa" : "doc",
												);
											}
											setQuery("");
											setSearchOpen(false);
										}}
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
