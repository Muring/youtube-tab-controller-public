# Public PC edition

The official app name is **Tab Controller for YouTube**. Use it in OAuth branding, public pages and documentation; keep repository and Cloud project IDs separate from the display name.

Keep the original PC widget design and controls. Exclude phone integration, APKs, credentials, private API calls, automatic resume and image downloads. Account playlists use the official YouTube Data API with Chrome Identity OAuth; channel links still navigate to YouTube. Keep account data in memory only, gate login on explicit user consent, and never publish oauth.local.json. Do not reintroduce removed code behind disabled flags.

Use Playwright for UI regression checks. Run `npm test` and `npm run build` for behavior or packaging changes; the tests include an isolated real extension with offline YouTube-shaped fixtures. Live YouTube and native PiP still need manual checks. Keep Korean/English documentation and locales aligned. Obtain user visual review before publishing. Do not create a public remote or push without explicit authorization.
