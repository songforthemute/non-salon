import type {
	AccentColor,
	CategoryMeta,
	GlossaryEntry,
	MapEdge,
	MapNode,
	StudyDocument,
} from "@/types";

export const ROOT_NODE_ID = "__root__";
const CATEGORY_RADIUS = 300;
const BASE_LEVEL_STEP = 280;
const MIN_ARC_SPACING = 175;

const DEFAULT_COLORS: AccentColor[] = ["sky", "amber", "violet", "emerald", "rose"];

type TreeItem = {
	doc: StudyDocument;
	children: TreeItem[];
	leafWeight: number;
};

function computeLeafWeight(item: TreeItem): number {
	if (item.children.length === 0) {
		item.leafWeight = 1;
		return 1;
	}
	const sum = item.children.reduce((acc, child) => acc + computeLeafWeight(child), 0);
	item.leafWeight = Math.max(1, sum);
	return item.leafWeight;
}

function buildCategoryTrees(docs: StudyDocument[], categoryId: string): TreeItem[] {
	const inCategory = docs.filter((doc) => doc.category === categoryId);
	const byId = new Map<string, TreeItem>();
	for (const doc of inCategory) {
		byId.set(doc.id, { doc, children: [], leafWeight: 1 });
	}

	const roots: TreeItem[] = [];
	for (const item of byId.values()) {
		const parentId = item.doc.parent;
		if (parentId && parentId !== item.doc.id && byId.has(parentId)) {
			// Guard against cycles by walking up parent chain.
			let cursor: string | null = parentId;
			let hasCycle = false;
			const visited = new Set<string>([item.doc.id]);
			while (cursor) {
				if (visited.has(cursor)) {
					hasCycle = true;
					break;
				}
				visited.add(cursor);
				cursor = byId.get(cursor)?.doc.parent ?? null;
			}
			if (!hasCycle) {
				byId.get(parentId)?.children.push(item);
				continue;
			}
		}
		roots.push(item);
	}

	for (const root of roots) {
		computeLeafWeight(root);
	}
	return roots;
}

export function normalizeCategories(
	declaredCategories: CategoryMeta[],
	documents: StudyDocument[],
	glossary: GlossaryEntry[] = [],
): CategoryMeta[] {
	const categoryMap = new Map<string, CategoryMeta>();
	for (const cat of declaredCategories) {
		categoryMap.set(cat.id, cat);
	}

	let nextOrder = declaredCategories.length + 1;
	const ensureCategory = (categoryId: string) => {
		if (!categoryMap.has(categoryId)) {
			categoryMap.set(categoryId, {
				id: categoryId,
				label: categoryId.charAt(0).toUpperCase() + categoryId.slice(1),
				color: DEFAULT_COLORS[(nextOrder - 1) % DEFAULT_COLORS.length],
				order: nextOrder++,
			});
		}
	};

	for (const doc of documents) {
		ensureCategory(doc.category);
	}
	for (const entry of glossary) {
		ensureCategory(entry.category);
	}

	return [...categoryMap.values()].sort(
		(a, b) => a.order - b.order || a.label.localeCompare(b.label),
	);
}

