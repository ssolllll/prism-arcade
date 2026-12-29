# PRISM ARCADE — 구글 플레이 스토어 10분 등록 복붙 키트

이 문서만 그대로 따라 하면 **Android Studio 설치 없이** 오늘 바로 Google Play Console에 `PRISM ARCADE`를 등록(비공개 테스트 시작)할 수 있습니다.

---

## STEP 1. 본인 이메일 · 패키지 ID 1명령 적용 (1분)

터미널에서 본인 이메일과 원하는 패키지 ID(예: `com.본인이름.prismarcade`)를 넣어 실행하세요:

```powershell
cd C:\Users\songs\OneDrive\Desktop\AI_STUDY\prism-blast
npm run configure -- --email=본인이메일@gmail.com --appId=com.본인이름.prismarcade --domain=https://prism-arcade.pages.dev
npm run build
```

---

## STEP 2. 무료 HTTPS 호스팅 배포 — Cloudflare Pages (2분)

1. [https://dash.cloudflare.com](https://dash.cloudflare.com) 무료 가입/로그인
2. 좌측 메뉴 **Workers & Pages → Create → Pages → Upload assets**
3. 프로젝트명 입력 (예: `prism-arcade`) 후 `C:\Users\songs\OneDrive\Desktop\AI_STUDY\prism-blast\dist` 폴더를 그대로 드래그 앤 드롭 → **Deploy site**
4. 발급된 주소(예: `https://prism-arcade.pages.dev`)와 개인정보처리방침 주소(`https://prism-arcade.pages.dev/privacy.html`)가 정상 열리는지 확인!

---

## STEP 3. PWABuilder로 구글 플레이용 `.aab` 파일 생성 (3분)

1. [https://www.pwabuilder.com](https://www.pwabuilder.com) 접속 → 방금 발급된 HTTPS URL 입력 → **Start**
2. Manifest / Service Worker / Screenshots 점수가 녹색으로 통과 확인 후 **Package For Stores** 클릭
3. **Android (Google Play)** → **Generate Package** 클릭:
   - **Package ID**: STEP 1에서 정한 `com.본인이름.prismarcade` 입력
   - **App name**: `PRISM ARCADE`
   - **Signing key**: `New` 선택 (생성되는 `.keystore` 파일과 비밀번호는 **반드시 안전하게 백업!**)
4. 다운로드된 ZIP 압축 해제:
   - **`*.aab` 파일**: Google Play Console에 업로드할 최종 앱 파일
   - **`assetlinks.json` 안의 SHA-256 지문**: 아래 명령어로 `.well-known/assetlinks.json`에 반영 후 STEP 2에 `dist/` 재업로드하면 앱 실행 시 크롬 주소창이 100% 사라집니다!
   ```powershell
   npm run configure -- --sha256=여기에_SHA256_지문_붙여넣기
   npm run build
   ```
   *(※ Google Play Console 업로드 후 **설정 → 앱 무결성 → 앱 서명 키 인증서**의 SHA-256도 함께 넣으면 출시 버전에서도 주소창이 완벽히 숨겨집니다.)*

---

## STEP 4. Google Play Console 복붙 입력 데이터

### 1) 스토어 등록정보 (한국어)
- **앱 이름 (최대 30자)**:
  `PRISM ARCADE - 7종 무료 오프라인 게임`
- **간단한 설명 (최대 80자)**:
  `멜론 드롭·고양이 머지·블록 퍼즐·탄막 서바이버 등 7종 인기 아케이드를 과금 없이 무료로!`
- **자세한 설명**:
  ```
  회원가입·강제 과금 없이 가볍게 즐기는 7종 통합 무료 아케이드, PRISM ARCADE!

  [포함된 7가지 게임]
  1. 멜론 드롭 (MELON DROP) — 11단계 과일 물리 합성 + 5가지 전용 모드(클래식·60초 스피드·저중력·폭탄 러시·오늘의 시드)
  2. 고양이 머지 (NEKO MERGE) — 11단계 귀여운 고양이 합성 + 캣닢 피버 ×2.5 + 우주 둥둥냥 모드
  3. 프리즘 블라스트 (PRISM BLAST) — 16종 유물 × 6대 시너지 · 능동 보스 4종 · 4단계 난이도 & 커스텀 변형자(HEAT 0~4) 로그라이크 블록 퍼즐
  4. 플로우 팩토리 (FLOW FACTORY) — 컨베이어 컬러 슈터 퍼즐 & 빙결 장갑 타일
  5. 노바 서바이버 (NOVA SURVIVOR) — 원핑거 탄막 서바이버 & 프리즘 대시
  6. 오브 머지 (ORB MERGE) — 신성기하학 크리스털 물리 합성 & 횡풍 모드
  7. 프리즘 포지 (PRISM FORGE) — 4영웅 방치형 미니 RPG & 환생 시스템

  [특징]
  • 인터넷 없이도 오프라인 플레이 완벽 지원
  • 7종 게임 통합 아케이드 랭크 · 18종 트로피 · 44종 도감 수집
  • 과금 유도·확률형 유료 뽑기 없음 (100% 무료 플레이)
  ```

### 2) 스토어 그래픽 업로드 파일 위치 (이미 생성 완료!)
- **앱 아이콘 (512×512)**: `assets/icon-512.png`
- **그래픽 이미지 (1024×500)**: `assets/feature-graphic-1024x500.png`
- **휴대전화 스크린샷 (4장)**:
  - `assets/screenshots/mobile-1-home.png`
  - `assets/screenshots/mobile-2-melon.png`
  - `assets/screenshots/mobile-3-neko.png`
  - `assets/screenshots/mobile-4-blast.png`
- **태블릿/와이드 스크린샷**: `assets/screenshots/desktop-1-home.png`

### 3) 심사 설문 정답표 (거절 방지 핵심!)
| 항목 | 권장 입력값 |
|---|---|
| **개인정보처리방침 URL** | `https://본인도메인/privacy.html` |
| **앱 액세스 권한** | `모든 기능에 특별한 액세스 권한 없이 이용 가능` |
| **광고 포함 여부** | 광고 없이 시작 시 `아니요` / AdSense·AdMob 연결 시 `예` |
| **콘텐츠 등급 (IARC)** | 폭력·선정·도박·현금결제·채팅 모두 `아니요` → **전체이용가 자동 발급** |
| **타겟 연령층** | **`만 13세 이상` (13–15, 16–17, 18+)** 선택 *(※ 만 13세 미만을 체크하면 '가족 정책' 추가 심사가 까다롭게 걸리므로 반드시 13세 이상으로 설정 권장)* |
| **데이터 안전 (Data Safety)** | 광고 미연동 시: `데이터 수집 안 함` / AdMob·AdSense 연동 시: `기기 또는 기타 ID` → `광고 또는 마케팅` 목적 수집(제3자 SDK) 체크 |

### 4) 신규 개인 계정 필수: 14일 비공개 테스트
1. Play Console → **테스트 → 비공개 테스트** 트랙에 `.aab` 업로드
2. 이메일 목록에 테스터 **최소 12명** 등록 후 옵트인 링크 공유 → **14일 유지** 후 프로덕션 출시 신청!
