import { describe, expect, it } from "vitest";
import type { MapNode } from "@/types";
import { BASE_MIN_SCALE, computeFitCamera, computeFocusCamera, computeZoomCamera } from "./camera";

function makeNode(id: string, x: number, y: number, kind: MapNode["kind"] = "keyword"): MapNode {
	return {
		id,
		kind,
		label: id,
		categoryId: kind === "root" ? null : "cs",
		color: "sky",
		x,
		y,
		depth: kind === "root" ? 0 : 2,
		docId: kind === "keyword" ? id : null,
		questionCount: 0,
		childCount: 0,
	};
}

describe("camera calculations", () => {
	it("fits a wide map inside a 375px mobile viewport and lowers minScale accordingly", () => {
		const nodes: MapNode[] = [
			makeNode("__root__", 0, 0, "root"),
			makeNode("left", -715, 0),
			makeNode("right", 714, 0),
			makeNode("top", 0, -560),
			makeNode("bottom", 0, 560),
		];
		const viewport = { width: 375, height: 667 };
		const fit = computeFitCamera(nodes, viewport, 0);

		expect(fit).not.toBeNull();
		if (!fit) return;

		expect(fit.camera.scale).toBeLessThan(BASE_MIN_SCALE);
		expect(fit.minScale).toBe(fit.camera.scale);

		for (const node of nodes) {
			const screenLeft = fit.camera.x + (node.x - 110) * fit.camera.scale;
			const screenRight = fit.camera.x + (node.x + 110) * fit.camera.scale;
			const screenTop = fit.camera.y + (node.y - 45) * fit.camera.scale;
			const screenBottom = fit.camera.y + (node.y + 45) * fit.camera.scale;
			expect(screenLeft).toBeGreaterThanOrEqual(0);
			expect(screenRight).toBeLessThanOrEqual(viewport.width);
			expect(screenTop).toBeGreaterThanOrEqual(0);
			expect(screenBottom).toBeLessThanOrEqual(viewport.height);
		}
	});

	it("centers fit and focus cameras within the unobscured area beside an open drawer", () => {
		const node = makeNode("fiber", 300, -120);
		const viewport = { width: 1280, height: 800 };
		const drawerWidth = 540;

		const focused = computeFocusCamera(node, 1, viewport, drawerWidth, BASE_MIN_SCALE);
		expect(focused).not.toBeNull();
		if (!focused) return;

		const screenX = focused.x + node.x * focused.scale;
		expect(screenX).toBeCloseTo((1280 - 540) / 2, 3);

		const tabletFocused = computeFocusCamera(
			node,
			1,
			{ width: 800, height: 700 },
			540,
			BASE_MIN_SCALE,
		);
		expect(tabletFocused).not.toBeNull();
		if (!tabletFocused) return;
		const tabletScreenX = tabletFocused.x + node.x * tabletFocused.scale;
		expect(tabletScreenX).toBeCloseTo((800 - 540) / 2, 3);
	});

	it("respects dynamic minScale below BASE_MIN_SCALE when zooming without snapping up", () => {
		const prev = { x: 100, y: 200, scale: 0.2 };
		const zoomedOut = computeZoomCamera(prev, 0.8, { x: 180, y: 300 }, 0.19);
		expect(zoomedOut.scale).toBeCloseTo(0.19, 5);

		const zoomedIn = computeZoomCamera(prev, 1.1, { x: 180, y: 300 }, 0.19);
		expect(zoomedIn.scale).toBeCloseTo(0.22, 5);
	});
});
