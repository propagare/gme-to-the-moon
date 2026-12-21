import browser from "webextension-polyfill";

import {
	DEFAULT_SETTINGS,
	ensureSettings,
	getSettings,
} from "./settings";
import { fetchQuote } from "./yahoo";

import rocket0deg16px from "./icons/rocket-0deg-16px.png";
import rocket0deg32px from "./icons/rocket-0deg-32px.png";
import rocket0deg320px from "./icons/rocket-0deg-320px.png";
import rocket90deg16px from "./icons/rocket-90deg-16px.png";
import rocket90deg32px from "./icons/rocket-90deg-32px.png";
import rocket90deg320px from "./icons/rocket-90deg-320px.png";
import rocket180deg16px from "./icons/rocket-180deg-16px.png";
import rocket180deg32px from "./icons/rocket-180deg-32px.png";
import rocket180deg320px from "./icons/rocket-180deg-320px.png";
import rocket270deg16px from "./icons/rocket-270deg-16px.png";
import rocket270deg32px from "./icons/rocket-270deg-32px.png";
import rocket270deg320px from "./icons/rocket-270deg-320px.png";

const rocketIcons = {
	"0": {
		"16": rocket0deg16px,
		"32": rocket0deg32px,
		"320": rocket0deg320px,
	},
	"90": {
		"16": rocket90deg16px,
		"32": rocket90deg32px,
		"320": rocket90deg320px,
	},
	"180": {
		"16": rocket180deg16px,
		"32": rocket180deg32px,
		"320": rocket180deg320px,
	},
	"270": {
		"16": rocket270deg16px,
		"32": rocket270deg32px,
		"320": rocket270deg320px,
	},
};

// all of these are picked so that the foreground color is white
// because setBadgeTextColor doesn't exist anymore
const colors = {
	red700: "#D32F2F",
	green800: "#2E7D32",
	blueGray600: "#546E7A",
};

const ALARM_NAME = "gme-price-poll";
// Chrome 120+ accepts 30 seconds. Older versions clamp it to one minute.
const MIN_ALARM_MINUTES = 0.5;
const MIN_REFRESH_GAP_MS = 2000;

const chromeGlobal = (globalThis as { chrome?: { action?: typeof browser.browserAction } })
	.chrome;
// webextension-polyfill 0.10 does not wrap chrome.action yet, so fall back to
// the raw chrome.action API in Chrome MV3.
const browserAction =
	browser.action ?? browser.browserAction ?? chromeGlobal?.action;

const isFirefox = (() => {
	try {
		const icon = browser.runtime.getManifest().icons?.["16"];
		return typeof icon === "string" && icon.startsWith("moz-extension://");
	} catch {
		return false;
	}
})();

let lastText = "";
const setText = (text: string) => {
	if (lastText == text) return;
	lastText = text;
	browserAction.setBadgeText({
		text,
	});
};

let lastColor = "";
const setColor = (color: string) => {
	if (lastColor == color) return;
	lastColor = color;
	browserAction.setBadgeBackgroundColor({
		color,
	});
};

let lastIconUp: boolean | null = null;
const setIconUp = (up: boolean) => {
	if (lastIconUp == up) return;
	lastIconUp = up;

	// looks better flipped in firefox
	const deg = isFirefox ? (up ? 270 : 90) : up ? 0 : 180;

	browserAction.setIcon({
		path: rocketIcons[deg],
	});
};

let lastTitle = "";
const setTitle = (title: string) => {
	if (lastTitle == title) return;
	lastTitle = title;
	browserAction.setTitle({ title });
};

const makeLoading = () => {
	setText("...");
	setColor(colors.blueGray600);
	setIconUp(true);
	setTitle("GME to the moon: Preis wird geladen …");
};

const formatNumber = (n: number) => {
	return String(Math.floor(n));
};

interface PersistedState {
	lastPrice: number | null;
	lastSymbol: string;
	lastTrendUp: boolean;
	lastCurrency: string;
	lastUpdated: number | null;
}

let lastPrice: number | null = null;
let lastSymbol: string = DEFAULT_SETTINGS.symbol;
let lastTrendUp = true;
let lastCurrency = "USD";
let lastUpdated: number | null = null;

let stateLoaded = false;
const loadState = async () => {
	if (stateLoaded) return;
	stateLoaded = true;

	try {
		const stored = (await browser.storage.local.get({
			lastPrice: null,
			lastSymbol: DEFAULT_SETTINGS.symbol,
			lastTrendUp: true,
			lastCurrency: "USD",
			lastUpdated: null,
		})) as PersistedState;

		lastPrice =
			typeof stored.lastPrice === "number" && Number.isFinite(stored.lastPrice)
				? stored.lastPrice
				: null;
		lastSymbol =
			typeof stored.lastSymbol === "string"
				? stored.lastSymbol
				: DEFAULT_SETTINGS.symbol;
		lastTrendUp = stored.lastTrendUp !== false;
		lastCurrency =
			typeof stored.lastCurrency === "string" ? stored.lastCurrency : "USD";
		lastUpdated =
			typeof stored.lastUpdated === "number" ? stored.lastUpdated : null;
	} catch (error) {
		console.error("Could not restore the last known price", error);
	}
};

