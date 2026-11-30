export type ResolvedScheme = "light" | "dark";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): ResolvedScheme {
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getStoredScheme(): ResolvedScheme | null {
	const value = localStorage.getItem(STORAGE_KEY);
	return value === "light" || value === "dark" ? value : null;
}

export function getEffectiveScheme(): ResolvedScheme {
	return getStoredScheme() ?? getSystemScheme();
}

export function toggleColorScheme(): ResolvedScheme {
	const current = getEffectiveScheme();
	const target: ResolvedScheme = current === "dark" ? "light" : "dark";
	const system = getSystemScheme();
	const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

	if (target === system) {
		localStorage.removeItem(STORAGE_KEY);
		if (meta) meta.content = "light dark";
	} else {
		localStorage.setItem(STORAGE_KEY, target);
		if (meta) meta.content = target;
	}

	return target;
}
