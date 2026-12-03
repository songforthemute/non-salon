import type { MapNode } from "@/types";

export type Point = { x: number; y: number };
export type Camera = { x: number; y: number; scale: number };
export type ViewportSize = { width: number; height: number };

export type MapBounds = {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	width: number;
	height: number;
	centerX: number;
	centerY: number;
};

export const BASE_MIN_SCALE = 0.35;
export const ABSOLUTE_MIN_SCALE = 0.08;
export const MAX_SCALE = 2.2;
const MIN_UNOBSCURED_WIDTH = 140;

export function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export function computeMapBounds(nodes: readonly MapNode[]): MapBounds | null {
	if (nodes.length === 0) return null;

	let minX = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const node of nodes) {
		minX = Math.min(minX, node.x - 110);
		maxX = Math.max(maxX, node.x + 110);
		minY = Math.min(minY, node.y - 45);
		maxY = Math.max(maxY, node.y + 45);
	}

	return {
		minX,
		maxX,
		minY,
		maxY,
		width: Math.max(300, maxX - minX),
		height: Math.max(300, maxY - minY),
		centerX: (minX + maxX) / 2,
		centerY: (minY + maxY) / 2,
	};
}

export function computeVisibleCanvasArea(
	viewport: ViewportSize,
	drawerWidth: number,
): { width: number; centerX: number } {
	const unobscuredWidth = viewport.width - drawerWidth;
	if (drawerWidth > 0 && unobscuredWidth >= MIN_UNOBSCURED_WIDTH) {
		return { width: unobscuredWidth, centerX: unobscuredWidth / 2 };
	}
	return { width: viewport.width, centerX: viewport.width / 2 };
}

export function computeFitCamera(
	nodes: readonly MapNode[],
	viewport: ViewportSize,
	drawerWidth = 0,
): { camera: Camera; minScale: number } | null {
	if (viewport.width <= 0 || viewport.height <= 0) return null;
	const bounds = computeMapBounds(nodes);
	if (!bounds) return null;

	const visible = computeVisibleCanvasArea(viewport, drawerWidth);
	const padding = Math.min(
		72,
		Math.max(16, Math.round(Math.min(visible.width, viewport.height) * 0.08)),
	);
	const availWidth = Math.max(1, visible.width - padding * 2);
	const availHeight = Math.max(1, viewport.height - padding * 2);

	const rawScale = Math.min(availWidth / bounds.width, availHeight / bounds.height);
	const scale = clamp(rawScale, ABSOLUTE_MIN_SCALE, 1.05);
	const minScale = Math.min(BASE_MIN_SCALE, scale);

	return {
		camera: {
			scale,
			x: visible.centerX - bounds.centerX * scale,
			y: viewport.height / 2 - bounds.centerY * scale,
		},
		minScale,
	};
}

export function computeFocusCamera(
	node: MapNode,
	currentScale: number,
	viewport: ViewportSize,
	drawerWidth: number,
	minScale: number,
): Camera | null {
	if (viewport.width <= 0 || viewport.height <= 0) return null;
	const visible = computeVisibleCanvasArea(viewport, drawerWidth);
	const targetScale =
		node.kind === "root"
			? Math.max(minScale, 0.85)
			: clamp(Math.max(currentScale, 1), Math.max(minScale, 0.9), 1.25);

	return {
		scale: targetScale,
		x: visible.centerX - node.x * targetScale,
		y: viewport.height / 2 - node.y * targetScale,
	};
}

export function computeZoomCamera(
	prev: Camera,
	factor: number,
	anchor: Point,
	minScale: number,
): Camera {
	const nextScale = clamp(prev.scale * factor, minScale, MAX_SCALE);
	const worldX = (anchor.x - prev.x) / prev.scale;
	const worldY = (anchor.y - prev.y) / prev.scale;
	return {
		scale: nextScale,
		x: anchor.x - worldX * nextScale,
		y: anchor.y - worldY * nextScale,
	};
}
