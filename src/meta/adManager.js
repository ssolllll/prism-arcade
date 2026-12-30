/**
 * Unified Dual-Platform Ad & Consent Manager (Web Google AdSense + Native Capacitor Google AdMob).
 *
 * Compliance guarantees:
 * - WEB / PWA: Loads Google AdSense (Desktop 160x600/300x600 Side Rail + Mobile 320x50 Top Safe Bar).
 *   Until `AD_CONFIG.enabled = true`, renders the commercial PRISM ARCADE Spotlight Rail (zero CLS).
 * - NATIVE APP (Capacitor Android / iOS): NEVER loads WebView AdSense (strictly avoids AdSense/Play ban!).
 *   Instead runs Google UMP GDPR consent -> iOS ATT authorization -> AdMob G-rated Banner/Rewarded init.
 * - Exposes `openPrivacyConsentOptions()` so EEA/UK & all users can review or withdraw ad consent anytime.
 */

import { isNativeApp, getPlatformName } from './nativeBridge.js';
import { RELEASE_CONFIG } from './releaseConfig.js';

const WEB_CONSENT_KEY = 'prism_ad_consent_v1';

export const AD_CONFIG = {
  enabled: RELEASE_CONFIG.adSense.enabled,
  publisherId: RELEASE_CONFIG.adSense.publisherId,
  slots: { ...RELEASE_CONFIG.adSense.slots },
  admob: { ...RELEASE_CONFIG.adMob },
  privacy: { ...RELEASE_CONFIG.privacy },
};

let scriptLoaded = false;
let admobReady = false;
let consentState = {
  checked: false,
  canRequestAds: true,
  npa: false, // Non-Personalized Ads flag when user opts out on Web
  privacyOptionsRequired: false,
};

function isWebAdSenseConfigured() {
  const slots = AD_CONFIG.slots || {};
  const validDesktop = Boolean(slots.desktopRail) && slots.desktopRail !== '1111111111';
  const validMobile = Boolean(slots.mobileTop) && slots.mobileTop !== '2222222222';
  return (
    !isNativeApp() &&
    AD_CONFIG.enabled &&
    typeof AD_CONFIG.publisherId === 'string' &&
    AD_CONFIG.publisherId.startsWith('ca-pub-') &&
    !AD_CONFIG.publisherId.includes('XXXX') &&
    (validDesktop || validMobile)
  );
}

