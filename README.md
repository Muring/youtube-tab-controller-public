# YouTube Tab Controller Public

[English](README.en.md) · 0.1.0 공개 준비판

기존 PC 위젯의 디자인과 재생 제어를 유지하는 별도 공개판입니다. YouTube·Google과 무관한 독립 프로젝트입니다.

## 유지한 기능

- 열린 영상 탭 목록, 탭 이동·닫기, 재생/일시정지, ±10초 이동, 진행 바 탐색, 이전/다음 영상
- 음량·음소거, 한 탭만 재생, 반복·랜덤, PC의 기본 PiP, 키보드 단축키
- 페이지에 로드된 현재 재생목록과 곡 선택, 믹스 목록 이어보기
- 큰 화면·컴팩트 화면, 밝게·어둡게·시스템, 6가지 색, 한국어·영어
- 썸네일과 YouTube 제공 이미지 확대, 고정 크기 화면과 내부 목록 스크롤

## 공개판에서 달라진 부분

- 휴대폰 연동·도우미 서버·APK는 포함하지 않습니다.
- 자동 재개, 영상 장면 추출, 이미지 파일 저장과 다운로드 단축키를 제외했습니다.
- 저장 버튼은 **YouTube에서 저장**으로 바뀌어 원래 영상 탭을 엽니다. 저장 동작은 YouTube에서 직접 선택합니다.
- 내 재생목록은 YouTube 재생목록 페이지로, 채널 이름은 해당 YouTube 채널로 연결합니다. 채널 주소를 확인할 수 없으면 원래 영상 탭으로 이동합니다.
- 비공개 API와 계정 인증 코드를 포함하지 않습니다. 공식 Data API 연동은 후속 범위입니다.

## 설치·미리보기·검증

Chrome의 `chrome://extensions`에서 개발자 모드를 켜고 **압축해제된 확장 프로그램 로드**로 이 폴더를 선택합니다. 툴바 아이콘이나 `Alt+Shift+Y`로 엽니다. [개인정보 안내](PRIVACY.md)를 확인하세요.

Node.js 20+, Python 3, Playwright Chromium이 필요합니다.

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run dev
```

미리보기: http://127.0.0.1:4188/?demo=1 (영어: `&lang=en`). **DEMO**는 가상 탭 화면이며 실제 탭을 제어하지 않습니다. 테스트 브라우저는 `CHROMIUM_PATH`로 지정할 수 있습니다.

Playwright 검사에는 모의 Chrome API 화면과 실제로 로드한 확장 프로그램의 오프라인 YouTube 형태 페이지 검사가 포함됩니다. 실제 YouTube 페이지·광고 상태·네이티브 PiP는 수동 검증이 별도로 필요합니다. 빌드는 명시한 제품 파일만 dist ZIP으로 묶고 SHA-256 파일을 만듭니다. 개발 자료·개인용 이력·APK는 포함하지 않습니다.

## 공개 상태

[GitHub 공개 저장소](https://github.com/Muring/youtube-tab-controller-public)에서 소스를 제공합니다. Chrome 웹 스토어에는 제출하지 않았습니다. 자동 검사와 미리보기 검토를 진행했으며, 실제 YouTube·광고·네이티브 PiP 수동 검증은 남아 있습니다. 이 분리는 약관 준수나 스토어 승인을 보증하지 않습니다.

MIT 라이선스. 기존 프로젝트의 PC 코드와 디자인을 기반으로 공개 범위를 분리했습니다.
