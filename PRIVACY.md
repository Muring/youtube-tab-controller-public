# 개인정보 안내 / Privacy

0.2.5 · 2026-12-04

Tab Controller for YouTube는 YouTube·Google과 무관한 독립적인 PC 탭 컨트롤러입니다.

- 열린 YouTube 영상 탭의 주소·제목·채널·재생 상태·시간·음량과 페이지에 표시된 재생목록을 읽습니다. 사용자 조작으로 해당 페이지의 재생·탐색·음량·반복·랜덤·PiP를 제어하며, 한 탭만 재생 설정이 켜져 있으면 다른 영상 탭을 일시정지합니다.
- 모드·테마·밝기·한 탭만 재생 설정과 마지막으로 선택하거나 재생한 탭 ID는 확장 프로그램의 chrome.storage.local/localStorage에 저장합니다. 재생목록 열림 상태도 로컬에 보관합니다.
- 반복·랜덤 상태, 재생 순서 및 믹스에서 지나간 영상 정보(영상 ID·제목·채널, 최대 200개)는 YouTube 탭의 sessionStorage에 보관합니다. 해당 페이지의 스크립트에서도 접근 가능한 저장소이며, 탭을 닫으면 세션 데이터가 제거됩니다.
- 처음 Google을 연결할 때 조회와 편집을 모두 지원하는 YouTube 권한(youtube.force-ssl)을 한 번 요청합니다. 승인하면 조회·저장·삭제·비공개 목록 생성을 사용할 수 있습니다. 기존 조회 전용 연결(youtube.readonly)은 유지되며, 첫 편집 시 권한을 추가 요청합니다. 기존 계정이 추가 권한을 거절해도 조회 기능은 유지됩니다. Google의 편집 권한에는 동영상·평가·댓글·자막의 관리 권한도 포함되지만, 이 확장 프로그램은 재생목록 작업에만 사용합니다.
- 설정에서 Google 연결을 누르면 Chrome Identity를 통해 Google 동의 화면에서 OAuth 권한을 요청합니다. 개인정보 안내·YouTube 약관은 설정의 링크에서 확인할 수 있습니다. 비밀번호·YouTube 로그인 쿠키를 읽지 않습니다. OAuth 토큰은 Chrome Identity가 관리하며 프로그램은 요청 중 작업 메모리에서만 사용합니다. 자체 저장소·로그·팝업·콘텐츠 스크립트에 토큰을 전달하거나 저장하지 않습니다.
- 공식 YouTube Data API로 연결 계정의 재생목록 이름·ID·공개 상태와 목록의 영상 ID·제목·채널을 읽고, 사용자가 요청한 추가·삭제·비공개 목록 생성을 수행합니다. 해당 데이터는 팝업·작업 중 메모리에만 있으며 외부 저장 서버나 영구 저장소에 보관하지 않습니다. 연결 여부·편집 승인 여부·권한 철회 미완료 상태와 연결 설정 변경을 감지하기 위한 공개 OAuth 클라이언트 ID·인증 설정 버전는 로컬 설정에 남깁니다.
- 연결 해제는 로컬 계정 화면을 지우고 Google 토큰 철회를 요청합니다. 철회 실패 시 앱 접근은 중단하고 오류를 표시합니다. 네트워크 복구 후 다시 해제하거나 https://myaccount.google.com/connections 에서 삭제할 수 있습니다. 명시적으로 다시 연결하면 접근을 재개합니다.
- 확장 프로그램 자체 서버·분석 도구·비공개 API 호출은 없습니다. 공식 Google API 요청에는 OAuth 토큰과 작업에 필요한 목록·영상 ID 및 생성할 제목이 전달됩니다. 계정 데이터는 동의한 재생목록 기능에만 사용하며 광고·판매·다른 AI 학습에 사용하지 않습니다.
- 썸네일과 확대 이미지는 YouTube의 i.ytimg.com에서 불러옵니다. 해당 이미지 요청에는 영상 ID가 포함되고 YouTube 측에 IP 주소 등 일반 접속 정보가 전달됩니다. 이를 파일로 저장하거나 영상 프레임을 추출하지 않습니다.
- 채널 버튼은 YouTube 페이지로 연결합니다. Google/YouTube에 전달되는 데이터에는 https://policies.google.com/privacy 와 https://www.youtube.com/t/terms 가 적용됩니다.
- scripting 권한은 YouTube 탭에 재생 제어 코드를 실행하는 데, storage 권한은 설정 저장에, www.youtube.com 호스트 권한은 해당 탭 조회와 제어에 사용합니다. identity 권한은 Chrome OAuth에, www.googleapis.com과 oauth2.googleapis.com 호스트 권한은 공식 데이터 조회·편집과 권한 철회에 사용합니다. 다운로드·쿠키·전체 사이트 접근 권한은 없습니다.
- 데이터 삭제: YouTube 탭을 닫고 확장 프로그램을 제거하면 해당 세션 데이터와 확장 프로그램 로컬 데이터가 제거됩니다. 사이트의 세션 복원 동작에 따라 남는 데이터는 YouTube 사이트 데이터를 삭제해 지울 수 있습니다. 사이트 데이터 삭제는 YouTube 로그인에도 영향을 줍니다.