const priceTitle = (price: number, symbol: string, currency: string) => {
	const time =
		lastUpdated == null
			? ""
			: ` (${new Date(lastUpdated).toLocaleTimeString()})`;
	return `${symbol}: ${price.toFixed(2)} ${currency}${time}`;
};

const renderPrice = () => {
	if (lastPrice == null) {
		makeLoading();
		return;
	}

	setText(formatNumber(lastPrice));
	setColor(lastTrendUp ? colors.green800 : colors.red700);
	setIconUp(lastTrendUp);
	setTitle(priceTitle(lastPrice, lastSymbol, lastCurrency));
};

const persistState = async () => {
	try {
		await browser.storage.local.set({
			lastPrice,
			lastSymbol,
			lastTrendUp,
			lastCurrency,
			lastUpdated,
			lastError: null,
		});
	} catch (error) {
		console.error("Could not persist the last known price", error);
	}
};

let fetching = false;
let refreshQueued = false;
let lastRefreshStarted = 0;

const refresh = async (force = false): Promise<void> => {
	if (fetching) {
		refreshQueued = true;
		return;
	}

	// onInstalled and a storage change can both fire on the first start
	if (!force && Date.now() - lastRefreshStarted < MIN_REFRESH_GAP_MS) {
		return;
	}

	fetching = true;
	lastRefreshStarted = Date.now();
	let symbol = lastSymbol;

	try {
		await loadState();
		const settings = await getSettings();
		symbol = settings.symbol;

		const quote = await fetchQuote(settings.symbol);
		const symbolChanged = quote.symbol !== lastSymbol;
		const trendUp = symbolChanged || lastPrice == null || quote.price >= lastPrice;

		lastPrice = quote.price;
		lastSymbol = quote.symbol;
		lastTrendUp = trendUp;
		lastCurrency = quote.currency ?? lastCurrency;
		lastUpdated = Date.now();

		renderPrice();
		await persistState();
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error("Could not update the price", error);

		setText("?");
		setColor(colors.blueGray600);
		const known =
			lastPrice == null
				? ""
				: ` Letzter bekannter Preis: ${lastPrice.toFixed(2)} ${lastCurrency}.`;
		setTitle(`${symbol}: Preis konnte nicht geladen werden.${known}`);

		try {
			await browser.storage.local.set({
				lastError: message,
				lastErrorAt: Date.now(),
			});
		} catch {
			// storage is best effort; the badge already shows the error
		}
	} finally {
		fetching = false;
		if (refreshQueued) {
			refreshQueued = false;
			// A settings change arrived while fetching: fetch again right away.
			void refresh(true);
		}
	}
};

const scheduleAlarm = async (intervalSeconds: number) => {
	const periodInMinutes = Math.max(
		intervalSeconds / 60,
		MIN_ALARM_MINUTES
	);

	await browser.alarms.clear(ALARM_NAME);
	browser.alarms.create(ALARM_NAME, {
		delayInMinutes: periodInMinutes,
		periodInMinutes,
	});
};

const setup = async () => {
	await loadState();
	const { settings } = await ensureSettings();
	await scheduleAlarm(settings.intervalSeconds);
	await refresh();
};

const applySettings = async () => {
	const settings = await getSettings();
	await scheduleAlarm(settings.intervalSeconds);
	await refresh();
};

// Register listeners synchronously so that events can wake the service worker.
browser.runtime.onInstalled.addListener(() => {
	void setup();
});

browser.runtime.onStartup.addListener(() => {
	void setup();
});

browser.alarms.onAlarm.addListener(alarm => {
	if (alarm.name === ALARM_NAME) {
		void refresh();
	}
});

browser.storage.onChanged.addListener((changes, areaName) => {
	if (areaName !== "sync") return;
	if ("symbol" in changes || "intervalSeconds" in changes) {
		void applySettings();
	}
});

// Restores the badge after the service worker was suspended and makes sure an
// alarm exists. It deliberately does not fetch: alarm/startup events do that.
const bootstrap = async () => {
	await loadState();
	renderPrice();

	const settings = await getSettings();
	const alarm = await browser.alarms.get(ALARM_NAME);
	if (alarm == null) {
		await scheduleAlarm(settings.intervalSeconds);
	}
};

void bootstrap();
