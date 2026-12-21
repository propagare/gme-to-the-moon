# Changelog

## 1.4.0 – 2026-12-21

### Changed

- Chrome build now uses Manifest V3 with a service worker (`src/chrome/manifest.json`); the unused `src/chrome/manifest_v3.json` was removed.
- Price polling runs on `chrome.alarms` at a configurable interval instead of a permanently connected WebSocket with a 5-second reconnect.
- Price source is the small JSON API from `query1.finance.yahoo.com` (about 2 KB) instead of the ~810 KB HTML page from `finance.yahoo.com`.
- Shared background code still works for Chrome (MV3) and Firefox (MV2) with `webextension-polyfill`; the Firefox manifest gained `storage`, `alarms`, host permissions and the options page.
- Build scripts only clean their own target directory, so Chrome and Firefox builds can coexist; `package:chrome`/`package:firefox` overwrite existing ZIP artifacts (`--overwrite-dest`).

### Added

- Options page (`src/options.html`, `src/options.ts`, `src/options.css`) with the fields "Ticker symbol (target)" and "Polling interval (seconds)" including validation.
- Settings are stored in `storage.sync` (defaults: `GME`, 60 s; interval 30–3600 s). Changes reschedule the alarm and fetch the price immediately.
- Error state as badge `?`; the last known price stays stored and stays visible in the tooltip.
- Last price/state is persisted in `storage.local` so the badge state is restored after the service worker is suspended.

### Notes

- `@lezer/lr` pinned via `overrides` to 1.3.14 so Parcel builds reliably with fresh npm installs.
- First changelog entry.
