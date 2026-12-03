import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	BASE_MIN_SCALE,
	type Camera,
	clamp,
	computeFitCamera,
	computeFocusCamera,
	computeZoomCamera,
	MAX_SCALE,
	type Point,
} from "@/lib/camera";
import { getConnectedNodeIds, ROOT_NODE_ID } from "@/lib/layout";
import type { MapEdge, MapNode } from "@/types";

interface MindmapCanvasProps {
	nodes: MapNode[];
	edges: MapEdge[];
	selectedNodeId: string | null;
	focusRequest: { nodeId: string; nonce: number } | null;
	hasOpenDrawer: boolean;
	onSelectNode: (node: MapNode) => void;
	onClearSelection: () => void;
}

const DRAG_THRESHOLD_PX = 6;

function measureDrawerWidth(container: HTMLElement, drawerOpen: boolean): number {
	if (!drawerOpen) return 0;
	const rect = container.getBoundingClientRect();
	return (
		container.parentElement?.querySelector<HTMLElement>(".doc-drawer")?.getBoundingClientRect()
			.width ?? Math.min(540, rect.width)
	);
}

function buildEdgePath(source: MapNode, target: MapNode, kind: MapEdge["kind"]): string {
	const dx = target.x - source.x;
	const dy = target.y - source.y;
	if (kind === "tree") {
		const cx1 = source.x + dx * 0.45;
		const cy1 = source.y + dy * 0.15;
		const cx2 = source.x + dx * 0.55;
		const cy2 = target.y - dy * 0.15;
		return `M ${source.x} ${source.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${target.x} ${target.y}`;
	}

	// Gentle perpendicular bend for cross-links so related edges stand apart from tree edges.
	const midX = (source.x + target.x) / 2;
	const midY = (source.y + target.y) / 2;
	const dist = Math.hypot(dx, dy) || 1;
	const bend = Math.min(110, dist * 0.16);
	const nx = -dy / dist;
	const ny = dx / dist;
	return `M ${source.x} ${source.y} Q ${midX + nx * bend} ${midY + ny * bend}, ${target.x} ${target.y}`;
}

