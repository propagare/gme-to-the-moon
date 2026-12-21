import {
	DEFAULT_SETTINGS,
	MAX_INTERVAL_SECONDS,
	MIN_INTERVAL_SECONDS,
	getSettings,
	saveSettings,
	validateSettings,
} from "./settings";

const form = document.querySelector<HTMLFormElement>("#settings-form");
const symbolInput = document.querySelector<HTMLInputElement>("#symbol");
const intervalInput = document.querySelector<HTMLInputElement>("#interval");
const status = document.querySelector<HTMLParagraphElement>("#status");
const resetButton = document.querySelector<HTMLButtonElement>("#reset");

if (
	form == null ||
	symbolInput == null ||
	intervalInput == null ||
	status == null ||
	resetButton == null
) {
	throw new Error("Options page is missing required elements.");
}

intervalInput.min = String(MIN_INTERVAL_SECONDS);
intervalInput.max = String(MAX_INTERVAL_SECONDS);

const setStatus = (text: string, kind: "success" | "error" | "info") => {
	status.textContent = text;
	status.dataset.kind = kind;
};

const fillForm = async () => {
	const settings = await getSettings();
	symbolInput.value = settings.symbol;
	intervalInput.value = String(settings.intervalSeconds);
};

const showValidationError = (message: string) => {
	setStatus(message, "error");

	const symbol = symbolInput.value.trim().toUpperCase();
	const interval = Number(intervalInput.value);
	if (symbol === "") {
		symbolInput.focus();
	} else if (
		!Number.isFinite(interval) ||
		interval < MIN_INTERVAL_SECONDS ||
		interval > MAX_INTERVAL_SECONDS
	) {
		intervalInput.focus();
	}
};

form.addEventListener("submit", async event => {
	event.preventDefault();

	const validation = validateSettings(
		symbolInput.value,
		intervalInput.value
	);
	if (!validation.ok) {
		showValidationError(validation.error);
		return;
	}

	try {
		await saveSettings(validation.settings);
		symbolInput.value = validation.settings.symbol;
		intervalInput.value = String(validation.settings.intervalSeconds);
		setStatus(
			`Gespeichert: ${validation.settings.symbol} alle ${validation.settings.intervalSeconds} Sekunden. Der Preis wird sofort neu geladen.`,
			"success"
		);
	} catch (error) {
		console.error("Could not save the settings", error);
		setStatus(
			"Die Einstellungen konnten nicht gespeichert werden. Bitte erneut versuchen.",
			"error"
		);
	}
});

resetButton.addEventListener("click", async () => {
	symbolInput.value = DEFAULT_SETTINGS.symbol;
	intervalInput.value = String(DEFAULT_SETTINGS.intervalSeconds);

	try {
		await saveSettings(DEFAULT_SETTINGS);
		setStatus(
			`Standardwerte gespeichert: ${DEFAULT_SETTINGS.symbol} alle ${DEFAULT_SETTINGS.intervalSeconds} Sekunden.`,
			"success"
		);
	} catch (error) {
		console.error("Could not save the default settings", error);
		setStatus(
			"Die Standardwerte konnten nicht gespeichert werden. Bitte erneut versuchen.",
			"error"
		);
	}
});

void fillForm().catch(error => {
	console.error("Could not load the settings", error);
	setStatus("Die Einstellungen konnten nicht geladen werden.", "error");
});