function loadWebConsentPref() {
  try {
    const raw = localStorage.getItem(WEB_CONSENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveWebConsentPref(pref) {
  try {
    localStorage.setItem(WEB_CONSENT_KEY, JSON.stringify({ ...pref, updatedAt: Date.now() }));
  } catch {
    // ignore storage quota errors
  }
}

export function getAdConsentState() {
  return { ...consentState };
}

/**
 * Runs Google UMP (User Messaging Platform) consent flow on native apps before any ad request.
 * Safe no-op when running on Web or when the AdMob UMP plugin methods are not present.
 */
export async function requestAdConsent(AdMobOverride = null) {
  const AdMob = AdMobOverride || (typeof window !== 'undefined' ? window.Capacitor?.Plugins?.AdMob : null);
  if (!AdMob || !AD_CONFIG.privacy?.requireUmpConsent) {
    const saved = typeof localStorage !== 'undefined' ? loadWebConsentPref() : null;
    consentState = {
      checked: true,
      canRequestAds: true,
      npa: Boolean(saved?.npa),
      privacyOptionsRequired: false,
    };
    return getAdConsentState();
  }

  try {
    let info = null;
    if (typeof AdMob.requestConsentInfo === 'function') {
      info = await AdMob.requestConsentInfo({
        debugGeography: AD_CONFIG.admob.testing ? 1 : 0, // 1 = EEA debug when testing
        tagForUnderAgeOfConsent: Boolean(AD_CONFIG.privacy.tagForUnderAgeOfConsent),
      });
    }

    if (info?.isConsentFormAvailable && info?.status === 'REQUIRED' && typeof AdMob.showConsentForm === 'function') {
      info = await AdMob.showConsentForm();
    }

    const canRequest = info?.canRequestAds !== false;
    const privReq = info?.privacyOptionsRequirementStatus === 'REQUIRED';
    consentState = {
      checked: true,
      canRequestAds: canRequest,
      npa: !canRequest,
      privacyOptionsRequired: privReq,
    };
    return getAdConsentState();
  } catch {
    // Fallback safely without crashing boot
    consentState = {
      checked: true,
      canRequestAds: true,
      npa: false,
      privacyOptionsRequired: false,
    };
    return getAdConsentState();
  }
}

/**
 * Allows users to re-open the Google UMP Privacy Options form (Native) or toggle
 * Non-Personalized Ads preference (Web/PWA) at any time — required by GDPR / Apple / Google.
 */
export async function openPrivacyConsentOptions(AdMobOverride = null) {
  const AdMob = AdMobOverride || (typeof window !== 'undefined' ? window.Capacitor?.Plugins?.AdMob : null);
  if ((AdMobOverride || isNativeApp()) && AdMob && typeof AdMob.showPrivacyOptionsForm === 'function') {
    try {
      await AdMob.showPrivacyOptionsForm();
      return { ok: true, mode: 'ump-native', npa: consentState.npa };
    } catch {
      return { ok: false, mode: 'ump-error', npa: consentState.npa };
    }
  }

  // Web Google Funding Choices hook (when configured in AdSense console)
  if (typeof window !== 'undefined' && typeof window.googlefc?.showRevocationMessage === 'function') {
    window.googlefc.showRevocationMessage();
    return { ok: true, mode: 'googlefc', npa: consentState.npa };
  }

  // Fallback Web toggle between Personalized and Non-Personalized Ads (NPA)
  consentState.npa = !consentState.npa;
  saveWebConsentPref({ npa: consentState.npa });
  if (typeof window !== 'undefined') {
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consentState.npa ? 1 : 0;
  }
  return { ok: true, mode: 'web-toggle', npa: consentState.npa };
}

function loadAdSenseScript(publisherId) {
  if (scriptLoaded || typeof document === 'undefined') return Promise.resolve();
  scriptLoaded = true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function mountLiveIns(container, slotId, formatStyle) {
  container.innerHTML = '';
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'inline-block';
  ins.style.width = formatStyle.width;
  ins.style.height = formatStyle.height;
  ins.setAttribute('data-ad-client', AD_CONFIG.publisherId);
  ins.setAttribute('data-ad-slot', slotId);
  container.appendChild(ins);
  try {
    window.adsbygoogle = window.adsbygoogle || [];
    if (consentState.npa) window.adsbygoogle.requestNonPersonalizedAds = 1;
    window.adsbygoogle.push({});
  } catch {
    // Ad blocker or local preview fallback
  }
}

async function initNativeAdMob() {
  if (!AD_CONFIG.admob.enabled) return { mode: 'native-disabled' };
  const AdMob = window.Capacitor?.Plugins?.AdMob;
  if (!AdMob) return { mode: 'native-no-plugin' };

  try {
    const platform = getPlatformName();

    // Step 1: Google UMP GDPR Consent Check (mandatory in EEA/UK before ad requests)
    const consent = await requestAdConsent(AdMob);

    // Step 2: iOS App Tracking Transparency (ATT) prompt
    if (platform === 'ios' && typeof AdMob.requestTrackingAuthorization === 'function') {
      await AdMob.requestTrackingAuthorization().catch(() => {});
    }

    // Step 3: Initialize AdMob with strict family-safe G-rated content filtering
    await AdMob.initialize({
      initializeForTesting: Boolean(AD_CONFIG.admob.testing),
      tagForChildDirectedTreatment: Boolean(AD_CONFIG.privacy.tagForChildDirectedTreatment),
      tagForUnderAgeOfConsent: Boolean(AD_CONFIG.privacy.tagForUnderAgeOfConsent),
      maxAdContentRating: AD_CONFIG.privacy.maxAdContentRating || 'G',
    });

    if (!consent.canRequestAds) {
      return { mode: 'admob-consent-blocked', platform };
    }

    const adId = platform === 'ios' ? AD_CONFIG.admob.iosBannerId : AD_CONFIG.admob.androidBannerId;
    await AdMob.showBanner({
      adId,
      adSize: 'ADAPTIVE_BANNER',
      position: 'TOP_CENTER',
      margin: 0,
      isTesting: Boolean(AD_CONFIG.admob.testing),
      npa: Boolean(consent.npa),
    });
    admobReady = true;
    return { mode: 'admob-live', platform };
  } catch {
    return { mode: 'admob-fallback' };
  }
}

export async function showNativeRewardedAd() {
  if (!isNativeApp() || !admobReady) return { rewarded: false, reason: 'unavailable' };
  const AdMob = window.Capacitor?.Plugins?.AdMob;
  if (!AdMob) return { rewarded: false, reason: 'no-plugin' };
  try {
    const platform = getPlatformName();
    const adId = platform === 'ios' ? AD_CONFIG.admob.iosRewardedId : AD_CONFIG.admob.androidRewardedId;
    await AdMob.prepareRewardVideoAd({
      adId,
      isTesting: Boolean(AD_CONFIG.admob.testing),
      npa: Boolean(consentState.npa),
    });
    const reward = await AdMob.showRewardVideoAd();
    return { rewarded: Boolean(reward), reward };
  } catch {
    return { rewarded: false, reason: 'error' };
  }
}

export function renderHouseSpotlightRail({ activeGameId, rankLevel, trophiesCount, totalTrophies, bountiesDone, bountiesTotal, onSelectGame, onOpenTrophies }) {
  if (isWebAdSenseConfigured() || isNativeApp()) return;
  const desktopContainer = document.getElementById('adSlotDesktop');
  if (!desktopContainer) return;

  const picks = [
    { id: 'suika', mode: 'bomb', tag: 'HOT · 5 MODES', title: 'MELON DROP', desc: '과일 폭탄 러시 & 오늘의 시드 챌린지', accent: '#80ed99' },
    { id: 'neko', mode: 'catnip', tag: 'NEW · 5 MODES', title: 'NEKO MERGE', desc: '캣닢 피버 ×2.5 · 우주대왕냥 진화', accent: '#ff9bc4' },
    { id: 'blast', mode: null, tag: 'ROGUELIKE', title: 'PRISM BLAST', desc: '16종 유물 × 6대 시너지 블록 퍼즐', accent: '#56e8ff' },
  ];
  const pick = picks.find((p) => p.id !== activeGameId) || picks[0];

  desktopContainer.innerHTML = `
    <div class="house-rail">
      <div class="house-kicker">ARCADE SPOTLIGHT</div>
      <div class="house-hero-card" style="--card-accent:${pick.accent}">
        <span class="house-pill">${pick.tag}</span>
        <strong class="house-title">${pick.title}</strong>
        <p class="house-desc">${pick.desc}</p>
        <button class="house-cta" data-rail-jump="${pick.id}" data-rail-mode="${pick.mode || ''}">지금 플레이 →</button>
      </div>

      <div class="house-metrics">
        <div class="house-metric-row">
          <span>ARCADE RANK</span>
          <strong class="num">LV.${rankLevel || 1}</strong>
        </div>
        <div class="house-metric-row">
          <span>일일 바운티</span>
          <strong class="num">${bountiesDone || 0} / ${bountiesTotal || 7}</strong>
        </div>
        <div class="house-metric-row">
          <span>트로피 룸</span>
          <strong class="num">${trophiesCount || 0} / ${totalTrophies || 18}</strong>
        </div>
      </div>

      <button class="house-sub-btn" data-rail-trophies="1">트로피 &amp; 도감 열기</button>
      <div class="house-ad-badge">GOOGLE ADSENSE READY · 300×600</div>
    </div>
  `;

  desktopContainer.querySelector('[data-rail-jump]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    onSelectGame?.(btn.dataset.railJump, btn.dataset.railMode || null);
  });
  desktopContainer.querySelector('[data-rail-trophies]')?.addEventListener('click', () => {
    onOpenTrophies?.();
  });
}

export async function initGoogleAds() {
  const desktopContainer = document.getElementById('adSlotDesktop');
  const mobileContainer = document.getElementById('adSlotMobile');

  // Native Android/iOS App -> strictly route to Google AdMob + UMP, hide Web AdSense preview bar!
  if (isNativeApp()) {
    const mobileBar = document.querySelector('.ad-mobile-bar');
    if (mobileBar) mobileBar.classList.add('native-admob-space');
    return initNativeAdMob();
  }

  await requestAdConsent();

  if (!isWebAdSenseConfigured()) {
    if (desktopContainer) desktopContainer.dataset.adState = 'preview';
    if (mobileContainer) mobileContainer.dataset.adState = 'preview';
    return { mode: 'preview' };
  }

  const ok = await loadAdSenseScript(AD_CONFIG.publisherId);
  if (!ok) {
    if (desktopContainer) desktopContainer.dataset.adState = 'fallback';
    if (mobileContainer) mobileContainer.dataset.adState = 'fallback';
    return { mode: 'fallback' };
  }

  const isDesktop = window.matchMedia('(min-width: 760px)').matches;
  if (isDesktop && desktopContainer) {
    const isWide = window.matchMedia('(min-width: 1120px)').matches;
    mountLiveIns(desktopContainer, AD_CONFIG.slots.desktopRail, {
      width: isWide ? '300px' : '160px',
      height: '600px',
    });
    desktopContainer.dataset.adState = 'live';
  } else if (!isDesktop && mobileContainer) {
    mountLiveIns(mobileContainer, AD_CONFIG.slots.mobileTop, {
      width: '320px',
      height: '50px',
    });
    mobileContainer.dataset.adState = 'live';
  }

  return { mode: 'live' };
}
