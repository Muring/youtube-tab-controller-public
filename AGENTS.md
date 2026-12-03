# Public PC edition

Keep the original PC widget design and controls. Exclude phone integration, APKs, credentials, private API calls, automatic resume and image downloads. Account playlist and channel actions navigate to YouTube; official Data API integration is deferred. Do not reintroduce removed code behind disabled flags.

Use Playwright for UI regression checks. Run `npm test` and `npm run build` for behavior or packaging changes; the tests include an isolated real extension with offline YouTube-shaped fixtures. Live YouTube and native PiP still need manual checks. Keep Korean/English documentation and locales aligned. Obtain user visual review before publishing. Do not create a public remote or push without explicit authorization.
