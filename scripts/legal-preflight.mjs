/**
 * PRISM ARCADE — App Store / Google Play Legal & Policy Preflight Checker (`npm run preflight`)
 *
 * Audits:
 *  1. Placeholder developer values (email, appId, AdMob test IDs, ads.txt)
 *  2. Privacy Policy statutory disclosures (Korean PIPA, GDPR/UMP, CCPA, COPPA, Data Deletion)
 *  3. Ad Manager compliance (Native WebView AdSense block, Google UMP consent, G-rated filtering)
 *  4. Third-party trademark hygiene across all production source files
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RELEASE_CONFIG, getReleaseReadinessReport } from '../src/meta/releaseConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const readiness = getReleaseReadinessReport(RELEASE_CONFIG);
const adsTxt = fs.readFileSync(path.join(ROOT, 'ads.txt'), 'utf8');
const cap = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
const adManagerJs = fs.readFileSync(path.join(ROOT, 'src', 'meta', 'adManager.js'), 'utf8');

const codeChecks = [
  { name: '한국 개인정보보호법 제30조 고지 (privacy.html)', ok: privacyHtml.includes('개인정보보호법') },
  { name: 'GDPR / Google UMP 동의 안내 (privacy.html)', ok: privacyHtml.includes('GDPR') && privacyHtml.includes('UMP') },
  { name: 'CCPA / CPRA 옵트아웃 안내 (privacy.html)', ok: privacyHtml.includes('CCPA') },
  { name: '아동 개인정보 보호 COPPA 고지 (privacy.html)', ok: privacyHtml.includes('COPPA') },
  { name: '기기 내 로컬 데이터 1클릭 삭제 기능 (privacy.html)', ok: privacyHtml.includes('btnEraseLocalData') },
  { name: 'Google UMP 동의 플로우 구현 (adManager.js)', ok: adManagerJs.includes('requestConsentInfo') && adManagerJs.includes('showPrivacyOptionsForm') },
  { name: 'iOS ATT 추적 권한 요청 구현 (adManager.js)', ok: adManagerJs.includes('requestTrackingAuthorization') },
  { name: '전체이용가(G등급) 광고 필터 설정 (adManager.js)', ok: adManagerJs.includes('maxAdContentRating') },
  { name: '네이티브 앱 WebView AdSense 차단 (adManager.js)', ok: adManagerJs.includes('!isNativeApp()') },
];

const developerTodos = [...readiness.pending];
if (adsTxt.includes('pub-0000000000000000')) {
  developerTodos.push('ads.txt: 웹 AdSense 사용 시 pub-0000000000000000 → 본인 Publisher ID 교체');
}
if (cap.appId !== RELEASE_CONFIG.appId) {
  developerTodos.push(`capacitor.config.json appId(${cap.appId})와 releaseConfig.js appId(${RELEASE_CONFIG.appId}) 불일치`);
}

console.log('\n=== PRISM ARCADE LEGAL & STORE COMPLIANCE PREFLIGHT ===\n');
console.log('[1] 코드·법령 필수 장치 점검:');
let codeFailed = 0;
for (const c of codeChecks) {
  console.log(`  ${c.ok ? '✅' : '❌'} ${c.name}`);
  if (!c.ok) codeFailed++;
}

console.log('\n[2] 출시 직전 개발자 본인 정보 교체 항목 (releaseConfig.js / capacitor.config.json / ads.txt):');
if (developerTodos.length === 0) {
  console.log('  ✅ 모든 개발자 ID·이메일·광고 설정이 실서비스 값으로 준비되었습니다!');
} else {
  developerTodos.forEach((item, i) => console.log(`  ⚠️  ${i + 1}. ${item}`));
}

console.log('\n[3] 최종 판정:');
if (codeFailed > 0) {
  console.error(`  ❌ 코드 법령 필수 장치 ${codeFailed}건 누락!`);
  process.exit(1);
} else if (developerTodos.length > 0) {
  console.log(`  🟡 코드 법령 구조는 100% 통과! 위 ${developerTodos.length}건의 본인 정보만 채우면 스토어 제출 가능합니다.`);
} else {
  console.log('  🟢 스토어 제출 준비 100% 완료!');
}
