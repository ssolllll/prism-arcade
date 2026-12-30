/**
 * PRISM ARCADE — Single Source of Truth for App Store / Play Store / Web Release Compliance.
 *
 * Before submitting to Google Play or Apple App Store, update the placeholder values below:
 *  1. `contactEmail` -> your real support email
 *  2. `websiteUrl`   -> your real HTTPS domain hosting index.html & privacy.html
 *  3. `appId`        -> reverse-domain ID matching capacitor.config.json
 *  4. `adMob`        -> replace Google test IDs with your live AdMob IDs and set `testing: false`
 *  5. `adSense`      -> for Web/PWA monetization, set `publisherId`, `slots`, and `enabled: true`
 */

export const RELEASE_CONFIG = {
  appName: 'PRISM ARCADE',
  appId: 'com.jasdfkl7.prismarcade',
  contactEmail: 'jasdfkl7@gmail.com',
  websiteUrl: 'https://arcade.hslab.ai.kr',

  // Content & Privacy Compliance Defaults (Apple ATT / Google UMP / COPPA / Family-Safe Ads)
  privacy: {
    requireUmpConsent: true,
    tagForChildDirectedTreatment: false,
    tagForUnderAgeOfConsent: false,
    maxAdContentRating: 'G', // Strict G-rated general-audience ad filtering
  },

  // 1) Web / PWA — Google AdSense (shared with hslab.ai.kr)
  // Fill real slot IDs from AdSense Console (Display Ads: Desktop Rail + Mobile Top), then set enabled: true
  adSense: {
    enabled: false,
    publisherId: 'ca-pub-4726499859484542',
    slots: {
      desktopRail: '1111111111',
      mobileTop: '2222222222',
    },
  },

  // 2) Android / iOS Native App (Capacitor) — Google AdMob
  // Pre-filled with Google's official safe TEST Ad Unit IDs.
  adMob: {
    enabled: true,
    testing: true,
    androidBannerId: 'ca-app-pub-3940256099942544/6300978111',
    iosBannerId: 'ca-app-pub-3940256099942544/2934735716',
    androidRewardedId: 'ca-app-pub-3940256099942544/5224354917',
    iosRewardedId: 'ca-app-pub-3940256099942544/1712485313',
  },
};

const GOOGLE_TEST_PUB_PREFIX = 'ca-app-pub-3940256099942544/';

/**
 * Inspects RELEASE_CONFIG and reports which items still hold development placeholders
 * before production App Store / Play Store submission.
 */
export function getReleaseReadinessReport(cfg = RELEASE_CONFIG) {
  const pending = [];

  if (!cfg.contactEmail || cfg.contactEmail.includes('prismarcade.app')) {
    pending.push('contactEmail: 운영자 실제 이메일로 교체 필요 (releaseConfig.js & privacy.html)');
  }
  if (!cfg.appId || cfg.appId === 'com.prismarcade.app') {
    pending.push('appId: 본인 도메인 역순 번들 ID로 교체 권장 (releaseConfig.js & capacitor.config.json)');
  }
  if (cfg.adMob?.enabled) {
    if (cfg.adMob.testing) {
      pending.push('adMob.testing: 정식 스토어 제출 직전 false로 전환 필요');
    }
    const ids = [
      ['androidBannerId', cfg.adMob.androidBannerId],
      ['iosBannerId', cfg.adMob.iosBannerId],
      ['androidRewardedId', cfg.adMob.androidRewardedId],
      ['iosRewardedId', cfg.adMob.iosRewardedId],
    ];
    for (const [k, v] of ids) {
      if (!v || v.startsWith(GOOGLE_TEST_PUB_PREFIX)) {
        pending.push(`adMob.${k}: Google 테스트 ID → 본인 실제 AdMob 단위 ID로 교체 필요`);
      }
    }
  }
  if (cfg.adSense?.enabled) {
    if (!cfg.adSense.publisherId || cfg.adSense.publisherId.includes('XXXX')) {
      pending.push('adSense.publisherId: 실제 ca-pub-... ID 입력 필요');
    }
    if (!cfg.adSense.slots?.desktopRail || cfg.adSense.slots.desktopRail === '1111111111') {
      pending.push('adSense.slots.desktopRail: AdSense 데스크톱 레일 슬롯 ID 입력 필요');
    }
    if (!cfg.adSense.slots?.mobileTop || cfg.adSense.slots.mobileTop === '2222222222') {
      pending.push('adSense.slots.mobileTop: AdSense 모바일 상단 배너 슬롯 ID 입력 필요');
    }
  }

  return {
    readyForStore: pending.length === 0,
    pending,
    complianceFlags: {
      umpConsentEnabled: Boolean(cfg.privacy?.requireUmpConsent),
      maxAdContentRating: cfg.privacy?.maxAdContentRating || 'G',
      strictNativeAdSeparation: true,
    },
  };
}
