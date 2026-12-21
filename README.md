# GME to the moon

![](screenshots/firefox.png)

Available on [Chrome](https://chrome.google.com/webstore/detail/gme-to-the-moon/hnmnjoeblnfcgfoongbfjfedjmmodamd) and [Firefox](https://addons.mozilla.org/en-US/firefox/addon/gme-to-the-moon)

<p align="left">
<a href="https://chrome.google.com/webstore/detail/gme-to-the-moon/hnmnjoeblnfcgfoongbfjfedjmmodamd">
<img height="60" alt="Chrome" src="https://user-images.githubusercontent.com/8362329/211453976-a1e16722-5cb1-4d34-96e0-ed8aeceb635a.png"/>
</a>
 ‍ 
<a href="https://addons.mozilla.org/en-US/firefox/addon/gme-to-the-moon">
<img height="60" alt="Firefox" src="https://user-images.githubusercontent.com/8362329/211453977-16326fc2-9948-4ffd-98aa-c81382f8e4d0.png"/>
</a>
</p>

## Settings

The extension shows the current price as a badge on the toolbar icon (green/red arrow depending on the price direction). Two values can be configured on the options page:

- **Ticker symbol (target)** – default: `GME` (1–20 characters: `A–Z`, `0–9`, `.`, `^`, `=`, `-`).
- **Polling interval (seconds)** – default: `60`, allowed `30` to `3600`.

Open the options page via right-click on the icon → *Options*, or `chrome://extensions` → *Details* → *Extension options*. Changes apply immediately: the alarm is rescheduled and the price is fetched right away. Settings are stored in `storage.sync`.

## Requests, DNS and Pi-hole

- The price is polled with `chrome.alarms` at the configured interval. There is no permanent WebSocket anymore and no 5-second reconnect loop.
- Data source is the small JSON API `https://query1.finance.yahoo.com/v8/finance/chart/<SYMBOL>?range=1d&interval=1m` (about 2 KB per request; price from `chart.result[0].meta.regularMarketPrice`, fallback: last valid `close`). The old 810-KB HTML page from `finance.yahoo.com` is no longer loaded.
- **Note for Pi-hole/DNS:** one request per interval goes to `query1.finance.yahoo.com` (at 60 s that is about 1,440 per day and browser profile). Shorter intervals — e.g. 30 s — increase that; to reduce DNS lookups pick a larger interval (e.g. 300 or 600 seconds) or add `query1.finance.yahoo.com` as a local DNS/allowlist entry in Pi-hole.
- Chrome allows alarm intervals down to 30 seconds starting with version 120; older Chrome versions round shorter intervals up to one minute. Firefox rounds intervals below one minute to one minute as well.
- If a request fails the badge shows `?`; the last known price stays stored and remains in the tooltip. The next successful request shows the price again.

## Permissions

- `storage` – settings (`storage.sync`) and last known price (`storage.local`).
- `alarms` – periodic price polling.
- Host permissions for `https://query1.finance.yahoo.com/*` and `https://finance.yahoo.com/*`.

## Manifest versions

- **Chrome:** Manifest V3 with a service worker (`src/chrome/manifest.json`). The service worker is not persistent; state and settings live in `browser.storage`.
- **Firefox:** still Manifest V2 (`src/firefox/manifest.json`) with the same shared background code (`src/background.ts`) and `webextension-polyfill`.

## Develop

```
npm install
npm run start:chrome
npm run start:firefox
```

(also works with Yarn: `yarn`, `yarn start:chrome`, `yarn start:firefox`)

-   Use [Debugger for Firefox](https://marketplace.visualstudio.com/items?itemName=firefox-devtools.vscode-firefox-debug) with VS Code and Run and Debug

-   Use [Debugger for Chrome](https://marketplace.visualstudio.com/items?itemName=msjsdiag.debugger-for-chrome) with VS Code and Run and Debug. Note that you need to refresh and see logs (background page) in `chrome://extensions` instead

## Build

```
npm install
npm run build
npm run package
```
