# Tab Controller for YouTube

[English](README.en.md) · 0.2.5 공개 테스트판

기존 PC 위젯의 디자인과 재생 제어를 유지하는 별도 공개판입니다. YouTube·Google과 무관한 독립 프로젝트입니다.

> 이 도구를 사용할 때 [YouTube 이용약관](https://www.youtube.com/t/terms)과 관련 법령을 지키는 책임은 사용자에게 있습니다. 소프트웨어는 보증 없이 제공되며, 제작자의 책임은 법이 허용하는 범위에서 제한됩니다. 아래 [안내 및 라이선스](#안내-및-라이선스)를 확인하세요.

## 유지한 기능

- 열린 영상 탭 목록, 탭 이동·닫기, 재생/일시정지, ±10초 이동, 진행 바 탐색, 이전/다음 영상
- 음량·음소거, 한 탭만 재생, 반복·랜덤, PC의 기본 PiP, 키보드 단축키
- 페이지에 로드된 현재 재생목록과 곡 선택, 믹스 목록 이어보기
- 큰 화면·컴팩트 화면, 밝게·어둡게·시스템, 6가지 색, 한국어·영어
- 썸네일과 YouTube 제공 이미지 확대, 고정 크기 화면과 내부 목록 스크롤

## 공개판에서 달라진 부분

- 휴대폰 연동·도우미 서버·APK는 포함하지 않습니다.
- 자동 재개, 영상 장면 추출, 이미지 파일 저장과 다운로드 단축키를 제외했습니다.
- 설정의 Google 연결 후 내 재생목록 조회·곡 목록·저장 체크박스·비공개 목록 생성·곡 우클릭 삭제를 공식 YouTube Data API로 처리합니다. 계정 목록과 저장 화면은 기존 위젯 내부에 표시됩니다.
- Google OAuth는 사용자가 연결 버튼을 누르면 Google 동의 화면을 통해 조회·편집 권한을 함께 요청합니다. 개인정보 안내와 약관은 설정의 링크에서 확인할 수 있습니다. 새 연결은 한 번의 승인으로 조회·저장·삭제·목록 생성을 사용할 수 있습니다. 기존 조회 전용 연결은 첫 편집 시 권한을 추가 요청합니다. 채널 이름은 계속 YouTube 채널 페이지로 연결합니다.
- 계정 데이터는 실행 중 메모리에만 보관하며, 연결 해제 시 지우고 Google 권한 철회를 요청합니다. 나중에 볼 동영상·시청 기록은 지원하지 않습니다.
- 최근 조회한 계정 재생목록과 영상 목록은 최대 1분 동안 재사용해 다시 열 때의 대기를 줄입니다. 목록을 수정하거나 계정 연결을 해제하면 조회 캐시를 지웁니다. YouTube에서 직접 수정한 내용은 캐시 만료 후 다시 조회할 때 반영됩니다.
- 공개 ZIP과 소스에는 제작자의 OAuth 클라이언트 ID·확장 공개 키·프로젝트 설정이 들어 있지 않습니다. 다운로드한 ZIP은 계정 연결 없이 PC 제어를 사용할 수 있습니다. [OAuth 설정 안내](OAUTH-SETUP.md)를 따라 구성한 빌드에서 계정 기능을 사용하세요. 비공개 API·로그인 쿠키는 사용하지 않습니다.

## 설치·미리보기·검증

[공개 릴리스](https://github.com/Muring/youtube-tab-controller-public/releases/tag/v0.2.5)의 ZIP을 풀고, Chrome의 `chrome://extensions`에서 개발자 모드를 켠 뒤 **압축해제된 확장 프로그램 로드**로 해당 폴더를 선택합니다. 툴바 아이콘이나 `Alt+Shift+Y`로 엽니다. 이 ZIP에는 Google 연결 설정이 없으며, 계정 기능을 쓰려면 소스를 내려받아 [oauth.example.json](oauth.example.json)과 [OAuth 설정 안내](OAUTH-SETUP.md)에 따라 본인의 프로젝트로 빌드해야 합니다. [개인정보 안내](https://muring.github.io/youtube-tab-controller-public/privacy.html)와 [이용약관](https://muring.github.io/youtube-tab-controller-public/terms.html)을 확인하세요.

일반 ZIP 설치에는 Node.js·Python·개발 도구가 필요하지 않습니다. 릴리스의 **Assets → `youtube-tab-controller-public-0.2.5.zip`**을 받으세요. **Source code (zip)**은 개발·개인 OAuth 설정용 소스입니다. Chrome에서 선택할 폴더 바로 안에 `manifest.json`이 있어야 합니다. 설치 폴더는 이후에도 삭제하지 마세요. 설치 전에 열어 둔 YouTube 탭이 인식되지 않으면 해당 탭을 새로고침하세요.

### 소스 개발·미리보기

아래 명령은 소스를 개발하거나 테스트할 때만 사용합니다. Node.js 20+, Python 3, Playwright Chromium이 필요합니다.

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run dev
```

미리보기: http://127.0.0.1:4188/?demo=1 (영어: `&lang=en`). **DEMO**는 가상 탭 화면이며 실제 탭을 제어하지 않습니다. 테스트 브라우저는 `CHROMIUM_PATH`로 지정할 수 있습니다.

Playwright 검사에는 모의 Chrome API 화면과 실제로 로드한 확장 프로그램의 오프라인 YouTube 형태 페이지 검사가 포함됩니다. 실제 YouTube 페이지·광고 상태·네이티브 PiP는 수동 검증이 별도로 필요합니다. 기본 공개 빌드는 `youtube-tab-controller-public-버전.zip`입니다. 본인의 OAuth 설정을 명시한 로컬 빌드에는 `-configured.zip`을 붙이며 공개 릴리스에 올리지 않습니다. 빌드는 명시한 제품 파일만 dist ZIP으로 묶고 SHA-256 파일을 만듭니다. 개발 자료·개인용 이력·APK는 포함하지 않습니다.

## 공개 상태

[0.2.5 공개 테스트 릴리스](https://github.com/Muring/youtube-tab-controller-public/releases/tag/v0.2.5)를 제공합니다. Chrome 웹 스토어에는 제출하지 않았습니다. 자동 테스트 36개가 통과했습니다. 개인 설정 빌드의 실제 Google 권한 승인은 0.2.4에서 확인했으며, 0.2.5 공개 ZIP에는 OAuth 설정이 없습니다. 실제 YouTube·광고·네이티브 PiP 전체 수동 검증은 남아 있습니다.

제작자의 Google 프로젝트를 공유하는 로그인 서비스는 제공하지 않습니다. 계정 기능은 각 사용자가 [자신의 OAuth 프로젝트를 설정](OAUTH-SETUP.md)해 사용합니다. 본인 프로젝트가 테스트 상태라면 본인 계정을 테스트 사용자로 등록하세요. 이 공개는 Google 검증·스토어 승인이나 약관 준수를 보증하지 않습니다.

[앱 소개](https://muring.github.io/youtube-tab-controller-public/) · [개인정보처리방침](https://muring.github.io/youtube-tab-controller-public/privacy.html) · [이용약관](https://muring.github.io/youtube-tab-controller-public/terms.html)

## 안내 및 라이선스

- Google 또는 YouTube가 제작·승인·후원하지 않은 비공식 도구입니다. YouTube는 Google LLC의 상표입니다.
- YouTube 이용약관과 관련 법령을 준수하고, 본인에게 권한이 있는 계정·콘텐츠에 사용하는 책임은 사용자에게 있습니다.
- 소프트웨어는 **있는 그대로(AS IS), 어떠한 보증도 없이** 제공됩니다. 관련 법이 허용하는 최대 범위에서 제작자와 저작권자는 사용 또는 사용 불가로 발생하는 청구·손해 등에 대해 책임을 지지 않습니다. 법률상 배제하거나 제한할 수 없는 책임까지 배제하는 것은 아닙니다.
- [MIT 라이선스](LICENSE)에 따라 사용·수정·배포할 수 있으며, 저작권 표시와 라이선스 문구를 함께 유지해야 합니다.

MIT 라이선스. 기존 프로젝트의 PC 코드와 디자인을 기반으로 공개 범위를 분리했습니다.
