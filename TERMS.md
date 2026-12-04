# 이용 안내 및 약관 / Terms of Use

2026-12-04

## 서비스와 운영

Tab Controller for YouTube는 Muring이 공개 소스로 제공하는 독립적인 PC용 Chrome 확장 프로그램입니다. Google 또는 YouTube의 공식 제품이 아니며 이들로부터 후원이나 승인을 받았다는 의미가 아닙니다.

열린 YouTube 탭의 재생을 제어하고, 선택적으로 Google 계정을 연결해 공식 YouTube Data API로 재생목록을 조회·편집합니다. 본인에게 접근 권한이 있는 계정과 콘텐츠에 사용하세요. YouTube 이용약관(https://www.youtube.com/t/terms)과 Google의 관련 정책이 함께 적용됩니다.

## 계정 연결과 변경 작업

일반 재생 제어에는 별도 Google OAuth 연결이 필요하지 않습니다. 계정 재생목록을 연결하면 조회·편집을 지원하는 권한을 한 번에 요청합니다. 기존 조회 전용 연결은 첫 편집 시 권한을 추가 요청하며, 추가 권한을 거절해도 기존 조회 기능은 유지됩니다.

사용자가 요청한 재생목록 변경은 Google 계정에 반영됩니다. 승인 화면에서 사용할 계정과 권한을 확인하세요. 연결을 해제해도 이미 실행한 재생목록 변경이 되돌려지지는 않습니다. Google에서 부여된 권한의 범위와 데이터 처리 방법은 개인정보처리방침에 설명합니다.

## 사용 책임과 보증·책임 제한

YouTube 이용약관과 관련 법령을 준수하고, 권한이 있는 계정·콘텐츠에 사용하는 책임은 사용자에게 있습니다. 소프트웨어는 있는 그대로(AS IS), 어떠한 보증도 없이 제공됩니다. 관련 법이 허용하는 최대 범위에서 제작자와 저작권자는 사용 또는 사용 불가로 발생하는 청구·손해 등에 대해 책임을 지지 않습니다. 법률상 배제하거나 제한할 수 없는 책임까지 배제하는 것은 아닙니다.

## 제공 범위와 문의

현재 공개 소스와 테스트 빌드는 개발 중입니다. Google API 사용량 한도, 서비스 변경 또는 네트워크 상태에 따라 기능이 제한될 수 있습니다. 별도 유료 구독이나 서비스 수준 보장은 제공하지 않습니다. 소프트웨어 사용·수정·배포 조건은 저장소의 MIT 라이선스를 따릅니다: https://github.com/Muring/youtube-tab-controller-public/blob/main/LICENSE

문제 신고와 문의: https://github.com/Muring/youtube-tab-controller-public/issues . 공개 이슈에 비밀번호·토큰·비공개 재생목록 내용을 게시하지 마세요. 이 안내의 변경 사항은 공개 저장소에서 확인할 수 있습니다.

## English

Tab Controller for YouTube is an independent, open-source Chrome extension for PCs provided by Muring. It is not an official Google or YouTube product and does not imply their sponsorship or endorsement.

It controls playback in open YouTube tabs. Optional Google authorization enables playlist reads and edits through the official YouTube Data API. Use only accounts and content you are authorized to access. YouTube Terms of Service (https://www.youtube.com/t/terms) and applicable Google policies also apply.

Basic playback controls do not require separate OAuth authorization. Account connection requests access for both reading and editing in one consent flow. Existing read-only connections request an upgrade on their first edit; declining that upgrade preserves their read access. Requested playlist changes affect your Google account. Check the account and permissions on the consent screen. Disconnecting does not undo previous playlist changes. The Privacy Policy explains Google's permission scope and data handling.

Users are responsible for complying with YouTube’s terms and applicable law. The software is provided AS IS, without warranty of any kind. To the maximum extent permitted by applicable law, the authors and copyright holders are not liable for claims or damages arising from use or inability to use the software. This does not exclude or limit liability that cannot legally be excluded or limited.

The current public source and test builds are under development. API quotas, service changes and network conditions may limit availability. There is no paid subscription or service-level guarantee. The repository's MIT license governs use, modification and distribution of the software: https://github.com/Muring/youtube-tab-controller-public/blob/main/LICENSE

Contact and issues: https://github.com/Muring/youtube-tab-controller-public/issues . Do not post passwords, tokens or private playlist contents in public issues. Changes to these terms are available in the public repository.
