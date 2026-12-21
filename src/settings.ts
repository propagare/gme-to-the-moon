import browser from "webextension-polyfill";

export interface Settings {
	symbol: string;
	intervalSeconds: number;
}

export const DEFAULT_SETTINGS: Settings = {
	symbol: "GME",
	intervalSeconds: 60,
};

// Chrome 120+ allows alarms every 30 seconds. Older Chrome versions clamp
// shorter intervals to one minute, which is why 30 is the lowest option.
export const MIN_INTERVAL_SECONDS = 30;
export const MAX_INTERVAL_SECONDS = 3600;

const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,20}$/;

export const normalizeSymbol = (value: unknown): string | null => {
	if (typeof value !== "string") return null;

	const symbol = value.trim().toUpperCase();
	if (!SYMBOL_PATTERN.test(symbol)) return null;

	return symbol;
};

export const normalizeInterval = (value: unknown): number | null => {
	const seconds =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim() !== ""
			? Number(value)
			: Number.NaN;

	if (!Number.isFinite(seconds)) return null;

	const rounded = Math.round(seconds);
	if (rounded < MIN_INTERVAL_SECONDS || rounded > MAX_INTERVAL_SECONDS) {
		return null;
	}

	return rounded;
};

/**
 * Reads the settings from storage.sync and falls back to the defaults for
 * missing or invalid values. Nothing is written to storage.
 */
export const getSettings = async (): Promise<Settings> => {
	const stored = await browser.storage.sync.get(["symbol", "intervalSeconds"]);

	return {
		symbol: normalizeSymbol(stored.symbol) ?? DEFAULT_SETTINGS.symbol,
		intervalSeconds:
			normalizeInterval(stored.intervalSeconds) ??
			DEFAULT_SETTINGS.intervalSeconds,
	};
};

/**
 * Makes sure storage.sync contains valid settings, writing the defaults where
 * necessary. Returns whether anything had to be written.
 */
export const ensureSettings = async (): Promise<{
	settings: Settings;
	changed: boolean;
}> => {
	const stored = await browser.storage.sync.get(["symbol", "intervalSeconds"]);
	const settings: Settings = {
		symbol: normalizeSymbol(stored.symbol) ?? DEFAULT_SETTINGS.symbol,
		intervalSeconds:
			normalizeInterval(stored.intervalSeconds) ??
			DEFAULT_SETTINGS.intervalSeconds,
	};

	const changed =
		stored.symbol !== settings.symbol ||
		stored.intervalSeconds !== settings.intervalSeconds;

	if (changed) {
		await browser.storage.sync.set(settings);
	}

	return { settings, changed };
};

export type SettingsValidation =
	| { ok: true; settings: Settings }
	| { ok: false; error: string };

export const validateSettings = (
	symbolInput: string,
	intervalInput: string
): SettingsValidation => {
	const symbol = normalizeSymbol(symbolInput);
	if (symbol == null) {
		return {
			ok: false,
			error:
				"Bitte ein gültiges Ticker-Symbol eingeben (1–20 Zeichen: A–Z, 0–9, . ^ = -).",
		};
	}

	const intervalSeconds = normalizeInterval(intervalInput);
	if (intervalSeconds == null) {
		return {
			ok: false,
			error: `Bitte ein Abfrage-Intervall zwischen ${MIN_INTERVAL_SECONDS} und ${MAX_INTERVAL_SECONDS} Sekunden eingeben.`,
		};
	}

	return { ok: true, settings: { symbol, intervalSeconds } };
};

export const saveSettings = async (settings: Settings): Promise<void> => {
	await browser.storage.sync.set({
		symbol: settings.symbol,
		intervalSeconds: settings.intervalSeconds,
	});
};
