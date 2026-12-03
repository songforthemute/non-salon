import type { DrawerTab } from "@/components/DocumentDrawer";
import type { AppViewMode } from "@/components/TopBar";
import type { GlossaryEntry, StudyDocument } from "@/types";

export type ViewerRoute = {
	view: AppViewMode;
	nodeId: string | null;
	tab: DrawerTab;
	termId: string | null;
};

export type RouteValidationContext = {
	docById: ReadonlyMap<string, StudyDocument>;
	glossaryIds: ReadonlySet<string>;
};

export function createRouteValidationContext(
	documents: readonly StudyDocument[],
	glossary: readonly GlossaryEntry[],
): RouteValidationContext {
	return {
		docById: new Map(documents.map((doc) => [doc.id, doc])),
		glossaryIds: new Set(glossary.map((entry) => entry.id)),
	};
}

export function normalizeRoute(
	raw: Partial<ViewerRoute>,
	ctx: RouteValidationContext,
): ViewerRoute {
	const view: AppViewMode =
		raw.view === "index" || raw.view === "qa" || raw.view === "glossary" ? raw.view : "map";

	if (view === "map") {
		const candidateNode = raw.nodeId && ctx.docById.has(raw.nodeId) ? raw.nodeId : null;
		const doc = candidateNode ? ctx.docById.get(candidateNode) : undefined;
		const tab: DrawerTab =
			candidateNode && raw.tab === "qa" && (doc?.questions.length ?? 0) > 0 ? "qa" : "doc";
		return { view: "map", nodeId: candidateNode, tab, termId: null };
	}

	if (view === "glossary") {
		const candidateTerm = raw.termId && ctx.glossaryIds.has(raw.termId) ? raw.termId : null;
		return { view: "glossary", nodeId: null, tab: "doc", termId: candidateTerm };
	}

	return { view, nodeId: null, tab: "doc", termId: null };
}

export function parseRouteFromSearch(search: string, ctx: RouteValidationContext): ViewerRoute {
	const params = new URLSearchParams(search);
	const rawView = params.get("view");
	const view: AppViewMode =
		rawView === "index" || rawView === "qa" || rawView === "glossary" ? rawView : "map";

	return normalizeRoute(
		{
			view,
			nodeId: params.get("node"),
			tab: params.get("tab") === "qa" ? "qa" : "doc",
			termId: params.get("term"),
		},
		ctx,
	);
}

export function serializeRouteToSearch(route: ViewerRoute, ctx: RouteValidationContext): string {
	const normalized = normalizeRoute(route, ctx);
	const params = new URLSearchParams();
	if (normalized.view !== "map") params.set("view", normalized.view);
	if (normalized.view === "map" && normalized.nodeId) {
		params.set("node", normalized.nodeId);
		if (normalized.tab === "qa") params.set("tab", "qa");
	}
	if (normalized.view === "glossary" && normalized.termId) {
		params.set("term", normalized.termId);
	}
	const query = params.toString();
	return query ? `?${query}` : "";
}

/**
 * Focus the mindmap camera only when entering a map document or switching to a
 * different document. Switching doc/qa tabs on the same document should not pan.
 */
export function shouldFocusOnRouteChange(prev: ViewerRoute, next: ViewerRoute): boolean {
	if (next.view !== "map" || !next.nodeId) return false;
	return prev.view !== "map" || prev.nodeId !== next.nodeId;
}
