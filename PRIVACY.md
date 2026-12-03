# 개인정보 안내 / Privacy

0.1.0 · 2026-12-03

이 확장 프로그램은 YouTube·Google과 무관한 독립적인 PC 탭 컨트롤러입니다.

- 열린 YouTube 영상 탭의 주소·제목·채널·재생 상태·시간·음량과 페이지에 표시된 재생목록을 읽습니다. 사용자 조작으로 해당 페이지의 재생·탐색·음량·반복·랜덤·PiP를 제어하며, 한 탭만 재생 설정이 켜져 있으면 다른 영상 탭을 일시정지합니다.
- 모드·테마·밝기·한 탭만 재생 설정과 마지막으로 선택하거나 재생한 탭 ID는 확장 프로그램의 chrome.storage.local/localStorage에 저장합니다. 재생목록 열림 상태도 로컬에 보관합니다.
- 반복·랜덤 상태, 재생 순서 및 믹스에서 지나간 영상 정보(영상 ID·제목·채널, 최대 200개)는 YouTube 탭의 sessionStorage에 보관합니다. 해당 페이지의 스크립트에서도 접근 가능한 저장소이며, 탭을 닫으면 세션 데이터가 제거됩니다.
- 확장 프로그램 자체 서버·분석 도구·계정 인증·쿠키 읽기·비공개 API 호출은 없습니다. 자체 서버로 데이터를 전송하거나 브라우저 동기화 저장소를 사용하지 않습니다.
- 썸네일과 확대 이미지는 YouTube의 i.ytimg.com에서 불러옵니다. 해당 이미지 요청에는 영상 ID가 포함되고 YouTube 측에 IP 주소 등 일반 접속 정보가 전달됩니다. 이를 파일로 저장하거나 영상 프레임을 추출하지 않습니다.
- 저장·내 재생목록·채널 버튼은 YouTube 페이지로 연결합니다. 계정 목록 조회·편집·로그인은 사용자가 YouTube에서 직접 진행하며 해당 서비스의 개인정보처리방침이 적용됩니다.
- scripting 권한은 YouTube 탭에 재생 제어 코드를 실행하는 데, storage 권한은 설정 저장에, www.youtube.com 호스트 권한은 해당 탭 조회와 제어에 사용합니다. 다운로드·쿠키·전체 사이트 접근 권한은 없습니다.
- 데이터 삭제: YouTube 탭을 닫고 확장 프로그램을 제거하면 해당 세션 데이터와 확장 프로그램 로컬 데이터가 제거됩니다. 사이트의 세션 복원 동작에 따라 남는 데이터는 YouTube 사이트 데이터를 삭제해 지울 수 있습니다. 사이트 데이터 삭제는 YouTube 로그인에도 영향을 줍니다.

## English

An independent PC tab controller, not affiliated with YouTube or Google.

The extension reads open YouTube video tab URLs, titles, channels, playback state/time/volume and playlists displayed in the page. User actions control playback, seeking, volume, repeat, shuffle and native PiP. When enabled, single-tab playback pauses other video tabs.

Layout, theme, appearance, single-tab preference and last selected/started tab IDs are stored in extension chrome.storage.local/localStorage, along with whether the playlist panel was open. Repeat/shuffle state, play order and previously shown mix entries (video IDs, titles and channels, up to 200) are stored in the YouTube tab's sessionStorage, which is also accessible to that page's scripts. Closing the tab removes session data.

No extension-owned server, analytics, account authentication, cookie reading or undocumented API requests. The extension does not transmit data to its own servers or use browser sync storage. Thumbnail and enlarged image requests go to YouTube's i.ytimg.com, include video IDs, and disclose ordinary connection information such as your IP address to YouTube. Images are not downloaded as files and video frames are not extracted.

Save, account playlist and channel actions navigate to YouTube. Account access and edits are performed there by the user, under that service's privacy policy. scripting runs playback controls in YouTube tabs; storage persists preferences; the www.youtube.com host permission enables matching tab access. No downloads, cookies or all-sites permissions.

To remove data, close YouTube tabs and uninstall the extension. If browser session restoration preserves page session data, clear YouTube site data; this also affects your YouTube sign-in. The local development demo uses simulated data and separate localStorage and is excluded from the distribution archive.
