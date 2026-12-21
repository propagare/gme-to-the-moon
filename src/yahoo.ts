export interface Quote {
	symbol: string;
	price: number;
	currency?: string;
}

interface YahooChartResponse {
	chart?: {
		result?: Array<{
			meta?: {
				symbol?: string;
				currency?: string;
				regularMarketPrice?: number;
			};
			indicators?: {
				quote?: Array<{
					close?: Array<number | null>;
				}>;
			};
		}>;
		error?: {
			description?: string;
		} | null;
	};
}

const isUsablePrice = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value) && value > 0;

/**
 * Fetches a small JSON quote (about 2 KB) instead of the huge quote HTML page.
 * The regular market price is used first, the last non-null close as fallback.
 */
export const fetchQuote = async (symbol: string): Promise<Quote> => {
	const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
		symbol
	)}?range=1d&interval=1m`;

	const response = await fetch(url, { cache: "no-store" });
	if (!response.ok) {
		throw new Error(`Yahoo Finance antwortete mit HTTP ${response.status}.`);
	}

	const data = (await response.json()) as YahooChartResponse;
	const chart = data?.chart;

	if (chart?.error) {
		throw new Error(
			chart.error.description ?? "Yahoo Finance meldete einen Fehler."
		);
	}

	const result = chart?.result?.[0];
	if (result == null) {
		throw new Error("Yahoo Finance lieferte keine Kursdaten.");
	}

	const metaPrice = result.meta?.regularMarketPrice;
	if (isUsablePrice(metaPrice)) {
		return {
			symbol: result.meta?.symbol ?? symbol,
			price: metaPrice,
			currency: result.meta?.currency,
		};
	}

	const closes = result.indicators?.quote?.[0]?.close;
	if (Array.isArray(closes)) {
		for (let i = closes.length - 1; i >= 0; i--) {
			const close = closes[i];
			if (isUsablePrice(close)) {
				return {
					symbol: result.meta?.symbol ?? symbol,
					price: close,
					currency: result.meta?.currency,
				};
			}
		}
	}

	throw new Error("In der Yahoo-Antwort war kein gültiger Preis enthalten.");
};
