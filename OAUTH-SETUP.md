# Google OAuth 설정 / Setup

재생목록 기능에는 **YouTube Data API v3가 활성화된 Google Cloud 프로젝트**와 **Chrome 확장 프로그램 유형의 OAuth 클라이언트**가 필요합니다. API 키만으로는 내 계정 조회·쓰기를 할 수 없습니다. 웹 애플리케이션용 클라이언트나 클라이언트 시크릿을 넣지 마세요.

전용 프로젝트를 사용하면 브랜딩과 게시 설정을 분리할 수 있습니다. 테스트에는 기존 프로젝트를 사용할 수도 있으며, 이때 기존 클라이언트와 공유 브랜딩 설정을 유지하세요.

## 공개 ZIP과 로컬 설정

공개 ZIP은 제작자의 OAuth 설정이 없는 PC 제어용 배포본입니다. 계정 기능을 사용하려면 공개 저장소 소스를 내려받고 아래 절차를 진행하세요. ZIP 안의 manifest를 제작자의 값으로 수정하지 않습니다. Python 3와 OpenSSL이 필요합니다. 아래의 `npm run build`를 사용하려면 Node.js 20+도 필요하지만, `python3 scripts/build.py --oauth-config oauth.local.json`으로 직접 빌드하면 Node.js 없이 진행할 수 있습니다. 개인 빌드만 만들 때는 `npm ci`와 Playwright 설치가 필요하지 않습니다.