export function computeMindmapLayout(input: {
	rootTitle: string;
	rootSubtitle: string;
	categories: CategoryMeta[];
	documents: StudyDocument[];
}): { nodes: MapNode[]; edges: MapEdge[] } {
	const { rootTitle, rootSubtitle, documents } = input;
	const normalizedCategories = normalizeCategories(input.categories, documents);

	const orderedCategories = normalizedCategories.filter((cat) =>
		documents.some((doc) => doc.category === cat.id),
	);

	const nodes: MapNode[] = [
		{
			id: ROOT_NODE_ID,
			kind: "root",
			label: rootTitle,
			subtitle: rootSubtitle,
			categoryId: null,
			color: "slate",
			x: 0,
			y: 0,
			depth: 0,
			docId: null,
			questionCount: documents.reduce((acc, doc) => acc + doc.questions.length, 0),
			childCount: orderedCategories.length,
		},
	];
	const edges: MapEdge[] = [];

	const treesByCategory = orderedCategories.map((cat) => {
		const trees = buildCategoryTrees(documents, cat.id);
		const weight = Math.max(
			1.2,
			trees.reduce((acc, item) => acc + item.leafWeight, 0),
		);
		return { cat, trees, weight };
	});

	const totalWeight = treesByCategory.reduce((acc, item) => acc + item.weight, 0) || 1;
	const docIdSet = new Set(documents.map((doc) => doc.id));
	const categoryRadius = Math.max(
		CATEGORY_RADIUS,
		orderedCategories.length > 1
			? (orderedCategories.length * MIN_ARC_SPACING) / (Math.PI * 2)
			: CATEGORY_RADIUS,
	);

	// Start near top-right (-90deg offset) so categories distribute visually cleanly.
	let currentAngle = -Math.PI / 2;

	for (const { cat, trees, weight } of treesByCategory) {
		const sectorSpan = (weight / totalWeight) * Math.PI * 2;
		const midAngle = currentAngle + sectorSpan / 2;
		const categoryNodeId = `cat:${cat.id}`;
		const docsInCat = documents.filter((doc) => doc.category === cat.id);

		nodes.push({
			id: categoryNodeId,
			kind: "category",
			label: cat.label,
			categoryId: cat.id,
			color: cat.color,
			x: Math.round(Math.cos(midAngle) * categoryRadius),
			y: Math.round(Math.sin(midAngle) * categoryRadius),
			depth: 1,
			docId: null,
			questionCount: docsInCat.reduce((acc, doc) => acc + doc.questions.length, 0),
			childCount: docsInCat.length,
		});

		edges.push({
			id: `tree:${ROOT_NODE_ID}->${categoryNodeId}`,
			source: ROOT_NODE_ID,
			target: categoryNodeId,
			kind: "tree",
		});

		const placeSubtree = (
			items: TreeItem[],
			parentNodeId: string,
			depth: number,
			parentRadius: number,
			startAngle: number,
			endAngle: number,
		) => {
			const span = endAngle - startAngle;
			const subWeight = items.reduce((acc, item) => acc + item.leafWeight, 0) || 1;
			const baseRadius = parentRadius + BASE_LEVEL_STEP;
			const neededArc = items.length > 1 ? items.length * MIN_ARC_SPACING : 0;
			const radius = Math.max(baseRadius, neededArc > 0 ? neededArc / Math.max(span, 0.05) : 0);

			let cursor = startAngle;
			for (const item of items) {
				const itemSpan = (item.leafWeight / subWeight) * span;
				const angle = cursor + itemSpan / 2;
				nodes.push({
					id: item.doc.id,
					kind: "keyword",
					label: item.doc.keyword,
					subtitle: item.doc.title !== item.doc.keyword ? item.doc.title : undefined,
					categoryId: cat.id,
					color: cat.color,
					x: Math.round(Math.cos(angle) * radius),
					y: Math.round(Math.sin(angle) * radius),
					depth,
					docId: item.doc.id,
					docType: item.doc.type,
					questionCount: item.doc.questions.length,
					childCount: item.children.length,
				});
				edges.push({
					id: `tree:${parentNodeId}->${item.doc.id}`,
					source: parentNodeId,
					target: item.doc.id,
					kind: "tree",
				});
				if (item.children.length > 0) {
					placeSubtree(item.children, item.doc.id, depth + 1, radius, cursor, cursor + itemSpan);
				}
				cursor += itemSpan;
			}
		};

		// Leave small angular breathing room between neighboring category sectors.
		const padding = Math.min(0.1, sectorSpan * 0.08);
		placeSubtree(
			trees,
			categoryNodeId,
			2,
			categoryRadius,
			currentAngle + padding,
			currentAngle + sectorSpan - padding,
		);

		currentAngle += sectorSpan;
	}

	// Add deduplicated cross-link edges for `related` keywords.
	const seenRelated = new Set<string>();
	for (const doc of documents) {
		for (const targetId of doc.related) {
			if (!docIdSet.has(targetId) || targetId === doc.id) continue;
			const pairKey = [doc.id, targetId].sort().join("<->");
			if (seenRelated.has(pairKey)) continue;
			seenRelated.add(pairKey);
			edges.push({
				id: `rel:${pairKey}`,
				source: doc.id,
				target: targetId,
				kind: "related",
			});
		}
	}

	return { nodes, edges };
}

export function getConnectedNodeIds(nodeId: string, edges: MapEdge[]): Set<string> {
	const connected = new Set<string>([nodeId]);
	for (const edge of edges) {
		if (edge.source === nodeId) connected.add(edge.target);
		if (edge.target === nodeId) connected.add(edge.source);
	}
	return connected;
}
