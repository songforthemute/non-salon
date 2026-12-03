import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DocumentDrawer, type DrawerTab } from "@/components/DocumentDrawer";
import { GlossaryTooltipHost } from "@/components/GlossaryTooltipHost";
import { GlossaryView } from "@/components/GlossaryView";
import { IndexView } from "@/components/IndexView";
import { MindmapCanvas } from "@/components/MindmapCanvas";
import { type AppViewMode, TopBar } from "@/components/TopBar";
import rawBundle from "@/generated/content.json";
import {
	createRouteValidationContext,
	normalizeRoute,
	parseRouteFromSearch,
	serializeRouteToSearch,
	shouldFocusOnRouteChange,
	type ViewerRoute,
} from "@/lib/navigation";
import type { MapNode, StudyBundle } from "@/types";

const bundle = rawBundle as StudyBundle;
const glossary = bundle.glossary ?? [];

export function App() {
	const routeCtx = useMemo(() => createRouteValidationContext(bundle.documents, glossary), []);
	const categoryById = useMemo(() => new Map(bundle.categories.map((cat) => [cat.id, cat])), []);
	const resumeDoc = useMemo(
		() => bundle.documents.find((doc) => doc.type === "resume") ?? null,
		[],
	);

	const initialRoute = useMemo(
		() => parseRouteFromSearch(window.location.search, routeCtx),
		[routeCtx],
	);
	const [route, setRoute] = useState<ViewerRoute>(initialRoute);
	const routeRef = useRef<ViewerRoute>(route);
	routeRef.current = route;

	const [focusRequest, setFocusRequest] = useState<{ nodeId: string; nonce: number } | null>(
		initialRoute.nodeId ? { nodeId: initialRoute.nodeId, nonce: 1 } : null,
	);
	const [highlightedTermRequest, setHighlightedTermRequest] = useState<{
		termId: string;
		nonce: number;
	} | null>(initialRoute.termId ? { termId: initialRoute.termId, nonce: 1 } : null);

	const syncUrl = useCallback(
		(next: ViewerRoute, replace = false) => {
			const nextSearch = serializeRouteToSearch(next, routeCtx);
			const nextUrl = `${window.location.pathname}${nextSearch}`;
			if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
				if (replace) window.history.replaceState(null, "", nextUrl);
				else window.history.pushState(null, "", nextUrl);
			}
		},
		[routeCtx],
	);

	// Sanitize invalid query params on initial load without adding a history entry.
	useEffect(() => {
		syncUrl(initialRoute, true);
	}, [initialRoute, syncUrl]);

	const navigate = useCallback(
		(
			rawNext: Partial<ViewerRoute>,
			options: { forceFocus?: boolean; forceTermJump?: boolean } = {},
		) => {
			const prev = routeRef.current;
			const next = normalizeRoute(rawNext, routeCtx);
			setRoute(next);
			syncUrl(next);

			if (next.view === "map" && next.nodeId) {
				if (options.forceFocus || shouldFocusOnRouteChange(prev, next)) {
					setFocusRequest((curr) => ({
						nodeId: next.nodeId as string,
						nonce: (curr?.nonce ?? 0) + 1,
					}));
				}
			} else {
				setFocusRequest(null);
			}

			if (next.view === "glossary" && next.termId) {
				if (options.forceTermJump || prev.view !== "glossary" || prev.termId !== next.termId) {
					setHighlightedTermRequest((curr) => ({
						termId: next.termId as string,
						nonce: (curr?.nonce ?? 0) + 1,
					}));
				}
			} else {
				setHighlightedTermRequest(null);
			}
		},
		[routeCtx, syncUrl],
	);

	useEffect(() => {
		const onPopState = () => {
			const prev = routeRef.current;
			const next = parseRouteFromSearch(window.location.search, routeCtx);
			setRoute(next);

			if (next.view === "map" && next.nodeId) {
				if (shouldFocusOnRouteChange(prev, next)) {
					setFocusRequest((curr) => ({
						nodeId: next.nodeId as string,
						nonce: (curr?.nonce ?? 0) + 1,
					}));
				}
			} else {
				setFocusRequest(null);
			}

			if (next.view === "glossary" && next.termId) {
				setHighlightedTermRequest((curr) => ({
					termId: next.termId as string,
					nonce: (curr?.nonce ?? 0) + 1,
				}));
			} else {
				setHighlightedTermRequest(null);
			}
		};
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, [routeCtx]);

	const openDocument = useCallback(
		(docId: string, tab: DrawerTab = "doc") => {
			if (!routeCtx.docById.has(docId)) return;
			navigate({ view: "map", nodeId: docId, tab }, { forceFocus: true });
		},
		[navigate, routeCtx],
	);

	const openGlossaryTerm = useCallback(
		(termId: string) => {
			if (!routeCtx.glossaryIds.has(termId)) return;
			navigate({ view: "glossary", termId }, { forceTermJump: true });
		},
		[navigate, routeCtx],
	);

	const handleSelectMapNode = useCallback(
		(node: MapNode) => {
			if (!node.docId) return;
			openDocument(node.docId, "doc");
		},
		[openDocument],
	);

	const handleCloseDrawer = useCallback(() => {
		navigate({ view: routeRef.current.view, nodeId: null, tab: "doc" });
	}, [navigate]);

	const handleChangeView = useCallback(
		(nextView: AppViewMode) => {
			navigate({ view: nextView, nodeId: null, tab: "doc", termId: null });
		},
		[navigate],
	);

	const handleChangeTab = useCallback(
		(nextTab: DrawerTab) => {
			navigate({ view: routeRef.current.view, nodeId: routeRef.current.nodeId, tab: nextTab });
		},
		[navigate],
	);

	const activeDoc = route.nodeId ? (routeCtx.docById.get(route.nodeId) ?? null) : null;

	return (
		<div className="app-shell">
			<TopBar
				viewMode={route.view}
				documents={bundle.documents}
				glossary={glossary}
				resumeDocId={resumeDoc?.id ?? null}
				onChangeView={handleChangeView}
				onSelectSearchResult={openDocument}
				onSelectGlossaryTerm={openGlossaryTerm}
				onOpenResume={() => {
					if (resumeDoc) openDocument(resumeDoc.id, "doc");
				}}
			/>

			<main className="app-main">
				{route.view === "map" ? (
					<div className="map-stage">
						<MindmapCanvas
							nodes={bundle.nodes}
							edges={bundle.edges}
							selectedNodeId={route.nodeId}
							focusRequest={focusRequest}
							hasOpenDrawer={Boolean(activeDoc)}
							onSelectNode={handleSelectMapNode}
							onClearSelection={handleCloseDrawer}
						/>
						{activeDoc && (
							<DocumentDrawer
								key={activeDoc.id}
								document={activeDoc}
								category={categoryById.get(activeDoc.category)}
								allDocuments={bundle.documents}
								activeTab={route.tab}
								onChangeTab={handleChangeTab}
								onNavigateToDoc={(id) => openDocument(id, "doc")}
								onClose={handleCloseDrawer}
							/>
						)}
					</div>
				) : route.view === "glossary" ? (
					<GlossaryView
						entries={glossary}
						categories={bundle.categories}
						documents={bundle.documents}
						highlightedTermRequest={highlightedTermRequest}
						onOpenDocument={openDocument}
					/>
				) : (
					<IndexView
						mode={route.view}
						categories={bundle.categories}
						documents={bundle.documents}
						onOpenDocument={openDocument}
					/>
				)}
			</main>

			<GlossaryTooltipHost
				glossary={glossary}
				categories={bundle.categories}
				documents={bundle.documents}
				resetKey={`${route.view}:${route.nodeId ?? ""}:${route.tab}`}
				onOpenGlossaryTerm={openGlossaryTerm}
				onOpenDocument={openDocument}
			/>
		</div>
	);
}
