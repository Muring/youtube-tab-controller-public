# YouTube Tab Controller Public

[한국어](README.md) · 0.1.0 preview

A separate public edition preserving the existing PC widget design and playback controls. Independent of YouTube and Google.

## Retained features

Open video tabs, switch/close, play/pause, ±10 second seek, progress seeking, previous/next video, volume/mute, single-tab playback, repeat/shuffle, native PC PiP and shortcuts. Current playlists loaded in the page, track selection and mix history. Large/compact layout, dark/light/system appearance, six colors, Korean/English, image enlargement and internally scrolling lists.

## Public-edition changes

No phone integration, helper server or APK. Automatic resume, frame capture, image file downloads and the download shortcut are excluded. **Save on YouTube** focuses the original video so users can save it themselves on YouTube. Account playlists open YouTube's playlist page; channel names open the channel page, falling back to the original video tab when its channel URL is unavailable. No private API or account authentication code. Official Data API integration is deferred.

## Install, preview and test

Enable Developer mode at `chrome://extensions`, choose **Load unpacked** and select this folder. Open using the toolbar icon or `Alt+Shift+Y`. Read [Privacy](PRIVACY.md).

Requires Node.js 20+, Python 3 and Playwright Chromium.

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run dev
```

Preview: http://127.0.0.1:4188/?demo=1&lang=en. The **DEMO** uses simulated tabs and never controls actual browser tabs. Set `CHROMIUM_PATH` to reuse Chromium. Playwright tests cover mock UI and a genuinely loaded extension using offline YouTube-shaped fixtures. Live YouTube, ad behavior and native PiP require separate manual checks. Builds include only explicitly listed production files in dist, with SHA-256 checksums; no development files, private history or APKs.

## Publication status

Source is available in the [public GitHub repository](https://github.com/Muring/youtube-tab-controller-public). It has not been submitted to the Chrome Web Store. Automated tests and preview inspection are complete; live YouTube, ad behavior and native PiP still need manual verification. This separation does not guarantee policy compliance or store approval.

MIT license. Based on the existing PC code and design with the public scope separated.
