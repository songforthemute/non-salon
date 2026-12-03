export function toggleSetItem<T>(prev: ReadonlySet<T>, value: T): Set<T> {
	const next = new Set(prev);
	if (next.has(value)) next.delete(value);
	else next.add(value);
	return next;
}

export function countByCategory<T extends { category: string }>(
	items: readonly T[],
): Map<string, number> {
	const counts = new Map<string, number>();
	for (const item of items) {
		counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
	}
	return counts;
}

/**
 * Deterministic Fisher-Yates shuffle keyed by a positive integer seed.
 * Returns a fresh copy without mutating the input array.
 */
export function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
	const copy = [...items];
	if (seed <= 0 || copy.length <= 1) return copy;

	let state = Math.abs(Math.trunc(seed)) * 9301 + 49297;
	for (let i = copy.length - 1; i > 0; i--) {
		state = (state * 9301 + 49297) % 233280;
		const j = state % (i + 1);
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}