## English

Tab Controller for YouTube is an independent PC tab controller, not affiliated with YouTube or Google.

The extension reads open YouTube video tab URLs, titles, channels, playback state/time/volume and playlists displayed in the page. User actions control playback, seeking, volume, repeat, shuffle and native PiP. When enabled, single-tab playback pauses other video tabs.

Layout, theme, appearance, single-tab preference and last selected/started tab IDs are stored in extension chrome.storage.local/localStorage, along with whether the playlist panel was open. Repeat/shuffle state, play order and previously shown mix entries (video IDs, titles and channels, up to 200) are stored in the YouTube tab's sessionStorage, which is also accessible to that page's scripts. Closing the tab removes session data.

No extension-owned server, analytics, cookie reading or undocumented API requests. Google connection starts from the Connect button and uses Chrome Identity OAuth with permission granted on Google’s consent screen. Privacy and YouTube Terms links remain available in settings. Initial connection requests youtube.force-ssl, which supports both reading and editing, in one consent flow. Existing read-only connections (youtube.readonly) retain browsing and request an upgrade on their first edit. Declining that upgrade preserves their read access. This Google edit scope also permits managing videos, ratings, comments and captions; the extension only uses it for playlist operations. Tokens remain in Chrome Identity and request-time worker memory; they are not passed to the popup/content scripts or stored in local data/logs. Official API requests send the token, requested playlist/video IDs and any new playlist title to Google. Account playlist titles, IDs, privacy status and video metadata remain in working memory only. Connection, editing-consent and pending-revocation flags, plus the public OAuth client ID and authentication configuration version used to detect configuration changes, are local preferences. Data is used only for consented playlist features, not advertising, sale or AI training. The extension does not transmit data to its own servers or use browser sync storage. Thumbnail and enlarged image requests go to YouTube's i.ytimg.com, include video IDs, and disclose ordinary connection information such as your IP address to YouTube. Images are not downloaded as files and video frames are not extracted.

Account playlist reads, adds, removals and private playlist creation use the official YouTube Data API. Disconnect clears account panels and requests Google revocation; failures are shown and can be retried or resolved at https://myaccount.google.com/connections . Explicit reconnect resumes access. Channel links navigate to YouTube. Google Privacy Policy (https://policies.google.com/privacy) and YouTube Terms (https://www.youtube.com/t/terms) apply. scripting runs playback controls in YouTube tabs; storage persists preferences; the www.youtube.com host permission enables matching tab access. identity enables Chrome OAuth; www.googleapis.com and oauth2.googleapis.com enable official API requests and revocation. No downloads, cookies or all-sites permissions.

To remove data, close YouTube tabs and uninstall the extension. If browser session restoration preserves page session data, clear YouTube site data; this also affects your YouTube sign-in. The local development demo uses simulated data and separate localStorage and is excluded from the distribution archive.


문의 / Contact: https://github.com/Muring/youtube-tab-controller-public/issues (계정 토큰·비공개 목록 내용을 게시하지 마세요. / Never post account tokens or private playlist data.)


확장 프로그램 제거만으로 Google 계정의 권한이 철회되지는 않습니다. 제거 전에 설정에서 연결을 해제하거나 Google 연결 관리에서 직접 삭제하세요. / Uninstalling alone does not revoke Google authorization. Disconnect in Settings first or remove access through Google connections.


앱 업데이트만으로 새로운 Google 권한이 승인되지는 않습니다. 기존 조회 전용 연결은 편집 시 추가 승인하거나 연결 해제 후 다시 연결할 수 있습니다. / Updating the extension does not grant new Google permissions. Existing read-only connections can approve an upgrade when editing, or disconnect and reconnect.

공개 안내 사이트는 GitHub Pages로 제공됩니다. 사이트에는 자체 분석 도구·로그인·쿠키 설정 코드가 없으며, GitHub의 호스팅 서비스는 접속 정보 등을 처리할 수 있습니다. https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement / The public information site is hosted on GitHub Pages, without our own analytics, login or cookie-setting scripts. GitHub may process connection information as its hosting provider; see its privacy statement above.
