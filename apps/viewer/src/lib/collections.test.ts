import { describe, expect, it } from "vitest";
import { countByCategory, deterministicShuffle, toggleSetItem } from "./collections";

describe("collections helpers", () => {
	it("toggles set membership immutably", () => {
		const initial = new Set(["a", "b"]);
		const added = toggleSetItem(initial, "c");
		const removed = toggleSetItem(added, "a");

		expect([...initial]).toEqual(["a", "b"]);
		expect([...added]).toEqual(["a", "b", "c"]);
		expect([...removed]).toEqual(["b", "c"]);
	});

	it("counts items by category", () => {
		const counts = countByCategory([
			{ category: "react" },
			{ category: "browser" },
			{ category: "react" },
		]);

		expect(counts.get("react")).toBe(2);
		expect(counts.get("browser")).toBe(1);
		expect(counts.get("network")).toBeUndefined();
	});

	it("shuffles deterministically for positive seeds without mutating input", () => {
		const input = [1, 2, 3, 4, 5, 6, 7, 8];
		expect(deterministicShuffle(input, 0)).toEqual(input);

		const runA = deterministicShuffle(input, 3);
		const runB = deterministicShuffle(input, 3);
		const runC = deterministicShuffle(input, 4);

		expect(runA).toEqual(runB);
		expect([...runA].sort((a, b) => a - b)).toEqual(input);
		expect(runA).not.toEqual(runC);
		expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
	});
});
