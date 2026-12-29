# PRISM ARCADE — 배포 및 앱 스토어 출시 가이드 (v7.0)

`PRISM ARCADE`는 **1개의 코드베이스**로 아래 4가지 채널에 모두 배포할 수 있도록 세팅되어 있습니다.

---

## 0. 프로덕션 빌드 (`dist/` 생성)

```powershell
cd C:\Users\songs\OneDrive\Desktop\AI_STUDY\prism-blast
npm run build
```

`dist/` 폴더에 배포에 필요한 파일(`index.html`, `privacy.html`, `manifest.webmanifest`, `sw.js`, `ads.txt`, `robots.txt`, `src/`, `styles/`, `assets/` PNG 아이콘·OG 커버)만 깔끔하게 정리됩니다.

---

## 1. 공개 웹 + PWA 배포 & Google AdSense 승인 (3분 완성)

### A. 무료 HTTPS 호스팅 배포 (택 1)
- **Cloudflare Pages (추천)**: Dashboard → Pages → Upload Assets → `dist/` 폴더 드래그 앤 드롭 (무제한 대역폭·자동 HTTPS)
- **Netlify Drop**: https://app.netlify.com/drop → `dist/` 폴더 드래그 앤 드롭
- **GitHub Pages**: `dist/` 내용을 리포지토리에 푸시 후 Pages 활성화

### B. Google AdSense 실제 광고 연결
1. 배포된 도메인으로 Google AdSense 신청 (개인정보처리방침 URL: `https://내도메인/privacy.html`)
2. 승인 후 2개 파일만 수정하고 `npm run build` 후 재업로드:
   - `ads.txt`: `pub-0000000000000000` → 본인 Publisher ID로 교체
   - `src/meta/adManager.js`: `AD_CONFIG.publisherId`, `AD_CONFIG.slots`, `AD_CONFIG.enabled = true`

---

## 2. 안드로이드 Google Play 스토어 출시 (Capacitor `.aab` + Google AdMob)

`src/meta/adManager.js`가 **웹에서는 AdSense, 네이티브 앱에서는 자동으로 Google AdMob**으로 분기하도록 이미 구현되어 있습니다 (WebView AdSense 정책 위반 방지).

### 1회 초기 세팅 (PC에 Node.js + Android Studio 설치 필요)
```powershell
cd C:\Users\songs\OneDrive\Desktop\AI_STUDY\prism-blast
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/haptics @capacitor/app @capacitor/status-bar @capacitor-community/admob
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

### 스토어 제출 전 법적·정책 필수 체크리스트 (`npm run preflight`)
제출 직전 아래 명령어로 누락된 본인 정보·법적 장치를 자동 점검하세요:
```powershell
npm run preflight
npm run qa
```
1. **`src/meta/releaseConfig.js` 1곳 수정**:
   - `contactEmail` → 실제 본인 운영 이메일 (자동으로 `privacy.html`에 반영됨)
   - `appId` → 본인 도메인 역순 번들 ID (`capacitor.config.json`의 `appId`와 동일하게 맞춤)
   - `adMob` → Google 테스트 ID를 본인 실제 **AdMob 배너/보상형 단위 ID**로 교체 후 `testing: false`
2. **Android (`android/app/src/main/AndroidManifest.xml`)**:
   ```xml
   <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"/>
   ```
3. **iOS (`ios/App/App/Info.plist`)**:
   - `GADApplicationIdentifier`: 본인 AdMob iOS App ID
   - `NSUserTrackingUsageDescription`: `"무료 게임 운영을 위해 맞춤형 광고를 제공하는 데 기기 식별자를 사용합니다."`
   - `SKAdNetworkItems`: Google AdMob 공식 SKAdNetwork ID 목록 추가
4. **Google AdMob 콘솔 → 개인정보 보호 및 메시지**:
   - **유럽 규정(GDPR/UMP)** 메시지 활성화 (코드의 `adManager.js`가 자동으로 동의 팝업 + 로비 `광고·개인정보 설정` 철회 버튼을 연동합니다).
5. **스토어 콘솔 설문 기입 가이드**:
   - **Google Play 데이터 안전(Data Safety)**: 자체 서버 수집 없음, 단 **Google AdMob SDK가 '기기 또는 기타 ID(광고 ID)'를 광고/마케팅 목적으로 수집**함을 체크.
   - **연령 등급(IARC)**: 폭력/도박/유료 확률형 아이템 없음 → **전체이용가(All / 4+)** 자동 부여.
   - **스토어 그래픽**: `assets/icon-512.png`, `assets/feature-graphic-1024x500.png` 포함 완료.
6. Android Studio → **Build > Generate Signed Bundle / APK > Android App Bundle (`.aab`)** 빌드 후 Google Play Console 업로드 (신규 개인 계정은 비공개 테스트 12명 × 14일 통과 후 정식 출시).

---

## 3. 아이폰 Apple App Store 출시 (Capacitor iOS)

macOS + Xcode 환경에서 동일하게 진행합니다:
```bash
npm install @capacitor/ios
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```
- `Info.plist`에 `GADApplicationIdentifier` (AdMob iOS App ID)와 `NSUserTrackingUsageDescription` (ATT 추적 안내 문구) 추가 후 Xcode에서 Archive → App Store Connect 업로드.

---

## 4. HTML5 게임 포털 (`itch.io`) 즉시 업로드

`npm run build` 후 `dist/` 내부 파일들을 ZIP으로 압축해 https://itch.io 에 `HTML` 프로젝트로 업로드하면 1분 만에 전 세계 공개됩니다.

---

## 5. 게임별 단독 앱(Standalone) 분리 빌드

통합 7종 앱(`dist/`) 외에도 인기 게임 1개만 단독 앱으로 떼어내 스토어에 올릴 수 있습니다 (상단 7종 전환 바 자동 숨김 + 단독 `manifest.webmanifest` 자동 생성):

```powershell
npm run build:melon   # dist-melon/ (MELON DROP 5모드 단독 앱)
npm run build:neko    # dist-neko/  (NEKO MERGE 5모드 단독 앱)
npm run build:blast   # dist-blast/ (PRISM BLAST 단독 앱)
```
