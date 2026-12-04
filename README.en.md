# Tab Controller for YouTube

[한국어](README.md) · 0.2.5 public preview

A separate public edition preserving the existing PC widget design and playback controls. Independent of YouTube and Google.

> You are responsible for complying with the [YouTube Terms of Service](https://www.youtube.com/t/terms) and applicable law. The software is provided without warranty, with liability limited to the extent permitted by law. See [Disclaimer and license](#disclaimer-and-license).

## Retained features

Open video tabs, switch/close, play/pause, ±10 second seek, progress seeking, previous/next video, volume/mute, single-tab playback, repeat/shuffle, native PC PiP and shortcuts. Current playlists loaded in the page, track selection and mix history. Large/compact layout, dark/light/system appearance, six colors, Korean/English, image enlargement and internally scrolling lists.

## Public-edition changes

No phone integration, helper server, APK, automatic resume, frame capture or image downloads. The restored in-widget account playlist browser, save checkboxes, private playlist creation and exact item deletion use the official YouTube Data API. Google authorization starts only from the Connect button, with permission granted on Google’s consent screen. Privacy and YouTube Terms links remain available in settings. Channel links still open YouTube.

Account API data stays in memory; disconnect clears panels and requests Google token revocation. Watch Later and history are unsupported. Configure a Chrome extension OAuth client using [OAuth setup](OAUTH-SETUP.md), build with that local config and load the extracted ZIP. Neither the public ZIP nor source manifest contains the maintainer’s OAuth client ID, extension public key or project configuration. No private endpoints or login cookies.

Initial Google connection requests access for both reading and editing in one consent flow. Existing read-only connections request an upgrade on their first edit; declining that upgrade preserves their read access. Google's edit permission is broader than playlists, although this app only uses it for playlist operations.

Recent account playlists and their contents are reused for up to one minute to reduce reopening delays. Writes and account disconnection clear the read cache. Edits made directly on YouTube appear on the next read after cache expiry.

## Install, preview and test

Download and extract the [public release ZIP](https://github.com/Muring/youtube-tab-controller-public/releases/tag/v0.2.5). Enable Developer mode at `chrome://extensions`, choose **Load unpacked** and select the extracted folder. Open using the toolbar icon or `Alt+Shift+Y`. Playback controls work immediately; Google account connection is unconfigured. For account features, download the source and follow [oauth.example.json](oauth.example.json) and [OAuth setup](OAUTH-SETUP.md) using your own Google Cloud project. Read [Privacy](PRIVACY.md).

Installing the public ZIP does not require Node.js, Python or development tools. Download **Assets → `youtube-tab-controller-public-0.2.5.zip`**; **Source code (zip)** is for development or personal OAuth setup. Select the folder directly containing `manifest.json`, and keep that folder after installation. Reload existing YouTube tabs if they are not detected after installation.

### Source development and preview

The commands below are only for developing or testing the source. Requires Node.js 20+, Python 3 and Playwright Chromium.

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run dev
```

Preview: http://127.0.0.1:4188/?demo=1&lang=en. The **DEMO** uses simulated tabs and never controls actual browser tabs. Set `CHROMIUM_PATH` to reuse Chromium. Playwright tests cover mock UI and a genuinely loaded extension using offline YouTube-shaped fixtures. Live YouTube, ad behavior and native PiP require separate manual checks. The default public archive is `youtube-tab-controller-public-VERSION.zip`, with no OAuth identity. Explicit local OAuth builds use `-configured.zip` and are not uploaded to public releases. Builds include only explicitly listed production files in dist, with SHA-256 checksums; no development files, private history or APKs.

## Publication status

The [0.2.5 public preview](https://github.com/Muring/youtube-tab-controller-public/releases/tag/v0.2.5) is available. It has not been submitted to the Chrome Web Store. All 36 automated tests passed. Live Google consent was confirmed with a personal configured 0.2.4 build; the public 0.2.5 ZIP contains no OAuth configuration. Full manual coverage of live YouTube, ads and native PiP remains outstanding.

No shared login service using the maintainer’s Google project is provided. Users [configure their own OAuth project](OAUTH-SETUP.md) for account features and add their account as a test user if their project is in Testing. Publication does not imply Google verification, store approval or guaranteed policy compliance.

[App website](https://muring.github.io/youtube-tab-controller-public/) · [Privacy Policy](https://muring.github.io/youtube-tab-controller-public/privacy.html) · [Terms of Use](https://muring.github.io/youtube-tab-controller-public/terms.html)

## Disclaimer and license

- This unofficial tool is not made, endorsed or sponsored by Google or YouTube. YouTube is a trademark of Google LLC.
- Users are responsible for complying with YouTube's terms and applicable law, and for using only accounts and content they are authorized to access.
- The software is provided **AS IS, without warranty of any kind**. To the maximum extent permitted by applicable law, the authors and copyright holders are not liable for claims or damages arising from use or inability to use the software. This does not exclude or limit liability that cannot legally be excluded or limited.
- Use, modification and distribution are permitted under the [MIT license](LICENSE), with the copyright and license notices retained.

MIT license. Based on the existing PC code and design with the public scope separated.