export function MindmapCanvas({
	nodes,
	edges,
	selectedNodeId,
	focusRequest,
	hasOpenDrawer,
	onSelectNode,
	onClearSelection,
}: MindmapCanvasProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 0.85 });
	const [isTransitioning, setIsTransitioning] = useState(false);
	const [isDragging, setIsDragging] = useState(false);
	const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

	const pointersRef = useRef<Map<number, Point>>(new Map());
	const dragStartRef = useRef<{
		pointerId: number;
		start: Point;
		cameraStart: Point;
		moved: boolean;
	} | null>(null);
	const pinchStartRef = useRef<{
		distance: number;
		scale: number;
		worldCenter: Point;
	} | null>(null);
	const cameraRef = useRef<Camera>(camera);
	cameraRef.current = camera;
	const minScaleRef = useRef(BASE_MIN_SCALE);
	const hasUserInteractedRef = useRef(false);
	const hasOpenDrawerRef = useRef(hasOpenDrawer);
	hasOpenDrawerRef.current = hasOpenDrawer;
	const selectedNodeIdRef = useRef(selectedNodeId);
	selectedNodeIdRef.current = selectedNodeId;
	const wasPinchingRef = useRef(false);
	const suppressClickRef = useRef(false);

	const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

	const activeNodeId = hoveredNodeId ?? selectedNodeId;
	const connectedIds = useMemo(
		() => (activeNodeId ? getConnectedNodeIds(activeNodeId, edges) : null),
		[activeNodeId, edges],
	);

	const fitToView = useCallback(
		(animate = true, respectDrawer = false) => {
			const container = containerRef.current;
			if (!container || nodes.length === 0) return;

			const { width, height } = container.getBoundingClientRect();
			const drawerWidth = respectDrawer
				? measureDrawerWidth(container, hasOpenDrawerRef.current)
				: 0;
			const fit = computeFitCamera(nodes, { width, height }, drawerWidth);
			if (!fit) return;

			minScaleRef.current = fit.minScale;
			setIsTransitioning(animate);
			setCamera(fit.camera);
		},
		[nodes],
	);

	const focusNode = useCallback(
		(nodeId: string, drawerOpen: boolean, animate = true) => {
			const container = containerRef.current;
			const node = nodeById.get(nodeId);
			if (!container || !node) return;
			const { width, height } = container.getBoundingClientRect();
			const drawerWidth = measureDrawerWidth(container, drawerOpen);
			const next = computeFocusCamera(
				node,
				cameraRef.current.scale,
				{ width, height },
				drawerWidth,
				minScaleRef.current,
			);
			if (!next) return;

			setIsTransitioning(animate);
			setCamera(next);
		},
		[nodeById],
	);

	// Initial fit on mount and keep bounds/minScale synchronized across viewport resizes.
	useEffect(() => {
		fitToView(false);

		const container = containerRef.current;
		if (!container || typeof ResizeObserver === "undefined") return;

		const observer = new ResizeObserver(() => {
			const { width, height } = container.getBoundingClientRect();
			const drawerWidth = measureDrawerWidth(container, hasOpenDrawerRef.current);
			const fit = computeFitCamera(nodes, { width, height }, drawerWidth);
			if (!fit) return;
			minScaleRef.current = fit.minScale;

			if (!hasUserInteractedRef.current) {
				if (selectedNodeIdRef.current) {
					focusNode(selectedNodeIdRef.current, hasOpenDrawerRef.current, false);
				} else {
					setIsTransitioning(false);
					setCamera(fit.camera);
				}
			}
		});
		observer.observe(container);
		return () => observer.disconnect();
	}, [fitToView, focusNode, nodes]);

	// Focus requested node when search/chip/click triggers focus.
	useEffect(() => {
		if (!focusRequest) return;
		hasUserInteractedRef.current = false;
		focusNode(focusRequest.nodeId, hasOpenDrawerRef.current, true);
	}, [focusRequest, focusNode]);

	const zoomAt = useCallback((factor: number, clientPoint?: Point) => {
		const container = containerRef.current;
		if (!container) return;
		const rect = container.getBoundingClientRect();
		const anchor: Point = {
			x: clientPoint ? clientPoint.x - rect.left : rect.width / 2,
			y: clientPoint ? clientPoint.y - rect.top : rect.height / 2,
		};

		hasUserInteractedRef.current = true;
		setIsTransitioning(!clientPoint);
		setCamera((prev) => computeZoomCamera(prev, factor, anchor, minScaleRef.current));
	}, []);

	// Non-passive wheel listener so trackpad pinch & wheel zoom smoothly without page scroll.
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		const handleWheel = (event: WheelEvent) => {
			event.preventDefault();
			const intensity = event.ctrlKey ? 0.01 : 0.0018;
			const factor = Math.exp(-event.deltaY * intensity);
			zoomAt(factor, { x: event.clientX, y: event.clientY });
		};

		container.addEventListener("wheel", handleWheel, { passive: false });
		return () => container.removeEventListener("wheel", handleWheel);
	}, [zoomAt]);

	const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 && event.pointerType === "mouse") return;
		// Allow clicks on toolbar buttons without starting canvas pan.
		if ((event.target as Element).closest("[data-canvas-controls]")) return;

		setIsTransitioning(false);
		const container = containerRef.current;
		if (!container) return;

		pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

		if (pointersRef.current.size === 2) {
			wasPinchingRef.current = true;
			hasUserInteractedRef.current = true;
			const [p1, p2] = [...pointersRef.current.values()];
			const rect = container.getBoundingClientRect();
			const midX = (p1.x + p2.x) / 2 - rect.left;
			const midY = (p1.y + p2.y) / 2 - rect.top;
			const current = cameraRef.current;
			pinchStartRef.current = {
				distance: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
				scale: current.scale,
				worldCenter: {
					x: (midX - current.x) / current.scale,
					y: (midY - current.y) / current.scale,
				},
			};
			dragStartRef.current = null;
			return;
		}

		dragStartRef.current = {
			pointerId: event.pointerId,
			start: { x: event.clientX, y: event.clientY },
			cameraStart: { x: cameraRef.current.x, y: cameraRef.current.y },
			moved: false,
		};
	};

	const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!pointersRef.current.has(event.pointerId)) return;
		pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

		const container = containerRef.current;
		if (!container) return;

		if (pointersRef.current.size === 2 && pinchStartRef.current) {
			const [p1, p2] = [...pointersRef.current.values()];
			const rect = container.getBoundingClientRect();
			const midX = (p1.x + p2.x) / 2 - rect.left;
			const midY = (p1.y + p2.y) / 2 - rect.top;
			const distance = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
			const nextScale = clamp(
				(pinchStartRef.current.scale * distance) / pinchStartRef.current.distance,
				minScaleRef.current,
				MAX_SCALE,
			);
			setCamera({
				scale: nextScale,
				x: midX - pinchStartRef.current.worldCenter.x * nextScale,
				y: midY - pinchStartRef.current.worldCenter.y * nextScale,
			});
			return;
		}

		const drag = dragStartRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		const dx = event.clientX - drag.start.x;
		const dy = event.clientY - drag.start.y;
		if (!drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
			drag.moved = true;
			hasUserInteractedRef.current = true;
			setIsDragging(true);
			container.setPointerCapture(event.pointerId);
		}
		if (drag.moved) {
			setCamera((prev) => ({
				...prev,
				x: drag.cameraStart.x + dx,
				y: drag.cameraStart.y + dy,
			}));
		}
	};

	const endPointer = (event: React.PointerEvent<HTMLDivElement>, isCancel = false) => {
		const drag = dragStartRef.current;
		const wasDrag = drag?.pointerId === event.pointerId && drag.moved;
		const wasPinching = wasPinchingRef.current;

		if (wasDrag) {
			suppressClickRef.current = true;
			window.requestAnimationFrame(() => {
				suppressClickRef.current = false;
			});
		}

		pointersRef.current.delete(event.pointerId);
		if (pointersRef.current.size < 2) {
			pinchStartRef.current = null;
		}
		if (pointersRef.current.size === 0) {
			wasPinchingRef.current = false;
		}
		if (drag?.pointerId === event.pointerId) {
			dragStartRef.current = null;
			setIsDragging(false);
		}
		if (containerRef.current?.hasPointerCapture(event.pointerId)) {
			containerRef.current.releasePointerCapture(event.pointerId);
		}

		if (!isCancel && !wasDrag && !wasPinching && event.target === containerRef.current) {
			onClearSelection();
		}
	};

	const gridSize = 28 * camera.scale;

	return (
		<div
			ref={containerRef}
			className={`mindmap-canvas ${isDragging ? "is-dragging" : ""}`}
			style={{
				backgroundPosition: `${camera.x}px ${camera.y}px`,
				backgroundSize: `${gridSize}px ${gridSize}px`,
			}}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={(event) => endPointer(event, false)}
			onPointerCancel={(event) => endPointer(event, true)}
		>
			<div
				className={`mindmap-world ${isTransitioning ? "is-transitioning" : ""}`}
				style={{
					transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
				}}
			>
				<svg className="mindmap-edges" aria-hidden="true">
					{edges.map((edge) => {
						const source = nodeById.get(edge.source);
						const target = nodeById.get(edge.target);
						if (!source || !target) return null;

						const isHighlighted =
							activeNodeId !== null &&
							(edge.source === activeNodeId || edge.target === activeNodeId);
						const isDimmed = activeNodeId !== null && !isHighlighted;
						const accent = target.color !== "slate" ? target.color : source.color;

						return (
							<path
								key={edge.id}
								d={buildEdgePath(source, target, edge.kind)}
								className={`edge edge-${edge.kind} accent-${accent} ${isHighlighted ? "is-highlighted" : ""} ${isDimmed ? "is-dimmed" : ""}`}
							/>
						);
					})}
				</svg>

				<div className="mindmap-nodes">
					{nodes.map((node) => {
						const isSelected = selectedNodeId === node.id;
						const isConnected = connectedIds ? connectedIds.has(node.id) : true;
						const isDimmed = activeNodeId !== null && !isConnected;

						return (
							<button
								key={node.id}
								type="button"
								className={`map-node map-node-${node.kind} accent-${node.color} ${isSelected ? "is-selected" : ""} ${isDimmed ? "is-dimmed" : ""}`}
								style={{
									transform: `translate3d(${node.x}px, ${node.y}px, 0) translate(-50%, -50%)`,
								}}
								aria-pressed={node.kind === "keyword" ? isSelected : undefined}
								onMouseEnter={() => setHoveredNodeId(node.id)}
								onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
								onFocus={() => setHoveredNodeId(node.id)}
								onBlur={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
								onClick={(event) => {
									event.stopPropagation();
									if (suppressClickRef.current) return;
									if (node.kind === "root") {
										hasUserInteractedRef.current = false;
										fitToView(true, true);
										return;
									}
									if (node.kind === "category") {
										focusNode(node.id, hasOpenDrawerRef.current, true);
										return;
									}
									onSelectNode(node);
								}}
							>
								<span className="map-node-label">{node.label}</span>
								{node.kind === "root" && node.subtitle && (
									<span className="map-node-sub">{node.subtitle}</span>
								)}
								{node.kind === "category" && (
									<span className="map-node-meta">{node.childCount} topics</span>
								)}
								{node.kind === "keyword" && (
									<span className="map-node-badges">
										{node.docType === "resume" && <span className="node-badge">Resume</span>}
										{node.questionCount > 0 && (
											<span className="node-badge">{node.questionCount} Q&amp;A</span>
										)}
									</span>
								)}
							</button>
						);
					})}
				</div>
			</div>

			<div className="canvas-controls" data-canvas-controls>
				<fieldset className="zoom-group">
					<legend className="visually-hidden">Canvas zoom</legend>
					<button type="button" onClick={() => zoomAt(0.8)} aria-label="Zoom out">
						−
					</button>
					<span className="zoom-readout">{Math.round(camera.scale * 100)}%</span>
					<button type="button" onClick={() => zoomAt(1.25)} aria-label="Zoom in">
						+
					</button>
					<button
						type="button"
						onClick={() => {
							hasUserInteractedRef.current = false;
							fitToView(true, true);
						}}
						className="fit-btn"
					>
						Fit
					</button>
					<button
						type="button"
						onClick={() => focusNode(ROOT_NODE_ID, hasOpenDrawerRef.current, true)}
						className="fit-btn"
					>
						Center
					</button>
				</fieldset>
				<div className="canvas-legend" aria-hidden="true">
					<span className="legend-item">
						<span className="legend-line legend-tree" />
						트리
					</span>
					<span className="legend-item">
						<span className="legend-line legend-related" />
						연관 키워드
					</span>
				</div>
			</div>
		</div>
	);
}