[0.2.5 릴리스](https://github.com/Muring/youtube-tab-controller-public/releases/tag/v0.2.5)의 **Source code (zip)**을 내려받아 압축을 풀고, `scripts` 폴더와 `oauth.example.json`이 있는 소스 폴더에서 터미널을 여세요. 아래 명령은 모두 그 폴더에서 실행합니다. Windows에서 `python3`가 인식되지 않으면 설치한 Python 실행 명령(`py -3` 또는 `python`)으로 바꾸세요. `openssl version`이 동작하는 터미널을 사용해야 합니다.

`oauth.example.json`은 값이 모두 비어 있는 예제입니다. 이를 `oauth.local.json`으로 복사한 뒤 스크립트를 실행하거나, 복사 없이 스크립트부터 실행해도 됩니다. 스크립트는 각 사용자의 확장 공개 키를 새로 만들고, 이미 생성된 키는 유지합니다. 로컬 설정 파일은 Git에서 제외됩니다.

1. `python3 scripts/configure_oauth.py`를 실행합니다. `oauth.local.json`에 공개 키를 만들고 확장 ID를 출력합니다. 개인 키는 저장하지 않습니다. 이미 있으면 같은 ID를 유지합니다.
2. Google Auth Platform에서 Chrome 확장 프로그램용 OAuth 클라이언트를 만들고 출력된 확장 ID를 등록합니다. 프로젝트의 YouTube Data API v3를 활성화합니다.
3. 앱 이름·지원 연락처·개인정보 안내·도메인·동의 화면과 `https://www.googleapis.com/auth/youtube.readonly`, `https://www.googleapis.com/auth/youtube.force-ssl` 범위를 설정합니다. 빌드의 기본 범위는 조회·편집을 지원하는 force-ssl이며 최초 연결에서 요청합니다. readonly는 기존 조회 전용 연결의 호환성을 위해 유지합니다. 테스트 상태면 사용할 Google 계정을 테스트 사용자로 등록합니다. 불특정 사용자에게 배포하기 전 OAuth 검증 요건을 확인합니다. 다른 앱의 동의 화면을 임의로 바꾸지 마세요.
4. `python3 scripts/configure_oauth.py --client-id '<Chrome OAuth client ID>' --project-id '<project ID>'`로 로컬 파일을 설정합니다. 공개 저장소에는 이 파일을 커밋하지 않습니다.
5. `npm run build -- --oauth-config oauth.local.json`을 실행합니다. 만들어진 ZIP을 새 폴더에 풀고 Chrome의 `chrome://extensions`에서 개발자 모드를 켜고 **압축해제된 확장 프로그램 로드**로 `manifest.json`이 바로 들어 있는 폴더를 선택합니다. 표시된 확장 ID가 1단계의 ID 및 Google OAuth 클라이언트의 Item ID와 같은지 확인합니다. 기존 미설정 설치와 별도 확장으로 표시될 수 있으므로 개인 빌드가 로드된 것을 확인한 후 기존 미설정 확장은 사용 중지하세요. 루트 소스 폴더의 manifest에는 OAuth 클라이언트 ID가 없으므로 루트 폴더를 직접 로드하면 계정 기능은 미설정으로 표시됩니다.
6. 설정에서 개인정보 안내·YouTube 약관을 확인하고 **Google 연결**을 누릅니다. 영상 탭에 로그인한 계정과 Chrome이 연결하는 계정이 다를 수 있으므로 Google 동의 화면의 계정을 확인합니다.

`npm run build`는 로컬 설정 파일이 존재해도 읽지 않고 OAuth 설정 없는 공개 ZIP을 만듭니다. `npm run build -- --oauth-config oauth.local.json`으로만 개인 설정을 넣을 수 있으며, 파일명은 `youtube-tab-controller-public-버전-configured.zip`입니다. 이 개인 빌드는 공개 릴리스에 업로드하지 않습니다. 설정 파일은 ZIP에 들어가지 않지만, 구성된 빌드의 manifest에는 정상 동작에 필요한 공개 OAuth client ID와 확장 공개 키가 포함됩니다. client ID는 비밀번호가 아니며 client secret·접근 토큰·갱신 토큰은 배포하지 않습니다.

Chrome 웹 스토어 업로드 시 스토어가 부여한 확장 ID/공개 키와 OAuth 등록 ID를 맞춰야 합니다. 기존 설치의 ID를 바꾸면 별도 확장 프로그램으로 취급됩니다. 여기의 로컬 테스트 ID를 스토어 ID와 같다고 가정하지 마세요.

## 검증

테스트용 재생목록으로만 실제 확인합니다: 목록 조회 → 영상 저장 → 목록에서 정확한 항목 삭제 → 비공개 목록 생성 → 연결 해제. 앱의 연결 해제가 Google 권한 철회 실패로 표시되면 네트워크를 복구한 뒤 다시 해제하거나 [Google 연결 관리](https://myaccount.google.com/connections)에서 제거하세요. 일반 재생목록을 지원하며 시청 기록·나중에 볼 동영상 같은 특수 목록은 공식 API에서 지원하지 않습니다.

공식 API로 바꾼 것은 접근 경로의 개선이며 앱 전체의 약관 준수나 OAuth/스토어 승인을 보장하지 않습니다. 나머지 DOM 기반 PC 제어와 현재 목록 처리도 공개 심사 전에 검토해야 합니다.

## English

The public ZIP is ready for PC playback controls but contains no maintainer OAuth configuration. Download the repository source for account setup. Requires Python 3 and OpenSSL. Node.js 20+ is needed only for the npm command; alternatively run `python3 scripts/build.py --oauth-config oauth.local.json` directly. Neither `npm ci` nor Playwright is needed just to package the extension.

Download **Source code (zip)** from the [0.2.5 release](https://github.com/Muring/youtube-tab-controller-public/releases/tag/v0.2.5), extract it, and open a terminal in the source folder containing `scripts` and `oauth.example.json`. Run all commands there. On Windows, replace `python3` with your installed Python command (`py -3` or `python`) if needed, and ensure `openssl version` works in that terminal. Optionally copy the empty `oauth.example.json` to `oauth.local.json` before running the setup script; the script generates a new extension public key when empty and preserves it on later runs. Never commit the local configuration.

Enable YouTube Data API v3 in your own Google Cloud project and create an OAuth client of type **Chrome extension**. A dedicated project separates branding and publishing settings; an existing project can be used for testing while preserving its existing clients and shared branding. An API key or web-app client secret is not a substitute for user authorization.

Run `python3 scripts/configure_oauth.py` to generate a local public key and display the extension ID. Register that ID with the Chrome OAuth client, configure the consent screen/privacy policy/support contact and both `youtube.readonly` and `youtube.force-ssl` scopes, and add test users when the app is in testing. The manifest defaults to force-ssl for both reads and writes, requested at initial connection. Keep readonly for compatibility with existing read-only connections. Check OAuth verification requirements before distributing to general users.

The public site is generated from `PRIVACY.md`, `TERMS.md` and `scripts/build_site.py` into `docs/`; bundled legal pages use the same sources. Preview it locally before publishing GitHub Pages from `main` / `docs`. Only register live, reviewed URLs in Cloud branding. An extension update does not grant new Google permissions. Existing read-only connections request an upgrade on their first edit, or the user can disconnect and reconnect.

Set the client using `python3 scripts/configure_oauth.py --client-id '<client ID>' --project-id '<project ID>'`, then build with `npm run build -- --oauth-config oauth.local.json`. Extract the ZIP, enable Developer mode at `chrome://extensions`, and use **Load unpacked** to select the folder directly containing `manifest.json`. Verify that Chrome’s extension ID matches the setup script output and the OAuth client Item ID. A previous unconfigured installation may appear as a separate extension; disable it after confirming the configured installation has loaded. The source manifest has no OAuth client ID. The default build ignores any local configuration and produces the public ZIP without OAuth identity. Only an explicit `--oauth-config` build includes your settings; it uses a `-configured.zip` suffix and stays local.

The ignored local config is never packaged. Configured manifests contain the public client ID and public extension key; no client secret or access/refresh token is distributed. Match your Web Store extension ID/key to the OAuth client before store distribution. Changing IDs creates a separate extension installation.

Use a disposable playlist to verify real reads, writes, exact item deletion, private playlist creation and revocation. Revocation failures are shown explicitly; retry or remove access at Google's connections page. Watch Later and watch history are unsupported. Official API access does not certify the whole application's policies or store approval.

## Official references

- https://developer.chrome.com/docs/extensions/how-to/integrate/oauth
- https://developer.chrome.com/docs/extensions/reference/api/identity
- https://developers.google.com/youtube/terms/developer-policies
- https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/insert
