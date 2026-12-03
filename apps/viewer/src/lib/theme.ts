export type ResolvedScheme = "light" | "dark";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): ResolvedScheme {
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getStoredScheme(): ResolvedScheme | null {
	try {
		const value = localStorage.getItem(STORAGE_KEY);
		return value === "light" || value === "dark" ? value : null;
	} catch {
		return null;
	}
}

function getMetaScheme(): ResolvedScheme | null {
	const value = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content;
	return value === "light" || value === "dark" ? value : null;
}

export function getEffectiveScheme(): ResolvedScheme {
	return getStoredScheme() ?? getMetaScheme() ?? getSystemScheme();
}

export function toggleColorScheme(): ResolvedScheme {
	const current = getEffectiveScheme();
	const target: ResolvedScheme = current === "dark" ? "light" : "dark";
	const system = getSystemScheme();
	const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

	if (target === system) {
		try {
			localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Ignore storage errors in restricted browsing contexts.
		}
		if (meta) meta.content = "light dark";
	} else {
		try {
			localStorage.setItem(STORAGE_KEY, target);
		} catch {
			// Ignore storage errors in restricted browsing contexts.
		}
		if (meta) meta.content = target;
	}

	return target;
}
