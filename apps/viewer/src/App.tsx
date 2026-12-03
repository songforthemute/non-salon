import { useCallback, useEffect, useMemo, useState } from "react";
import { DocumentDrawer, type DrawerTab } from "@/components/DocumentDrawer";
import { GlossaryTooltipHost } from "@/components/GlossaryTooltipHost";
import { GlossaryView } from "@/components/GlossaryView";
import { IndexView } from "@/components/IndexView";
import { MindmapCanvas } from "@/components/MindmapCanvas";
import { type AppViewMode, TopBar } from "@/components/TopBar";
import rawBundle from "@/generated/content.json";
import type { MapNode, StudyBundle } from "@/types";

const bundle = rawBundle as StudyBundle;

function readStateFromUrl(): {
	view: AppViewMode;
	nodeId: string | null;
	tab: DrawerTab;
	termId: string | null;
} {
	const params = new URLSearchParams(window.location.search);
	const rawView = params.get("view");
	const view: AppViewMode =
		rawView === "index" || rawView === "qa" || rawView === "glossary" ? rawView : "map";
	const nodeId = view === "map" ? params.get("node") : null;
	const tab: DrawerTab = view === "map" && params.get("tab") === "qa" ? "qa" : "doc";
	const termId = view === "glossary" ? params.get("term") : null;
	return { view, nodeId, tab, termId };
}

function writeStateToUrl(
	view: AppViewMode,
	nodeId: string | null,
	tab: DrawerTab,
	termId: string | null = null,
) {
	const params = new URLSearchParams();
	if (view !== "map") params.set("view", view);
	if (view === "map" && nodeId) {
		params.set("node", nodeId);
		if (tab === "qa") params.set("tab", "qa");
	}
	if (view === "glossary" && termId) {
		params.set("term", termId);
	}
	const query = params.toString();
	const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
	if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
		window.history.pushState(null, "", nextUrl);
	}
}

export function App() {
	const initial = useMemo(() => readStateFromUrl(), []);
	const [viewMode, setViewMode] = useState<AppViewMode>(initial.view);
	const [selectedDocId, setSelectedDocId] = useState<string | null>(initial.nodeId);
	const [drawerTab, setDrawerTab] = useState<DrawerTab>(initial.tab);
	const [highlightedTermRequest, setHighlightedTermRequest] = useState<{
		termId: string;
		nonce: number;
	} | null>(initial.termId ? { termId: initial.termId, nonce: 1 } : null);
	const [focusRequest, setFocusRequest] = useState<{ nodeId: string; nonce: number } | null>(
		initial.nodeId ? { nodeId: initial.nodeId, nonce: 1 } : null,
	);

	const docById = useMemo(() => new Map(bundle.documents.map((doc) => [doc.id, doc])), []);
	const categoryById = useMemo(() => new Map(bundle.categories.map((cat) => [cat.id, cat])), []);
	const resumeDoc = useMemo(
		() => bundle.documents.find((doc) => doc.type === "resume") ?? null,
		[],
	);

	useEffect(() => {
		const onPopState = () => {
			const state = readStateFromUrl();
			setViewMode(state.view);
			setSelectedDocId(state.nodeId);
			setDrawerTab(state.tab);
			setHighlightedTermRequest((prev) =>
				state.termId ? { termId: state.termId, nonce: (prev?.nonce ?? 0) + 1 } : null,
			);
			if (state.nodeId) {
				setFocusRequest((prev) => ({
					nodeId: state.nodeId as string,
					nonce: (prev?.nonce ?? 0) + 1,
				}));
			} else {
				setFocusRequest(null);
			}
		};
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, []);

	const openDocument = useCallback((docId: string, tab: DrawerTab = "doc") => {
		setViewMode("map");
		setSelectedDocId(docId);
		setDrawerTab(tab);
		setHighlightedTermRequest(null);
		setFocusRequest((prev) => ({ nodeId: docId, nonce: (prev?.nonce ?? 0) + 1 }));
		writeStateToUrl("map", docId, tab);
	}, []);

	const openGlossaryTerm = useCallback((termId: string) => {
		setViewMode("glossary");
		setSelectedDocId(null);
		setDrawerTab("doc");
		setFocusRequest(null);
		setHighlightedTermRequest((prev) => ({ termId, nonce: (prev?.nonce ?? 0) + 1 }));
		writeStateToUrl("glossary", null, "doc", termId);
	}, []);

	const handleSelectMapNode = useCallback(
		(node: MapNode) => {
			if (!node.docId) return;
			openDocument(node.docId, "doc");
		},
		[openDocument],
	);

	const handleCloseDrawer = useCallback(() => {
		setSelectedDocId(null);
		setDrawerTab("doc");
		setFocusRequest(null);
		writeStateToUrl(viewMode, null, "doc");
	}, [viewMode]);

	const handleChangeView = useCallback((nextView: AppViewMode) => {
		setViewMode(nextView);
		setSelectedDocId(null);
		setDrawerTab("doc");
		setFocusRequest(null);
		setHighlightedTermRequest(null);
		writeStateToUrl(nextView, null, "doc");
	}, []);

	const handleChangeTab = useCallback(
		(nextTab: DrawerTab) => {
			setDrawerTab(nextTab);
			writeStateToUrl(viewMode, selectedDocId, nextTab);
		},
		[viewMode, selectedDocId],
	);

	const activeDoc = selectedDocId ? (docById.get(selectedDocId) ?? null) : null;
	const glossary = bundle.glossary ?? [];

	return (
		<div className="app-shell">
			<TopBar
				viewMode={viewMode}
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
				{viewMode === "map" ? (
					<div className="map-stage">
						<MindmapCanvas
							nodes={bundle.nodes}
							edges={bundle.edges}
							selectedNodeId={selectedDocId}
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
								activeTab={drawerTab}
								onChangeTab={handleChangeTab}
								onNavigateToDoc={(id) => openDocument(id, "doc")}
								onClose={handleCloseDrawer}
							/>
						)}
					</div>
				) : viewMode === "glossary" ? (
					<GlossaryView
						entries={glossary}
						categories={bundle.categories}
						documents={bundle.documents}
						highlightedTermRequest={highlightedTermRequest}
						onOpenDocument={openDocument}
					/>
				) : (
					<IndexView
						mode={viewMode}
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
				resetKey={`${viewMode}:${selectedDocId ?? ""}:${drawerTab}`}
				onOpenGlossaryTerm={openGlossaryTerm}
				onOpenDocument={openDocument}
			/>
		</div>
	);
}
