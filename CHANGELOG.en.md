# Changelog

## 0.2.5 — public preview · 2026-12-04

- Exclude the maintainer’s OAuth client ID and public extension key from public archives; default builds never auto-load local settings.
- Add an empty `oauth.example.json` and per-user setup instructions. Explicit personal builds use `-configured.zip` and stay local.
- Replace the configured 0.2.4 release asset with an unconfigured archive.

## 0.2.4 — public preview · 2026-12-04

- Request reading and editing access together on initial connection; retain on-demand upgrades for existing read-only accounts.
- Wrap long save-list errors and clear error styling on retry.

## 0.2.3 — local test build · 2026-12-04

- Move the shortcut label up by 1px to align the visible glyphs optically.

## 0.2.2 — local test build · 2026-12-04

- Reduce the shortcut button to 24px and adjust vertical padding and line height to center its label.

## 0.2.1 — local test build · 2026-12-04

- Refresh the open account playlist automatically after connecting and return from settings.
- Remove duplicate permission explanations and the extra consent checkbox; use Google’s consent screen.
- Improve padding and contrast for connection, disconnection and shortcut buttons.
- Use theme-colored hyperlinks for policy and other external information pages; remove the duplicate privacy link.
- Align archive, extension and documentation versions at 0.2.1. Included in the 0.2.4 public preview.

## 0.2.0 — in development

- Initial connection requests read access only; saving, removing or creating playlists requests edit consent when needed. Declining leaves browsing available.
- Keep the lower panel open when returning from account playlist details, preventing the player from expanding and shrinking.
- Provide a GitHub Pages site with app information, privacy policy and terms.
- Restore account playlist and save UI using the official YouTube Data API.
- Explicit Chrome Identity consent, connect/disconnect, revocation and error feedback.
- Exact playlist-item deletion, pagination, duplicate prevention and no automatic retries of uncertain writes.
- Separate locally configured OAuth builds from unconfigured builds. Live account, Cloud configuration and user visual verification remain in progress.

## 0.1.0

- Public preview retaining the PC widget design, playback controls, current playlists, PiP and image enlargement.
- Excludes phone integration, private APIs, automatic resume, frame capture and file downloads.
- Account playlists, save and channel actions navigate to YouTube.
- Independent repository history, explicit packaging allowlist, bilingual privacy documentation and UI/package/extension regression tests.
