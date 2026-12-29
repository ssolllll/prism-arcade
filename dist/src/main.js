import { GameEngine, BOARD_SIZE, BAZAAR_ITEMS } from './engine/gameEngine.js';
import { canPlacePieceAnywhere } from './engine/pieces.js';
import { RELIC_CATALOG, RELIC_BY_ID, SYNERGY_CATALOG } from './engine/relics.js';
import {
  DIFFICULTY_ORDER,
  DIFFICULTY_PRESETS,
  PRISM_MUTATORS,
  CROWN_META,
  getDifficultyPreset,
  computeRunDifficultyBonus,
} from './engine/difficulty.js';
import { getTodayDateKey } from './engine/rng.js';
import {
  UPGRADE_CATALOG,
  THEME_CATALOG,
  MISSION_CATALOG,
  DAILY_BOUNTY_CATALOG,
  TROPHY_CATALOG,
  loadProfile,
  saveProfile,
  updateDailyStreak,
  canClaimDailyStreakReward,
  getTodayStreakRewardAmount,
  claimDailyStreakReward,
  getCodexProgress,
  recordSpeciesDiscovery,
  unlockTrophy,
  getXpNeeded,
  getGlobalArcadeBonus,
  ensureTodayBounties,
  addArcadeXp,
  recordBountyProgress,
  claimDailyBounty,
  claimBountyJackpot,
  getUpgradeCost,
  buyUpgrade,
  selectOrBuyTheme,
  claimMission,
  countClaimableMissions,
  recordRunProgress,
  recordDifficultyClear,
  recordRelicMastery,
  recordArcadeScore,
  getArcadeModeBest,
  saveActiveRun,
  loadActiveRun,
  clearActiveRun,
  exportProfileCode,
  importProfileCode,
} from './meta/storage.js';
import { ArcadeHub, ARCADE_GAMES } from './hub/arcadeHub.js';
import { FRUIT_TIERS } from './games/suikaGame.js';
import { CAT_TIERS } from './games/nekoMerge.js';
import {
  buildChallengeUrl,
  parseChallengeFromUrl,
  parseArcadeDeepLink,
  buildShareText,
  exportRunPosterDataUrl,
  shareOrCopy,
} from './meta/shareCard.js';
import { initGoogleAds, renderHouseSpotlightRail, openPrivacyConsentOptions } from './meta/adManager.js';
import { initNativeShell } from './meta/nativeBridge.js';
import { SoundEngine } from './audio/soundEngine.js';
import { CanvasRenderer } from './render/canvasRenderer.js';

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const next = reg.installing;
      if (!next) return;
      next.addEventListener('statechange', () => {
        if (next.state === 'installed' && navigator.serviceWorker.controller) {
          showToast('새 버전이 준비되었습니다! 새로고침하면 즉시 반영됩니다', 4200);
        }
      });
    });
  }).catch(() => {});
}

// Smart PWA Install Prompt capture (1-tap home screen install on Android/Chrome/Edge)
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  arcadeHub?.refreshHome?.();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  arcadeHub?.refreshHome?.();
  showToast('PRISM ARCADE 앱 설치 완료! 홈 화면에서 바로 실행하세요', 3000);
});

// Initialize Policy-Safe Always-On Google AdSense Rail
initGoogleAds();

const sound = new SoundEngine();
let profile = updateDailyStreak(loadProfile());
sound.setSettings(profile.settings);

const boardCanvas = document.getElementById('boardCanvas');
const boardFrame = document.getElementById('boardFrame');
const appShell = document.getElementById('appShell');
const overlayCanvas = document.getElementById('overlayCanvas');
const vaultCanvas = document.getElementById('vaultCanvas');
const renderer = new CanvasRenderer(boardCanvas, overlayCanvas);

const REVIVE_COIN_COST = 45;

function svgUse(iconName, cls = 'ic ic-xs') {
  return `<svg class="${cls}"><use href="#ic-${iconName}"/></svg>`;
}

const UPGRADE_ICON_MAP = {
  scoreBoostLevel: 'burst',
  goldRateLevel: 'coin',
  toolsLevel: 'vault',
  feverLevel: 'bolt',
};

function applyTheme(themeId) {
  document.documentElement.setAttribute('data-theme', themeId);
  renderer.setTheme(themeId);
}
applyTheme(profile.activeTheme);

const el = {
  modeTitle: document.getElementById('modeTitle'),
  scoreValue: document.getElementById('scoreValue'),
  bestValue: document.getElementById('bestValue'),
  coinValue: document.getElementById('coinValue'),
  runGoldMini: document.getElementById('runGoldMini'),
  runGoldValue: document.getElementById('runGoldValue'),
  missionBadge: document.getElementById('missionBadge'),
  rivalBar: document.getElementById('rivalBar'),
  rivalDiff: document.getElementById('rivalDiff'),
  stageRow: document.getElementById('stageRow'),
  bossTag: document.getElementById('bossTag'),
  pactTag: document.getElementById('pactTag'),
  stageProgressText: document.getElementById('stageProgressText'),
  stageProgressTrack: document.getElementById('stageProgressTrack'),
  stageProgressFill: document.getElementById('stageProgressFill'),
  turnsPill: document.getElementById('turnsPill'),
  turnsValue: document.getElementById('turnsValue'),
  feverBox: document.getElementById('feverBox'),
  feverLabel: document.getElementById('feverLabel'),
  feverFill: document.getElementById('feverFill'),
  comboPill: document.getElementById('comboPill'),
  comboText: document.getElementById('comboText'),
  gracePips: document.getElementById('gracePips'),
  relicsStrip: document.getElementById('relicsStrip'),
  cascadeRibbon: document.getElementById('cascadeRibbon'),
  openingHint: document.getElementById('openingHint'),
  toolBanner: document.getElementById('toolBanner'),
  toolBannerText: document.getElementById('toolBannerText'),
  btnCancelTool: document.getElementById('btnCancelTool'),
  vaultSlot: document.getElementById('vaultSlot'),
  vaultSub: document.getElementById('vaultSub'),
  btnToolHammer: document.getElementById('btnToolHammer'),
  btnToolReroll: document.getElementById('btnToolReroll'),
  btnToolBomb: document.getElementById('btnToolBomb'),
  countHammer: document.getElementById('countHammer'),
  countReroll: document.getElementById('countReroll'),
  countBomb: document.getElementById('countBomb'),
  traySlots: Array.from(document.querySelectorAll('.tray-slot')),
  toast: document.getElementById('toast'),

  modalHome: document.getElementById('modalHome'),
  btnResumeRun: document.getElementById('btnResumeRun'),
  homeBestAdventure: document.getElementById('homeBestAdventure'),
  homeBestClassic: document.getElementById('homeBestClassic'),
  homeBestDaily: document.getElementById('homeBestDaily'),
  dailyDateTag: document.getElementById('dailyDateTag'),
  btnToggleSound: document.getElementById('btnToggleSound'),
  soundIconSvg: document.getElementById('soundIconSvg'),
  soundLabelText: document.getElementById('soundLabelText'),

  modalDraft: document.getElementById('modalDraft'),
  draftClearLabel: document.getElementById('draftClearLabel'),
  draftSubText: document.getElementById('draftSubText'),
  bazaarGoldValue: document.getElementById('bazaarGoldValue'),
  bazaarInterestText: document.getElementById('bazaarInterestText'),
  btnRerollDraft: document.getElementById('btnRerollDraft'),
  relicChoices: document.getElementById('relicChoices'),
  bazaarGrid: document.getElementById('bazaarGrid'),
  pactGrid: document.getElementById('pactGrid'),
  btnSkipDraft: document.getElementById('btnSkipDraft'),

  modalRevive: document.getElementById('modalRevive'),
  reviveDesc: document.getElementById('reviveDesc'),
  btnAcceptRevive: document.getElementById('btnAcceptRevive'),
  btnDeclineRevive: document.getElementById('btnDeclineRevive'),

  modalShop: document.getElementById('modalShop'),
  shopCoinValue: document.getElementById('shopCoinValue'),
  shopUpgradesList: document.getElementById('shopUpgradesList'),
  shopThemesList: document.getElementById('shopThemesList'),

  modalMissions: document.getElementById('modalMissions'),
  codexPctTab: document.getElementById('codexPctTab'),
  trophiesCountTab: document.getElementById('trophiesCountTab'),
  bountiesTabPane: document.getElementById('bountiesTabPane'),
  trophiesTabPane: document.getElementById('trophiesTabPane'),
  trophiesSummaryText: document.getElementById('trophiesSummaryText'),
  trophiesGrid: document.getElementById('trophiesGrid'),
  bountiesList: document.getElementById('bountiesList'),
  btnClaimJackpot: document.getElementById('btnClaimJackpot'),
  missionsTabPane: document.getElementById('missionsTabPane'),
  codexTabPane: document.getElementById('codexTabPane'),
  trophyToast: document.getElementById('trophyToast'),
  rankStrip: document.getElementById('rankStrip'),
  rankBadge: document.getElementById('rankBadge'),
  rankFill: document.getElementById('rankFill'),
  rankBonus: document.getElementById('rankBonus'),
  diffBar: document.getElementById('diffBar'),
  btnOpenDifficulty: document.getElementById('btnOpenDifficulty'),
  diffHeatLabel: document.getElementById('diffHeatLabel'),
  multiplierInspector: document.getElementById('multiplierInspector'),
  modalDifficulty: document.getElementById('modalDifficulty'),
  diffSummaryMult: document.getElementById('diffSummaryMult'),
  diffPresetList: document.getElementById('diffPresetList'),
  mutatorList: document.getElementById('mutatorList'),
  masteryCrownsGrid: document.getElementById('masteryCrownsGrid'),
  masteryMaxHeat: document.getElementById('masteryMaxHeat'),
  btnApplyDifficultyRun: document.getElementById('btnApplyDifficultyRun'),
  streakDays: document.getElementById('streakDays'),
  statTotalLines: document.getElementById('statTotalLines'),
  btnClaimStreak: document.getElementById('btnClaimStreak'),
  missionsList: document.getElementById('missionsList'),
  codexSummaryText: document.getElementById('codexSummaryText'),
  codexGrid: document.getElementById('codexGrid'),

  modalGameOver: document.getElementById('modalGameOver'),
  newBestBadge: document.getElementById('newBestBadge'),
  gameOverTitle: document.getElementById('gameOverTitle'),
  gameOverReason: document.getElementById('gameOverReason'),
  summaryScore: document.getElementById('summaryScore'),
  summaryBuildLine: document.getElementById('summaryBuildLine'),
  summaryStage: document.getElementById('summaryStage'),
  summaryBestBlast: document.getElementById('summaryBestBlast'),
  summaryCombo: document.getElementById('summaryCombo'),
  summaryCoins: document.getElementById('summaryCoins'),
  challengeBtnLabel: document.getElementById('challengeBtnLabel'),
};

let engine = null;
let arcadeHub = null;
let displayedScore = 0;
let toastTimer = null;
let trophyToastTimer = null;
let pendingModalTimer = null;
let cascadeTimers = [];
let runCoinsBanked = 0;
let lastHoverClearKey = null;
let lastIsNewBest = false;

// ARCADE RELAY OVERDRIVE (Cross-Game Momentum Chain!)
const relayState = {
  sourceGame: null,
  recommendedGame: null,
  recommendedMode: null,
  expiresAt: 0,
};

function getRelayState() {
  const remainingSec = Math.max(0, (relayState.expiresAt - performance.now()) / 1000);
  return {
    active: remainingSec > 0,
    remainingSec,
    sourceGame: relayState.sourceGame,
    recommendedGame: relayState.recommendedGame,
    recommendedMode: relayState.recommendedMode,
  };
}

function igniteRelay(sourceGame, milestoneLabel) {
  const nextMap = {
    suika: { game: 'neko', mode: 'catnip', label: '고양이 캣닢 피버' },
    neko: { game: 'suika', mode: 'bomb', label: '멜론 폭탄 러시' },
    blast: { game: 'suika', mode: 'classic', label: '멜론 드롭' },
    flow: { game: 'neko', mode: 'classic', label: '고양이 머지' },
    survivor: { game: 'suika', mode: 'speed60', label: '멜론 60초 스피드' },
    merge: { game: 'neko', mode: 'zerog', label: '우주 둥둥냥' },
    forge: { game: 'blast', mode: null, label: 'PRISM BLAST' },
  };
  const rec = nextMap[sourceGame] || nextMap.suika;
  relayState.sourceGame = sourceGame;
  relayState.recommendedGame = rec.game;
  relayState.recommendedMode = rec.mode;
  relayState.expiresAt = performance.now() + 90000;

  document.querySelectorAll('#arcadeSwitcher [data-game-id]').forEach((btn) => {
    btn.classList.toggle('relay-glow', btn.dataset.gameId === rec.game);
  });
  showToast(`⚡ ${milestoneLabel} → 지금 [${rec.label}] 점프 시 90초간 ×1.5 점수 + ×2 코인!`, 3600);
}

function triggerTrophy(trophyId) {
  const def = unlockTrophy(profile, trophyId);
  if (!def) return;
  sound.playTrophyFanfare();
  if (el.coinValue) el.coinValue.textContent = profile.coins.toLocaleString();
  updateRankAndBountyDots();
  refreshSpotlightRail();

  if (el.trophyToast) {
    const iconChar = def.tier === 'prismatic' ? '👑' : def.tier === 'gold' ? '🏆' : def.tier === 'silver' ? '🥈' : '🥉';
    el.trophyToast.innerHTML = `
      <div class="trophy-tier-orb ${def.tier}">${iconChar}</div>
      <div>
        <div class="trophy-toast-kicker">TROPHY UNLOCKED · ${def.tier.toUpperCase()}</div>
        <div class="trophy-toast-name">${def.name}</div>
        <div class="trophy-toast-reward">+${def.coins} 코인 · +${def.xp} XP</div>
      </div>
    `;
    el.trophyToast.classList.remove('hidden');
    clearTimeout(trophyToastTimer);
    trophyToastTimer = setTimeout(() => {
      el.trophyToast.classList.add('hidden');
    }, 3600);
  }
}

function checkPassiveTrophies() {
  if ((profile.arcadeRank?.level || 1) >= 5) triggerTrophy('rank_5');
  const codex = getCodexProgress(profile);
  if (codex.fruits + codex.cats >= 12) triggerTrophy('collector_half');
  if (codex.fruits >= 11 && codex.cats >= 11) triggerTrophy('collector_all');
  const scoredGames = Object.values(profile.arcadeHighScores || {}).filter((v) => v > 10).length;
  if (scoredGames >= 3) triggerTrophy('all_rounder');
}

function refreshSpotlightRail() {
  const b = ensureTodayBounties(profile);
  const done = DAILY_BOUNTY_CATALOG.filter((d) => (b.progress[d.id] || 0) >= d.target).length;
  renderHouseSpotlightRail({
    activeGameId: arcadeHub?.activeId || 'home',
    rankLevel: profile.arcadeRank?.level || 1,
    trophiesCount: profile.unlockedTrophies?.length || 0,
    totalTrophies: TROPHY_CATALOG.length,
    bountiesDone: done,
    bountiesTotal: DAILY_BOUNTY_CATALOG.length,
    onSelectGame: (gameId, modeId) => {
      sound.playClick();
      arcadeHub?.switchTo(gameId, modeId ? { modeId } : {});
    },
    onOpenTrophies: () => {
      sound.playClick();
      openMissionsModal('trophies');
    },
  });
}

const interaction = {
  drag: null, // { source: 'tray'|'vault', slotIndex, piece, pointerId, pointerType, startX, startY, rawX, rawY, slotCenterX, slotCenterY, x, y, moved }
  selectedSlot: null,
  ghost: null,
  activeTool: null,
  hoverCell: null,
};

function clearPendingModalTimer() {
  if (pendingModalTimer) {
    clearTimeout(pendingModalTimer);
    pendingModalTimer = null;
  }
}

function showToast(msg, duration = 2300) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.add('hidden');
  }, duration);
}

function getBestForCurrentMode() {
  if (engine.mode === 'daily') {
    return profile.highScores.daily[engine.dateKey] || 0;
  }
  return profile.highScores[engine.mode] || 0;
}

function syncCoinsFromEngine() {
  const delta = engine.coinsEarned - runCoinsBanked;
  if (delta > 0) {
    profile.coins += delta;
    runCoinsBanked = engine.coinsEarned;
    saveProfile(profile);
  }
}

function clearCascadeRibbon() {
  cascadeTimers.forEach((t) => clearTimeout(t));
  cascadeTimers = [];
  el.cascadeRibbon.classList.add('hidden');
  el.cascadeRibbon.innerHTML = '';
}

function playScoreCascade(fx) {
  clearCascadeRibbon();
  if (!fx.scoreSteps || fx.scoreSteps.length < 2) return;

  el.cascadeRibbon.classList.remove('hidden');
  const steps = fx.scoreSteps;

  steps.forEach((step, idx) => {
    const timer = setTimeout(() => {
      const chip = document.createElement('span');
      const cls = step.source === 'synergy' ? 'synergy' : step.op === '×' ? 'mult' : '';
      chip.className = `cascade-step num ${cls}`;
      chip.textContent =
        step.op === '×'
          ? `${step.label} ×${step.value}`
          : `${step.label} +${step.value.toLocaleString()}`;
      el.cascadeRibbon.appendChild(chip);

      if (idx > 0) sound.playCascadeStep(idx);

      if (step.relicId) {
        const relicDom = el.relicsStrip.querySelector(`[data-relic-id="${step.relicId}"]`);
        if (relicDom) {
          relicDom.classList.remove('triggered');
          void relicDom.offsetWidth;
          relicDom.classList.add('triggered');
          setTimeout(() => relicDom.classList.remove('triggered'), 420);
        }
      }
    }, idx * 140);
    cascadeTimers.push(timer);
  });

  cascadeTimers.push(
    setTimeout(() => {
      const fin = document.createElement('span');
      fin.className = 'cascade-step total num';
      fin.textContent = `= +${fx.totalPoints.toLocaleString()}`;
      el.cascadeRibbon.appendChild(fin);
      sound.playCascadeStep(steps.length + 1);
    }, steps.length * 140)
  );

  cascadeTimers.push(
    setTimeout(() => {
      el.cascadeRibbon.classList.add('hidden');
    }, steps.length * 140 + 1850)
  );
}

function syncAudioMood() {
  if (!engine) return;
  sound.updateAmbience({
    combo: engine.combo,
    feverTurns: engine.feverTurns,
    isBoss: Boolean(engine.stageConfig?.isBoss),
  });
}

function startNewRun(mode, extraOptions = {}) {
  clearPendingModalTimer();
  clearActiveRun();
  clearCascadeRibbon();
  const isFreshOpening = mode === 'adventure' && !extraOptions.seed;
  engine = new GameEngine({
    mode,
    metaUpgrades: profile.upgrades,
    difficulty: profile.selectedDifficulty || 'standard',
    mutators: profile.selectedMutators || [],
    globalBonus: getGlobalArcadeBonus(profile),
    instantClearOpening: isFreshOpening,
    ...extraOptions,
  });
  runCoinsBanked = 0;
  displayedScore = 0;
  interaction.drag = null;
  interaction.selectedSlot = null;
  interaction.ghost = null;
  el.multiplierInspector?.classList.add('hidden');
  cancelToolMode();

  el.openingHint.classList.toggle('hidden', !isFreshOpening);
  hideAllModals();
  updateAllUI();
  syncDifficultyBarUI();
  syncAudioMood();
  saveActiveRun(engine);

  if (extraOptions.rival) {
    showToast(`리벤지 도전장 시작! 라이벌 ${extraOptions.rival.score.toLocaleString()}점을 넘기세요`, 3200);
  } else if (mode === 'daily') {
    showToast(`오늘의 데일리 챌린지 (${engine.dateKey}) 시작! (STANDARD 고정)`, 2400);
  }
}

function resumeSavedRun() {
  clearPendingModalTimer();
  const saved = loadActiveRun();
  if (!saved) {
    startNewRun('adventure');
    return;
  }
  clearCascadeRibbon();
  engine = new GameEngine({ savedState: saved });
  runCoinsBanked = engine.coinsEarned;
  displayedScore = engine.score;
  interaction.drag = null;
  interaction.selectedSlot = null;
  interaction.ghost = null;
  cancelToolMode();

  el.openingHint.classList.add('hidden');
  hideAllModals();
  updateAllUI();
  syncAudioMood();
  if (engine.status === 'drafting') {
    openDraftModal();
  }
}

function hideAllModals() {
  el.modalHome.classList.add('hidden');
  el.modalDraft.classList.add('hidden');
  el.modalRevive.classList.add('hidden');
  el.modalShop.classList.add('hidden');
  el.modalMissions.classList.add('hidden');
  el.modalGameOver.classList.add('hidden');
  el.modalDifficulty?.classList.add('hidden');
}

function syncDifficultyBarUI() {
  const diffId = profile.selectedDifficulty || 'standard';
  const muts = profile.selectedMutators || [];
  const bonus = computeRunDifficultyBonus(diffId, muts);

  document.querySelectorAll('#diffBar .diff-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.diff === diffId);
  });
  if (el.diffHeatLabel) {
    el.diffHeatLabel.textContent =
      bonus.heat > 0
        ? `HEAT ${bonus.heat} · ×${bonus.totalScoreMult.toFixed(2)}`
        : `변형자 · ×${bonus.preset.scoreMult.toFixed(1)}`;
  }
  el.btnOpenDifficulty?.classList.toggle('heated', bonus.heat > 0);
}

function renderMultiplierInspector() {
  if (!el.multiplierInspector || !engine) return;
  const b = engine.getMultiplierBreakdown();
  const mutNames = b.heat > 0 ? `HEAT ${b.heat}` : 'OFF';
  const glassRow = b.glassMult > 1 ? `<div class="mult-insp-row"><span>유리 프리즘</span><strong class="num">×${b.glassMult.toFixed(2)}</strong></div>` : '';
  const bossRow = b.nextBossInfo
    ? `<div class="mult-insp-row"><span>보스 기믹 (${b.nextBossInfo.name})</span><strong class="num" style="color:#ff5c66">${b.nextBossInfo.turnsUntil}턴 후</strong></div>`
    : '';
  el.multiplierInspector.innerHTML = `
    <div class="mult-insp-head">
      <span>LIVE MULTIPLIER INSPECTOR</span>
      <span class="num">${b.difficultyLabel}</span>
    </div>
    <div class="mult-insp-row"><span>난이도 기본 배수</span><strong class="num">×${b.difficultyScoreMult.toFixed(2)}</strong></div>
    <div class="mult-insp-row"><span>변형자 (${mutNames})</span><strong class="num">×${b.mutatorScoreMult.toFixed(2)}</strong></div>
    <div class="mult-insp-row"><span>콤보 (${b.combo}연쇄)</span><strong class="num">×${b.comboMult.toFixed(2)}</strong></div>
    <div class="mult-insp-row"><span>피버 상태</span><strong class="num">×${b.feverMult.toFixed(2)}</strong></div>
    ${glassRow}
    <div class="mult-insp-row"><span>공방·아케이드 랭크·서약</span><strong class="num">×${(b.metaScoreMult * b.globalScoreMult * b.pactMult).toFixed(2)}</strong></div>
    <div class="mult-insp-row"><span>코인 보상 배수</span><strong class="num" style="color:#80ed99">×${b.coinMult.toFixed(2)}</strong></div>
    ${bossRow}
    <div class="mult-insp-total"><span>예상 총 점수 배수</span><span class="num">×${b.effectiveScoreMult.toFixed(2)}</span></div>
  `;
}

function renderDifficultyModal() {
  const diffId = profile.selectedDifficulty || 'standard';
  const muts = profile.selectedMutators || [];
  const bonus = computeRunDifficultyBonus(diffId, muts);

  if (el.diffSummaryMult) {
    el.diffSummaryMult.textContent =
      `×${bonus.totalScoreMult.toFixed(2)} SCORE · ×${bonus.totalCoinMult.toFixed(2)} COIN` +
      (bonus.heat > 0 ? ` (HEAT ${bonus.heat})` : '');
  }

  if (el.diffPresetList) {
    el.diffPresetList.innerHTML = '';
    for (const id of DIFFICULTY_ORDER) {
      const p = DIFFICULTY_PRESETS[id];
      const btn = document.createElement('button');
      btn.className = `diff-preset-card${id === diffId ? ' active' : ''}`;
      btn.style.setProperty('--dc', p.color);
      btn.innerHTML = `
        <div class="diff-preset-top">
          <span class="diff-preset-name">${p.label} (${p.shortLabel})</span>
          <span class="diff-preset-mult num">×${p.scoreMult.toFixed(1)}</span>
        </div>
        <div class="diff-preset-desc">${p.desc}</div>
      `;
      btn.addEventListener('click', () => {
        sound.playClick();
        applySelectedDifficulty(id, false);
        renderDifficultyModal();
      });
      el.diffPresetList.appendChild(btn);
    }
  }

  if (el.mutatorList) {
    el.mutatorList.innerHTML = '';
    for (const m of PRISM_MUTATORS) {
      const active = muts.includes(m.id);
      const btn = document.createElement('button');
      btn.className = `mutator-card${active ? ' active' : ''}`;
      btn.innerHTML = `
        <div>
          <div class="mutator-title">${m.name}</div>
          <div class="mutator-desc">${m.desc}</div>
        </div>
        <span class="mutator-badge num">${active ? 'ON' : `+${Math.round(m.scoreBonus * 100)}%`}</span>
      `;
      btn.addEventListener('click', () => {
        sound.playClick();
        const set = new Set(profile.selectedMutators || []);
        if (set.has(m.id)) set.delete(m.id);
        else set.add(m.id);
        profile.selectedMutators = [...set];
        saveProfile(profile);
        syncDifficultyBarUI();
        renderDifficultyModal();
      });
      el.mutatorList.appendChild(btn);
    }
  }

  const mastery = profile.mastery || { crowns: {}, blastMaxHeat: 0 };
  if (el.masteryMaxHeat) {
    el.masteryMaxHeat.textContent = `MAX HEAT ${mastery.blastMaxHeat || 0} / 4`;
  }
  if (el.masteryCrownsGrid) {
    const games = [
      { id: 'suika', label: '멜론' },
      { id: 'neko', label: '고양이' },
      { id: 'blast', label: '블라스트' },
      { id: 'flow', label: '플로우' },
      { id: 'survivor', label: '서바이버' },
      { id: 'merge', label: '머지' },
      { id: 'forge', label: '포지' },
    ];
    el.masteryCrownsGrid.innerHTML = games.map((g) => {
      const rank = mastery.crowns?.[g.id] || 0;
      const meta = CROWN_META[rank] || CROWN_META[0];
      return `<div class="crown-card" style="border-color:${rank > 0 ? meta.color : 'rgba(255,255,255,0.08)'}">
        <strong>${g.label}</strong>
        <span style="color:${meta.color}">${rank > 0 ? `★ ${meta.name.replace(' 크라운', '')}` : '미달성'}</span>
      </div>`;
    }).join('');
  }
}

function openDifficultyModal() {
  renderDifficultyModal();
  el.modalDifficulty?.classList.remove('hidden');
}

function applySelectedDifficulty(diffId, immediateRestart = true) {
  profile.selectedDifficulty = diffId;
  saveProfile(profile);
  syncDifficultyBarUI();
  const preset = getDifficultyPreset(diffId);

  if (!immediateRestart) return;

  if (arcadeHub?.activeId === 'blast') {
    if (engine?.mode === 'daily') {
      showToast('데일리 챌린지는 STANDARD 고정입니다 (어드벤처/클래식에 적용됨)', 2600);
    } else {
      startNewRun(engine?.mode || 'adventure');
      showToast(`[${preset.label}] 난이도로 PRISM BLAST 시작! (×${preset.scoreMult.toFixed(1)} 점수)`, 2400);
    }
  } else if (['suika', 'neko', 'flow', 'survivor', 'merge', 'forge'].includes(arcadeHub?.activeId)) {
    arcadeHub.applyDifficulty(diffId);
    showToast(`[${preset.label}] 전술 규칙 적용 완료! (×${preset.scoreMult.toFixed(1)} 점수)`, 2300);
  } else {
    showToast(`기본 난이도를 [${preset.label}]로 설정했습니다`, 2000);
  }
}

function handleDifficultyClear(gameId, diffId, heat = 0) {
  const res = recordDifficultyClear(profile, gameId, diffId, heat);
  if (res.upgraded) {
    const meta = CROWN_META[res.rank] || CROWN_META[1];
    sound.playStageClear();
    showToast(`마스터리 크라운 승급! [${meta.name}] 달성`, 3400);
  }
  const claimable = countClaimableMissions(profile);
  el.missionBadge.textContent = String(claimable);
  el.missionBadge.classList.toggle('hidden', claimable === 0);
}

function syncSoundButton() {
  const iconMarkup = profile.settings.sound
    ? '<use href="#ic-sound-on"/>'
    : '<use href="#ic-sound-off"/>';
  el.soundIconSvg.innerHTML = iconMarkup;
  el.soundLabelText.textContent = profile.settings.sound ? '사운드 ON' : '사운드 OFF';
  const quickSvg = document.getElementById('quickMuteSvg');
  if (quickSvg) quickSvg.innerHTML = iconMarkup;
}

function openHomeModal() {
  clearPendingModalTimer();
  const saved = loadActiveRun();
  el.btnResumeRun.classList.toggle('hidden', !saved);
  el.homeBestAdventure.textContent = (profile.highScores.adventure || 0).toLocaleString();
  el.homeBestClassic.textContent = (profile.highScores.classic || 0).toLocaleString();
  const todayKey = getTodayDateKey();
  el.dailyDateTag.textContent = todayKey.slice(5);
  el.homeBestDaily.textContent = (profile.highScores.daily[todayKey] || 0).toLocaleString();

  // Populate 7-game Arcade Hub directory inside Lobby modal
  const hubGrid = document.getElementById('hubGamesGrid');
  if (hubGrid) {
    hubGrid.innerHTML = '';
    for (const g of ARCADE_GAMES) {
      if (g.id === 'home') continue;
      const bestVal =
        g.id === 'blast'
          ? (profile.highScores.adventure || 0).toLocaleString()
          : g.id === 'forge'
          ? `${profile.arcadeHighScores?.forge || 1}F`
          : (profile.arcadeHighScores?.[g.id] || 0).toLocaleString();
      const tile = document.createElement('button');
      tile.className = `hub-game-tile ${arcadeHub.activeId === g.id ? 'active' : ''}`;
      tile.innerHTML = `
        <div class="hub-tile-head">${svgUse(g.icon, 'ic ic-xs')}<span>${g.name}</span></div>
        <div class="hub-tile-genre">${g.genre}</div>
        <div class="hub-tile-best num">BEST ${bestVal}</div>
      `;
      tile.addEventListener('click', () => {
        sound.playClick();
        el.modalHome.classList.add('hidden');
        arcadeHub.switchTo(g.id);
      });
      hubGrid.appendChild(tile);
    }
  }

  syncSoundButton();
  el.modalHome.classList.remove('hidden');
}

function renderDraftModalContent(overkill = false) {
  el.draftClearLabel.textContent = overkill
    ? `STAGE ${engine.stage} OVERKILL CLEAR`
    : `STAGE ${engine.stage} CLEAR`;
  el.draftSubText.textContent = overkill
    ? '오버킬 보너스 발동! 희귀·에픽 유물 확률이 대폭 상승했습니다'
    : '보급품·서약을 정비하고 유물 1개를 선택하면 다음 스테이지로 이동합니다';

  el.bazaarGoldValue.textContent = String(engine.runGold);
  el.bazaarInterestText.textContent = `이자 +${engine.lastInterestEarned}G`;
  el.btnRerollDraft.textContent = `리롤 ${engine.draftRerollCost}G`;
  el.btnRerollDraft.disabled = engine.runGold < engine.draftRerollCost;

  // Relics 3-choice
  el.relicChoices.innerHTML = '';
  const ownedSet = new Set(engine.relics);
  const choices = engine.pendingDraft || [];

  if (choices.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.className = 'shop-item-desc';
    emptyMsg.style.textAlign = 'center';
    emptyMsg.style.padding = '10px';
    emptyMsg.textContent = '모든 유물을 최대 스택까지 수집했습니다! 아래 버튼으로 보너스 골드를 받고 진행하세요.';
    el.relicChoices.appendChild(emptyMsg);
  }

  for (const relic of choices) {
    const ownedCount = engine.relics.filter((id) => id === relic.id).length;
    const completesSyn = SYNERGY_CATALOG.find(
      (s) => s.requires.includes(relic.id) && s.requires.every((r) => r === relic.id || ownedSet.has(r))
    );

    const btn = document.createElement('button');
    btn.className = `relic-option rarity-${relic.rarity}`;
    btn.innerHTML = `
      <div class="relic-icon-big">${svgUse(relic.icon || 'prism', 'ic')}</div>
      <div class="relic-info">
        <div class="relic-title-row">
          <span class="relic-name">${relic.name}${ownedCount > 0 ? ` Lv.${ownedCount + 1}` : ''}</span>
          <span class="rarity-tag ${relic.rarity}">${relic.rarity}</span>
        </div>
        <div class="relic-desc">${relic.desc}</div>
        ${completesSyn ? `<div class="synergy-hint">시너지 각성: ${completesSyn.name} — ${completesSyn.desc}</div>` : ''}
      </div>
    `;
    btn.addEventListener('click', () => {
      sound.playStageClear();
      const res = engine.selectRelic(relic.id);
      syncCoinsFromEngine();
      recordRunProgress(profile, engine, false);
      el.modalDraft.classList.add('hidden');
      updateAllUI();
      syncAudioMood();
      saveActiveRun(engine);

      if (res?.unlockedSynergies?.length > 0) {
        const syn = res.unlockedSynergies[0];
        showToast(`시너지 각성! [${syn.name}] ${syn.desc}`, 3800);
      } else if (engine.stageConfig.boss) {
        showToast(`${engine.stageConfig.boss.name} — ${engine.stageConfig.boss.desc}`, 4000);
      } else if (engine.activePact) {
        showToast(`[${engine.activePact.name}] 활성화! 목표 ${engine.stageConfig.targetScore.toLocaleString()}점`, 3200);
      } else {
        showToast(`STAGE ${engine.stage} 목표 ${engine.stageConfig.targetScore.toLocaleString()}점`, 2200);
      }
    });
    el.relicChoices.appendChild(btn);
  }

  // Mid-Run Supply Shelf
  el.bazaarGrid.innerHTML = '';
  for (const item of BAZAAR_ITEMS) {
    const bought = engine.bazaarBought.includes(item.id);
    const btn = document.createElement('button');
    btn.className = 'bazaar-item';
    btn.disabled = bought || engine.runGold < item.cost;
    btn.innerHTML = `
      ${svgUse(item.icon, 'ic ic-sm')}
      <span>${item.name}</span>
      <span class="bazaar-cost num">${bought ? '구매됨' : `${item.cost}G`}</span>
    `;
    btn.addEventListener('click', () => {
      const res = engine.buyBazaarItem(item.id);
      if (res.ok) {
        sound.playCoin();
        saveActiveRun(engine);
        renderDraftModalContent(overkill);
        updateHeaderAndHUD();
      }
    });
    el.bazaarGrid.appendChild(btn);
  }

  // Optional High-Risk Prism Pacts
  el.pactGrid.innerHTML = '';
  for (const pact of engine.pendingPactChoices || []) {
    const isSelected = engine.selectedNextPactId === pact.id;
    const btn = document.createElement('button');
    btn.className = `pact-card ${isSelected ? 'active' : ''}`;
    btn.innerHTML = `
      <span class="pact-name">${pact.name}${isSelected ? ' (선택됨)' : ''}</span>
      <span class="pact-risk">${pact.riskDesc}</span>
      <span class="pact-reward">${pact.rewardDesc}</span>
    `;
    btn.addEventListener('click', () => {
      sound.playClick();
      engine.selectNextPact(pact.id);
      renderDraftModalContent(overkill);
    });
    el.pactGrid.appendChild(btn);
  }
}

function openDraftModal(overkill = false) {
  renderDraftModalContent(overkill);
  el.modalDraft.classList.remove('hidden');
}

function openReviveModal() {
  const isTurns = engine.gameOverReason === 'out_of_turns';
  el.reviveDesc.textContent = isTurns
    ? '1런 1회 한정! +5턴을 즉시 긴급 충전하고 스테이지 돌파를 이어갈까요?'
    : '1런 1회 한정! 보드 중앙 4×4를 분쇄하고 새 블록을 지급받아 생존할까요?';
  el.btnAcceptRevive.textContent = `${REVIVE_COIN_COST} 코인으로 긴급 복구 (보유 ${profile.coins.toLocaleString()})`;
  el.btnAcceptRevive.disabled = profile.coins < REVIVE_COIN_COST;
  el.modalRevive.classList.remove('hidden');
}

function openShopModal() {
  el.shopCoinValue.textContent = profile.coins.toLocaleString();
  renderShopLists();
  el.modalShop.classList.remove('hidden');
}

function renderShopLists() {
  el.shopCoinValue.textContent = profile.coins.toLocaleString();
  el.coinValue.textContent = profile.coins.toLocaleString();

  el.shopUpgradesList.innerHTML = '';
  for (const u of UPGRADE_CATALOG) {
    const lvl = profile.upgrades[u.id] || 0;
    const maxed = lvl >= u.maxLevel;
    const cost = getUpgradeCost(u, lvl);

    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div class="relic-icon-big">${svgUse(UPGRADE_ICON_MAP[u.id] || 'prism', 'ic')}</div>
      <div class="shop-item-info">
        <div class="shop-item-title">${u.name} <span style="color:var(--accent)">Lv.${lvl}/${u.maxLevel}</span></div>
        <div class="shop-item-desc">${u.desc}</div>
      </div>
      <button class="buy-btn num" ${maxed || profile.coins < cost ? 'disabled' : ''}>
        ${maxed ? 'MAX' : `${cost}`}
      </button>
    `;
    const btn = row.querySelector('.buy-btn');
    btn.addEventListener('click', () => {
      const res = buyUpgrade(profile, u.id);
      if (res.ok) {
        sound.playCoin();
        engine.metaUpgrades = { ...profile.upgrades };
        showToast(`${u.name} Lv.${res.newLevel} 업그레이드 완료`);
        renderShopLists();
        updateAllUI();
      }
    });
    el.shopUpgradesList.appendChild(row);
  }

  el.shopThemesList.innerHTML = '';
  for (const t of THEME_CATALOG) {
    const unlocked = profile.unlockedThemes.includes(t.id);
    const active = profile.activeTheme === t.id;
    const swatches = t.preview
      .map((c) => `<span class="swatch" style="background:${c}"></span>`)
      .join('');

    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div class="shop-item-info">
        <div class="shop-item-title">${t.name}</div>
        <div class="theme-swatches">${swatches}</div>
      </div>
      <button class="buy-btn num ${active ? 'equipped' : ''}" ${!unlocked && profile.coins < t.cost ? 'disabled' : ''}>
        ${active ? '적용 중' : unlocked ? '선택' : `${t.cost}`}
      </button>
    `;
    const btn = row.querySelector('.buy-btn');
    btn.addEventListener('click', () => {
      const res = selectOrBuyTheme(profile, t.id);
      if (res.ok) {
        sound.playCoin();
        applyTheme(t.id);
        showToast(`${t.name} 테마 적용`);
        renderShopLists();
      }
    });
    el.shopThemesList.appendChild(row);
  }
}

function updateRankAndBountyDots() {
  const bonus = getGlobalArcadeBonus(profile);
  const xp = profile.arcadeRank?.xp || 0;
  const need = getXpNeeded(bonus.level);
  const pct = Math.min(100, Math.round((xp / Math.max(1, need)) * 100));

  if (el.rankBadge) el.rankBadge.textContent = `RANK LV.${bonus.level}`;
  if (el.rankFill) el.rankFill.style.width = `${pct}%`;
  if (el.rankBonus) el.rankBonus.textContent = `+${bonus.scorePct}% SCORE · +${bonus.coinPct}% COIN`;

  const b = ensureTodayBounties(profile);
  document.querySelectorAll('#arcadeSwitcher [data-game-id]').forEach((btn) => {
    const id = btn.dataset.gameId;
    const def = DAILY_BOUNTY_CATALOG.find((x) => x.id === id);
    const dot = btn.querySelector('.bounty-dot');
    if (dot && def) {
      const claimableOrOpen = !b.claimed.includes(id);
      dot.classList.toggle('hidden', !claimableOrOpen);
    }
  });
}

function handleArcadeProgress(gameId, evt, amount = 1) {
  let xpGain = 0;
  if (gameId === 'blast' && evt === 'lines') {
    xpGain = amount * 8;
    recordBountyProgress(profile, 'blast', amount);
  } else if (gameId === 'suika' && evt === 'tier5') {
    xpGain = 26 * amount;
    recordBountyProgress(profile, 'suika', amount);
  } else if (gameId === 'neko' && evt === 'tier5') {
    xpGain = 26 * amount;
    recordBountyProgress(profile, 'neko', amount);
  } else if (gameId === 'flow' && evt === 'stage') {
    xpGain = 45 * amount;
    recordBountyProgress(profile, 'flow', amount);
  } else if (gameId === 'survivor' && evt === 'kill') {
    xpGain = 2 * amount;
    recordBountyProgress(profile, 'survivor', amount);
  } else if (gameId === 'survivor' && evt === 'wave') {
    xpGain = 25 * amount;
  } else if (gameId === 'survivor' && evt === 'boss') {
    xpGain = 70 * amount;
  } else if (gameId === 'merge' && evt === 'tier5') {
    xpGain = 22 * amount;
    recordBountyProgress(profile, 'merge', amount);
  } else if (gameId === 'forge' && evt === 'boss') {
    xpGain = 12 * amount;
    recordBountyProgress(profile, 'forge', amount);
  } else if (gameId === 'forge' && evt === 'prestige') {
    xpGain = 120 * amount;
  }

  if (xpGain > 0) {
    const r = addArcadeXp(profile, xpGain);
    if (r.leveledUp) {
      sound.playStageClear();
      showToast(`ARCADE RANK UP! LV.${r.newLevel} 달성 (+${r.bonusCoins} 코인 & 영구 보너스 상승!)`, 3600);
    }
  }
  checkPassiveTrophies();
  updateRankAndBountyDots();
  refreshSpotlightRail();
  const claimable = countClaimableMissions(profile);
  el.missionBadge.textContent = String(claimable);
  el.missionBadge.classList.toggle('hidden', claimable === 0);
}

function selectMissionsTab(tabName) {
  document.querySelectorAll('[data-mission-tab]').forEach((b) =>
    b.classList.toggle('active', b.dataset.missionTab === tabName)
  );
  el.bountiesTabPane.classList.toggle('hidden', tabName !== 'bounties');
  el.trophiesTabPane?.classList.toggle('hidden', tabName !== 'trophies');
  el.missionsTabPane.classList.toggle('hidden', tabName !== 'missions');
  el.codexTabPane.classList.toggle('hidden', tabName !== 'codex');
}

function openMissionsModal(initialTab = 'bounties') {
  const codex = getCodexProgress(profile);
  el.codexPctTab.textContent = `${codex.percent}%`;
  el.codexSummaryText.textContent = `${codex.found} / ${codex.total} (${codex.percent}%)`;

  const unlockedSet = new Set(profile.unlockedTrophies || []);
  if (el.trophiesCountTab) el.trophiesCountTab.textContent = `${unlockedSet.size}`;
  if (el.trophiesSummaryText) el.trophiesSummaryText.textContent = `${unlockedSet.size} / ${TROPHY_CATALOG.length}`;

  // Render Daily 7-Game Bounties
  const b = ensureTodayBounties(profile);
  const allClaimed = b.claimed.length >= DAILY_BOUNTY_CATALOG.length;
  el.btnClaimJackpot.disabled = b.jackpotClaimed || !allClaimed;
  el.btnClaimJackpot.textContent = b.jackpotClaimed
    ? '수령 완료'
    : allClaimed
    ? '+200 코인 수령!'
    : `${b.claimed.length}/${DAILY_BOUNTY_CATALOG.length} 완료`;

  el.bountiesList.innerHTML = '';
  for (const d of DAILY_BOUNTY_CATALOG) {
    const cur = Math.min(d.target, b.progress[d.id] || 0);
    const done = cur >= d.target;
    const claimed = b.claimed.includes(d.id);
    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div class="shop-item-info">
        <div class="shop-item-title">${d.game}</div>
        <div class="shop-item-desc">${d.desc} (${cur} / ${d.target}) · +${d.xp} XP</div>
      </div>
      <button class="buy-btn num ${claimed ? 'equipped' : ''}" ${!done || claimed ? 'disabled' : ''}>
        ${claimed ? '완료' : done ? `+${d.coins}` : '진행 중'}
      </button>
    `;
    const btn = row.querySelector('.buy-btn');
    btn.addEventListener('click', () => {
      const res = claimDailyBounty(profile, d.id);
      if (res.ok) {
        sound.playCoin();
        showToast(`바운티 보상 +${res.coins} 코인 & +${res.xp} XP!`);
        openMissionsModal('bounties');
        updateHeaderAndHUD();
        updateRankAndBountyDots();
        refreshSpotlightRail();
      }
    });
    el.bountiesList.appendChild(row);
  }

  // Render 18 Cross-Arcade Trophies
  if (el.trophiesGrid) {
    el.trophiesGrid.innerHTML = '';
    for (const t of TROPHY_CATALOG) {
      const unlocked = unlockedSet.has(t.id);
      const badge = t.tier === 'prismatic' ? '👑' : t.tier === 'gold' ? '🏆' : t.tier === 'silver' ? '🥈' : '🥉';
      const card = document.createElement('div');
      card.className = `codex-card ${unlocked ? `trophy-${t.tier}` : 'locked'}`;
      card.innerHTML = `
        <div class="codex-head"><span>${unlocked ? badge : '🔒'}</span><span>${t.name}</span></div>
        <div class="codex-desc">${t.desc} (+${t.coins}C)</div>
      `;
      el.trophiesGrid.appendChild(card);
    }
  }

  el.streakDays.textContent = profile.dailyStreak || 1;
  el.statTotalLines.textContent = (profile.stats.totalLines || 0).toLocaleString();

  const canStreak = canClaimDailyStreakReward(profile);
  const streakAmt = getTodayStreakRewardAmount(profile);
  el.btnClaimStreak.textContent = canStreak ? `출석 +${streakAmt}` : '수령 완료';
  el.btnClaimStreak.disabled = !canStreak;
  el.btnClaimStreak.classList.toggle('equipped', !canStreak);

  el.missionsList.innerHTML = '';
  for (const m of MISSION_CATALOG) {
    const current = Math.min(m.target, profile.stats[m.metric] || 0);
    const done = current >= m.target;
    const claimed = profile.claimedMissions.includes(m.id);

    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div class="shop-item-info">
        <div class="shop-item-title">${m.title}</div>
        <div class="shop-item-desc">${m.desc} (${current.toLocaleString()} / ${m.target.toLocaleString()})</div>
      </div>
      <button class="buy-btn num ${claimed ? 'equipped' : ''}" ${!done || claimed ? 'disabled' : ''}>
        ${claimed ? '완료' : done ? `+${m.reward}` : '진행 중'}
      </button>
    `;
    const btn = row.querySelector('.buy-btn');
    btn.addEventListener('click', () => {
      const res = claimMission(profile, m.id);
      if (res.ok) {
        sound.playCoin();
        showToast(`미션 보상 +${res.reward} 코인 획득`);
        openMissionsModal('missions');
        updateHeaderAndHUD();
      }
    });
    el.missionsList.appendChild(row);
  }

  // Render Expanded Codex: 11 Suika Fruits + 11 Neko Breeds + Blast Synergies & Relics
  el.codexGrid.innerHTML = '';
  const foundFruits = new Set(profile.codex?.discoveredFruits || [0]);
  const foundCats = new Set(profile.codex?.discoveredCats || [0]);
  const foundSyns = new Set(profile.codex?.discoveredSynergies || []);
  const foundRelics = new Set(profile.codex?.discoveredRelics || []);

  FRUIT_TIERS.forEach((f, idx) => {
    const unlocked = foundFruits.has(idx);
    const card = document.createElement('div');
    card.className = `codex-card ${unlocked ? '' : 'locked'}`;
    card.innerHTML = `
      <div class="codex-head"><span style="color:${f.color}">●</span><span>${unlocked ? `${idx + 1}. ${f.name}` : `${idx + 1}. ??? (과일)`}</span></div>
      <div class="codex-desc">${unlocked ? `멜론 드롭 · 기본 +${f.pts}점` : '멜론 드롭에서 합성해 발견하세요.'}</div>
    `;
    el.codexGrid.appendChild(card);
  });

  CAT_TIERS.forEach((c, idx) => {
    const unlocked = foundCats.has(idx);
    const card = document.createElement('div');
    card.className = `codex-card ${unlocked ? '' : 'locked'}`;
    card.innerHTML = `
      <div class="codex-head"><span style="color:${c.color}">●</span><span>${unlocked ? `${idx + 1}. ${c.name}` : `${idx + 1}. ??? (냥이)`}</span></div>
      <div class="codex-desc">${unlocked ? `고양이 머지 · 기본 +${c.pts}점` : '고양이 머지에서 합성해 발견하세요.'}</div>
    `;
    el.codexGrid.appendChild(card);
  });

  for (const syn of SYNERGY_CATALOG) {
    const unlocked = foundSyns.has(syn.id);
    const card = document.createElement('div');
    card.className = `codex-card synergy ${unlocked ? '' : 'locked'}`;
    card.innerHTML = `
      <div class="codex-head">${svgUse(syn.icon || 'crown', 'ic ic-xs')}<span>${unlocked ? syn.name : '??? (시너지)'}</span></div>
      <div class="codex-desc">${unlocked ? syn.desc : '특정 유물 2종을 함께 보유하면 각성합니다.'}</div>
    `;
    el.codexGrid.appendChild(card);
  }

  const relicCrowns = profile.mastery?.relicCrowns || {};
  for (const r of RELIC_CATALOG) {
    const unlocked = foundRelics.has(r.id);
    const cRank = relicCrowns[r.id] || 0;
    const cMeta = CROWN_META[cRank];
    const crownTag = cRank > 0 ? `<span class="relic-crown-dot" style="color:${cMeta.color}">★${cMeta.name.slice(0, 2)}</span>` : '';
    const card = document.createElement('div');
    card.className = `codex-card ${unlocked ? '' : 'locked'}`;
    card.innerHTML = `
      <div class="codex-head">${svgUse(r.icon || 'prism', 'ic ic-xs')}<span>${unlocked ? r.name : '???'}</span>${crownTag}</div>
      <div class="codex-desc">${unlocked ? r.desc : '어드벤처 드래프트에서 발견하세요.'}</div>
    `;
    el.codexGrid.appendChild(card);
  }

  selectMissionsTab(initialTab);
  el.modalMissions.classList.remove('hidden');
}

function openGameOverModal(isNewBest) {
  el.newBestBadge.classList.toggle('hidden', !isNewBest);

  if (engine.gameOverReason === 'daily_complete') {
    el.gameOverTitle.textContent = 'DAILY COMPLETE';
    el.gameOverReason.textContent = '오늘의 36턴 챌린지를 완주했습니다';
  } else if (engine.gameOverReason === 'out_of_turns') {
    el.gameOverTitle.textContent = 'TURN LIMIT';
    el.gameOverReason.textContent = `STAGE ${engine.stage} 목표까지 ${Math.max(0, engine.stageConfig.targetScore - engine.stageScore).toLocaleString()}점 부족했습니다`;
  } else {
    el.gameOverTitle.textContent = 'RUN COMPLETE';
    el.gameOverReason.textContent = '더 이상 배치할 공간이 없습니다';
  }

  const syns = engine.getActiveSynergies();
  el.summaryScore.textContent = engine.score.toLocaleString();
  el.summaryBuildLine.textContent =
    syns.length > 0 ? `완성 시너지: ${syns.map((s) => s.name).join(' · ')}` : `SEED #${engine.initialSeed}`;
  el.summaryStage.textContent =
    engine.mode === 'adventure' ? `STAGE ${engine.stage}` : engine.mode.toUpperCase();
  el.summaryBestBlast.textContent = `+${engine.bestSingleBlast.toLocaleString()}`;
  el.summaryCombo.textContent = `x${engine.maxCombo}`;
  el.summaryCoins.textContent = `+${engine.coinsEarned}`;

  const beatRival = engine.rival && engine.score > engine.rival.score;
  el.challengeBtnLabel.textContent = beatRival ? '역전 도전장 보내기' : '같은 판 도전장';

  el.modalGameOver.classList.remove('hidden');
}

function updateHeaderAndHUD() {
  el.coinValue.textContent = profile.coins.toLocaleString();
  const claimable = countClaimableMissions(profile);
  el.missionBadge.textContent = String(claimable);
  el.missionBadge.classList.toggle('hidden', claimable === 0);

  if (typeof arcadeHub !== 'undefined' && arcadeHub && arcadeHub.activeId !== 'blast') {
    return;
  }

  el.modeTitle.textContent = engine.stageConfig?.title || 'PRISM BLAST';
  el.bestValue.textContent = Math.max(getBestForCurrentMode(), engine.score).toLocaleString();
  el.runGoldValue.textContent = String(engine.runGold);
  el.runGoldMini.classList.toggle('hidden', engine.mode !== 'adventure');

  // Rival Ghost Pace Bar (with 5-turn checkpoint comparison!)
  if (engine.rival && engine.rival.score > 0) {
    el.rivalBar.classList.remove('hidden');
    const cpIdx = Math.floor(engine.turnsPlayed / 5) - 1;
    const cpScore = engine.rival.checkpoints?.[cpIdx];
    const compareTarget = cpScore && engine.score < engine.rival.score ? cpScore : engine.rival.score;
    const diff = engine.score - compareTarget;
    el.rivalBar.classList.toggle('winning', diff > 0);
    el.rivalDiff.textContent =
      cpScore && engine.score < engine.rival.score
        ? `${(cpIdx + 1) * 5}턴 페이스 ${diff >= 0 ? '+' : ''}${diff.toLocaleString()} (최종 ${engine.rival.score.toLocaleString()})`
        : diff > 0
        ? `+${diff.toLocaleString()}점 추월! (목표 ${engine.rival.score.toLocaleString()})`
        : `${Math.abs(diff).toLocaleString()}점 남음 (목표 ${engine.rival.score.toLocaleString()})`;
  } else {
    el.rivalBar.classList.add('hidden');
  }

  const boss = engine.stageConfig?.boss;
  el.bossTag.classList.toggle('hidden', !boss);
  if (boss) el.bossTag.textContent = boss.badge;

  el.pactTag.classList.toggle('hidden', !engine.activePact);
  if (engine.activePact) el.pactTag.textContent = engine.activePact.name;

  if (engine.mode === 'classic') {
    el.stageRow.classList.add('hidden');
    el.stageProgressTrack.classList.add('hidden');
  } else {
    el.stageRow.classList.remove('hidden');
    el.stageProgressTrack.classList.remove('hidden');

    const target = engine.stageConfig?.targetScore || 1;
    const pct = Math.min(100, Math.round((engine.stageScore / target) * 100));
    el.stageProgressText.textContent = `${engine.stageScore.toLocaleString()} / ${target.toLocaleString()}`;
    el.stageProgressFill.style.width = `${pct}%`;

    el.turnsValue.textContent = String(engine.turnsLeft ?? 0);
    el.turnsPill.classList.toggle('danger', (engine.turnsLeft ?? 99) <= 4);
  }

  if (engine.feverTurns > 0) {
    el.feverBox.classList.add('active');
    el.feverLabel.textContent = `FEVER ${engine.feverTurns}`;
    el.feverFill.style.width = `${(engine.feverTurns / 5) * 100}%`;
  } else {
    el.feverBox.classList.remove('active');
    el.feverLabel.textContent = 'FEVER';
    el.feverFill.style.width = `${engine.feverGauge}%`;
  }

  el.comboText.textContent = `x${Math.max(1, engine.combo)}`;
  el.comboPill.classList.toggle('hot', engine.combo >= 2 && engine.comboGrace > 1);
  el.comboPill.classList.toggle('urgent', engine.combo >= 2 && engine.comboGrace === 1);
  const pips = el.gracePips.querySelectorAll('.pip');
  pips.forEach((pip, idx) => {
    pip.classList.toggle('lit', idx < engine.comboGrace);
  });

  el.relicsStrip.innerHTML = '';
  for (const syn of engine.getActiveSynergies()) {
    const chip = document.createElement('button');
    chip.className = 'relic-chip synergy';
    chip.insertAdjacentHTML('beforeend', svgUse(syn.icon || 'crown', 'ic ic-xs'));
    const label = document.createElement('span');
    label.textContent = syn.name;
    chip.appendChild(label);
    chip.addEventListener('click', () => showToast(`[시너지] ${syn.name}: ${syn.desc}`, 3200));
    el.relicsStrip.appendChild(chip);
  }

  const counts = {};
  for (const id of engine.relics) counts[id] = (counts[id] || 0) + 1;
  for (const [id, cnt] of Object.entries(counts)) {
    const r = RELIC_BY_ID[id];
    if (!r) continue;
    const chip = document.createElement('button');
    chip.className = 'relic-chip';
    chip.dataset.relicId = id;
    chip.insertAdjacentHTML('beforeend', svgUse(r.icon || 'prism', 'ic ic-xs'));
    const label = document.createElement('span');
    label.textContent = `${r.name}${cnt > 1 ? ` ×${cnt}` : ''}`;
    chip.appendChild(label);
    chip.addEventListener('click', () => showToast(`${r.name}: ${r.desc}`, 3000));
    el.relicsStrip.appendChild(chip);
  }

  const vaultSealed = engine.isVaultSealed();
  const isVaultDragging = interaction.drag?.source === 'vault';
  el.vaultSlot.classList.toggle('locked', vaultSealed || (engine.vaultUsedThisTurn && !engine.vaultPiece));
  el.vaultSlot.classList.toggle('has-piece', Boolean(engine.vaultPiece && !vaultSealed));
  el.vaultSlot.classList.toggle('dragging', Boolean(isVaultDragging));
  el.vaultSub.textContent = vaultSealed
    ? '봉인됨'
    : engine.vaultPiece
    ? '드래그/교체'
    : engine.vaultUsedThisTurn
    ? '대기'
    : '보관';
  renderer.renderPieceThumbnail(vaultCanvas, engine.vaultPiece);

  el.countHammer.textContent = String(engine.tools.hammer);
  el.countReroll.textContent = String(engine.tools.reroll);
  el.countBomb.textContent = String(engine.tools.bomb);

  el.btnToolHammer.disabled = engine.tools.hammer <= 0 || engine.status !== 'playing';
  el.btnToolReroll.disabled = engine.tools.reroll <= 0 || engine.status !== 'playing';
  el.btnToolBomb.disabled = engine.tools.bomb <= 0 || engine.status !== 'playing';

  el.btnToolHammer.classList.toggle('active', interaction.activeTool === 'hammer');
  el.btnToolBomb.classList.toggle('active', interaction.activeTool === 'bomb');
  if (el.multiplierInspector && !el.multiplierInspector.classList.contains('hidden')) {
    renderMultiplierInspector();
  }
}

function updateTrayUI() {
  el.traySlots.forEach((slotEl, idx) => {
    const piece = engine.tray[idx];
    const canvas = slotEl.querySelector('canvas');
    const isUsed = !piece || piece.used;
    const isDragging = interaction.drag?.source === 'tray' && interaction.drag.slotIndex === idx;
    const canFit = !isUsed && canPlacePieceAnywhere(engine.board, piece.cells);

    slotEl.classList.toggle('used', isUsed);
    slotEl.classList.toggle('dragging', Boolean(isDragging));
    slotEl.classList.toggle('selected', interaction.selectedSlot === idx && !isUsed);
    slotEl.classList.toggle('unplayable', !isUsed && !canFit);

    renderer.renderPieceThumbnail(canvas, piece);
  });
}

function updateAllUI() {
  updateHeaderAndHUD();
  updateTrayUI();
}

function cancelToolMode() {
  interaction.activeTool = null;
  interaction.hoverCell = null;
  el.toolBanner.classList.add('hidden');
  if (engine) updateHeaderAndHUD();
}

function enterToolMode(tool) {
  if (interaction.activeTool === tool) {
    cancelToolMode();
    return;
  }
  interaction.selectedSlot = null;
  interaction.activeTool = tool;
  el.toolBannerText.textContent =
    tool === 'hammer'
      ? '파괴할 블록 1칸을 보드에서 탭하세요'
      : '3×3 폭파할 중심 칸을 보드에서 탭하세요';
  el.toolBanner.classList.remove('hidden');
  sound.playClick();
  updateAllUI();
}

function handlePostActionOutcomes(fx) {
  syncCoinsFromEngine();
  const { isNewBest } = recordRunProgress(profile, engine, fx.gameOver && !engine.canRevive());
  lastIsNewBest = isNewBest;
  syncAudioMood();
  updateAllUI();

  if (fx.overdraftTriggered) {
    showToast('비상 연장 코어 발동! -25G로 +4턴 연장', 3000);
  } else if (fx.bossAction) {
    showToast(fx.bossAction, 2800);
  }

  if (fx.stageCleared) {
    if (engine.stage >= 3) {
      handleDifficultyClear('blast', engine.difficulty, engine.mutators?.length || 0);
      recordRelicMastery(profile, engine);
    }
    sound.playStageClear();
    saveActiveRun(engine);
    clearPendingModalTimer();
    pendingModalTimer = setTimeout(() => {
      pendingModalTimer = null;
      openDraftModal(fx.overkill);
    }, 560);
  } else if (fx.gameOver) {
    clearPendingModalTimer();
    if (engine.canRevive()) {
      sound.playInvalid();
      pendingModalTimer = setTimeout(() => {
        pendingModalTimer = null;
        openReviveModal();
      }, 480);
    } else {
      clearActiveRun();
      if (fx.gameOverReason === 'daily_complete') sound.playStageClear();
      else sound.playGameOver();
      pendingModalTimer = setTimeout(() => {
        pendingModalTimer = null;
        openGameOverModal(isNewBest);
      }, 600);
    }
  } else {
    saveActiveRun(engine);
  }
}

function executePlacement(source, slotIndex, row, col) {
  const fx =
    source === 'vault'
      ? engine.placeFromVault(row, col)
      : engine.placePiece(slotIndex, row, col);

  if (!fx.ok) {
    sound.playInvalid();
    return false;
  }

  el.openingHint.classList.add('hidden');
  const colNorm = ((fx.scoreCenter?.c ?? 3.5) - 3.5) / 3.5;

  sound.playPlace(fx.pieceCellCount, colNorm);
  renderer.spawnPlacePop(fx.placedCells);

  if (fx.linesCount > 0 || fx.clearedCells.length > 0) {
    if (fx.linesCount > 0) handleArcadeProgress('blast', 'lines', fx.linesCount);
    if (fx.bombCenters.length > 0) sound.playBomb();
    else sound.playClear(fx.linesCount, fx.combo, colNorm);
    renderer.spawnClearFX(fx);
    playScoreCascade(fx);
    el.scoreValue.classList.add('bump');
    setTimeout(() => el.scoreValue.classList.remove('bump'), 150);
  }

  if (fx.feverTriggered) sound.playFever();

  interaction.selectedSlot = null;
  interaction.ghost = null;
  lastHoverClearKey = null;

  handlePostActionOutcomes(fx);
  return true;
}

function getDragLift(pointerType) {
  return pointerType === 'touch' ? 76 : 16;
}

function isPointInsideRect(x, y, rect) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

// Start drag from 3-piece tray
el.traySlots.forEach((slotEl, idx) => {
  slotEl.addEventListener('pointerdown', (e) => {
    if (engine.status !== 'playing') return;
    const piece = engine.tray[idx];
    if (!piece || piece.used) return;

    if (interaction.activeTool) cancelToolMode();
    renderer.syncBoardRect();

    e.preventDefault();
    sound.playPickup();

    const slotRect = slotEl.getBoundingClientRect();
    const lift = getDragLift(e.pointerType);
    interaction.drag = {
      source: 'tray',
      slotIndex: idx,
      piece,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      rawX: e.clientX,
      rawY: e.clientY,
      slotCenterX: slotRect.left + slotRect.width / 2,
      slotCenterY: slotRect.top + slotRect.height / 2,
      x: e.clientX,
      y: e.clientY - lift,
      moved: false,
    };

    renderer.beginDragSpring(interaction.drag.slotCenterX, interaction.drag.slotCenterY);
    updateGhostFromDrag();
    updateTrayUI();
  });
});

// Direct drag FROM Vault onto board (or tap Vault to store/swap!)
el.vaultSlot.addEventListener('pointerdown', (e) => {
  if (engine.status !== 'playing' || engine.isVaultSealed()) return;
  if (!engine.vaultPiece) return; // Empty vault -> handled by click swap

  if (interaction.activeTool) cancelToolMode();
  renderer.syncBoardRect();

  e.preventDefault();
  sound.playPickup();

  const rect = el.vaultSlot.getBoundingClientRect();
  const lift = getDragLift(e.pointerType);
  interaction.drag = {
    source: 'vault',
    slotIndex: -1,
    piece: engine.vaultPiece,
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    startX: e.clientX,
    startY: e.clientY,
    rawX: e.clientX,
    rawY: e.clientY,
    slotCenterX: rect.left + rect.width / 2,
    slotCenterY: rect.top + rect.height / 2,
    x: e.clientX,
    y: e.clientY - lift,
    moved: false,
  };

  renderer.beginDragSpring(interaction.drag.slotCenterX, interaction.drag.slotCenterY);
  updateGhostFromDrag();
  updateHeaderAndHUD();
});

function updateGhostFromDrag() {
  const drag = interaction.drag;
  if (!drag) {
    interaction.ghost = null;
    el.vaultSlot.classList.remove('drop-hover');
    return;
  }

  // Use RAW pointer coordinates (not lifted!) for accurate Vault drop hit-testing
  const vaultRect = el.vaultSlot.getBoundingClientRect();
  const overVault =
    drag.source === 'tray' &&
    !engine.vaultUsedThisTurn &&
    !engine.isVaultSealed() &&
    isPointInsideRect(drag.rawX, drag.rawY, vaultRect);
  el.vaultSlot.classList.toggle('drop-hover', overVault);

  if (overVault) {
    interaction.ghost = null;
    lastHoverClearKey = null;
    return;
  }

  const snap = renderer.findMagneticPlacement(
    drag.x,
    drag.y,
    drag.source,
    drag.slotIndex,
    drag.piece,
    engine
  );
  interaction.ghost = {
    row: snap.row,
    col: snap.col,
    piece: drag.piece,
    valid: snap.valid,
    preview: snap.preview,
  };

  const clearCount = (snap.preview?.rows?.length || 0) + (snap.preview?.cols?.length || 0);
  if (snap.valid && clearCount > 0) {
    const key = `${snap.row},${snap.col},${clearCount}`;
    if (key !== lastHoverClearKey) {
      lastHoverClearKey = key;
      sound.playHoverClear(clearCount);
    }
  } else {
    lastHoverClearKey = null;
  }
}

window.addEventListener('pointermove', (e) => {
  if (arcadeHub.activeId !== 'blast') return;
  if (interaction.drag && e.pointerId === interaction.drag.pointerId) {
    const drag = interaction.drag;
    drag.rawX = e.clientX;
    drag.rawY = e.clientY;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist > 10) drag.moved = true;
    const lift = getDragLift(drag.pointerType);
    drag.x = e.clientX;
    drag.y = e.clientY - lift;
    updateGhostFromDrag();
  } else if (interaction.activeTool) {
    const { row, col } = renderer.clientToBoardCell(e.clientX, e.clientY);
    interaction.hoverCell =
      row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE ? { row, col } : null;
  } else if (interaction.selectedSlot !== null) {
    const piece = engine.tray[interaction.selectedSlot];
    if (piece && !piece.used) {
      const snap = renderer.findMagneticPlacement(
        e.clientX,
        e.clientY,
        'tray',
        interaction.selectedSlot,
        piece,
        engine
      );
      interaction.ghost = snap.valid
        ? { row: snap.row, col: snap.col, piece, valid: true, preview: snap.preview }
        : null;
    }
  }
});

function triggerVaultSwapAction() {
  if (engine.status !== 'playing') return;
  if (engine.isVaultSealed()) {
    sound.playInvalid();
    showToast('금고 봉인 서약으로 이번 스테이지 Vault가 잠겨 있습니다');
    return;
  }
  if (engine.vaultUsedThisTurn) {
    sound.playInvalid();
    showToast('Vault는 한 턴에 1회만 교체할 수 있습니다');
    return;
  }
  let targetSlot = interaction.selectedSlot;
  if (targetSlot === null) {
    if (engine.vaultPiece) {
      const emptyIdx = engine.tray.findIndex((p) => p.used);
      targetSlot = emptyIdx !== -1 ? emptyIdx : engine.tray.findIndex((p) => !p.used);
    } else {
      targetSlot = engine.tray.findIndex((p) => !p.used);
    }
  }
  if (targetSlot === -1) return;
  const res = engine.swapWithVault(targetSlot);
  if (res.ok) {
    sound.playVault();
    interaction.selectedSlot = null;
    saveActiveRun(engine);
    updateAllUI();
  } else {
    sound.playInvalid();
  }
}

function handlePointerRelease(e) {
  if (arcadeHub.activeId !== 'blast') return;
  if (!interaction.drag || e.pointerId !== interaction.drag.pointerId) return;
  const drag = interaction.drag;
  const ghost = interaction.ghost;
  const droppedOnVault = el.vaultSlot.classList.contains('drop-hover');
  el.vaultSlot.classList.remove('drop-hover');
  interaction.drag = null;
  lastHoverClearKey = null;

  if (droppedOnVault && drag.source === 'tray') {
    const res = engine.swapWithVault(drag.slotIndex);
    if (res.ok) {
      sound.playVault();
      saveActiveRun(engine);
      updateAllUI();
      showToast(res.action === 'store' ? '조각을 Vault에 보관했습니다' : 'Vault 조각과 교체했습니다');
      return;
    }
  }

  if (ghost && ghost.valid) {
    executePlacement(drag.source, drag.slotIndex, ghost.row, ghost.col);
  } else if (!drag.moved) {
    if (drag.source === 'vault') {
      triggerVaultSwapAction();
    } else {
      interaction.selectedSlot = interaction.selectedSlot === drag.slotIndex ? null : drag.slotIndex;
      interaction.ghost = null;
      updateTrayUI();
    }
  } else {
    renderer.spawnSnapBack(
      drag.piece,
      renderer.dragSpring.x,
      renderer.dragSpring.y,
      drag.slotCenterX,
      drag.slotCenterY
    );
    sound.playInvalid();
    interaction.ghost = null;
    updateAllUI();
  }
}

window.addEventListener('pointerup', handlePointerRelease);
window.addEventListener('pointercancel', handlePointerRelease);

// Click on empty Vault slot to store selected / first piece
el.vaultSlot.addEventListener('click', () => {
  if (!engine.vaultPiece) {
    triggerVaultSwapAction();
  }
});

// Board tap for Tool Mode or Tap-to-Place
boardCanvas.addEventListener('pointerdown', (e) => {
  if (engine.status !== 'playing') return;
  renderer.syncBoardRect();

  if (interaction.activeTool) {
    const { row, col } = renderer.clientToBoardCell(e.clientX, e.clientY);
    if (interaction.activeTool === 'hammer') {
      const res = engine.useHammer(row, col);
      if (res.ok) {
        sound.playClear(1, 2);
        renderer.spawnClearFX({
          clearedCells: res.clearedCells,
          linesCount: 0,
          totalPoints: res.points,
          scoreCenter: { r: row, c: col },
        });
        cancelToolMode();
        handlePostActionOutcomes(res);
      } else {
        sound.playInvalid();
      }
    } else if (interaction.activeTool === 'bomb') {
      const res = engine.useBomb(row, col);
      if (res.ok) {
        sound.playBomb();
        renderer.spawnClearFX({
          clearedCells: res.clearedCells,
          bombCenters: [res.center],
          linesCount: 1,
          totalPoints: res.points,
          scoreCenter: res.center,
        });
        cancelToolMode();
        handlePostActionOutcomes(res);
      } else {
        sound.playInvalid();
      }
    }
    return;
  }

  if (interaction.selectedSlot !== null) {
    const piece = engine.tray[interaction.selectedSlot];
    if (!piece || piece.used) return;
    const snap = renderer.findMagneticPlacement(
      e.clientX,
      e.clientY,
      'tray',
      interaction.selectedSlot,
      piece,
      engine
    );
    if (snap.valid) {
      executePlacement('tray', interaction.selectedSlot, snap.row, snap.col);
    } else {
      sound.playInvalid();
    }
  }
});

// Desktop Keyboard Shortcuts (1/2/3 slots, V vault, H/R/B tools, Esc cancel)
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const key = e.key.toLowerCase();

  if (key === 'escape') {
    if (interaction.activeTool) cancelToolMode();
    else if (interaction.selectedSlot !== null) {
      interaction.selectedSlot = null;
      interaction.ghost = null;
      updateTrayUI();
    } else {
      el.modalHome.classList.add('hidden');
      el.modalShop.classList.add('hidden');
      el.modalMissions.classList.add('hidden');
      el.modalDifficulty?.classList.add('hidden');
      el.multiplierInspector?.classList.add('hidden');
    }
    return;
  }

  if (arcadeHub.activeId !== 'blast' || engine.status !== 'playing') return;
  if (key === '1' || key === '2' || key === '3') {
    const idx = Number(key) - 1;
    if (engine.tray[idx] && !engine.tray[idx].used) {
      interaction.selectedSlot = interaction.selectedSlot === idx ? null : idx;
      sound.playClick();
      updateTrayUI();
    }
  } else if (key === 'v') {
    triggerVaultSwapAction();
  } else if (key === 'h' && engine.tools.hammer > 0) {
    enterToolMode('hammer');
  } else if (key === 'b' && engine.tools.bomb > 0) {
    enterToolMode('bomb');
  } else if (key === 'r' && engine.tools.reroll > 0) {
    el.btnToolReroll.click();
  }
});

// Button Wiring
document.getElementById('btnHome').addEventListener('click', () => {
  sound.playClick();
  openHomeModal();
});
document.getElementById('btnOpenShop').addEventListener('click', () => {
  sound.playClick();
  openShopModal();
});
document.getElementById('btnOpenMissions').addEventListener('click', () => {
  sound.playClick();
  openMissionsModal();
});
document.getElementById('btnLobbyShop').addEventListener('click', () => {
  sound.playClick();
  openShopModal();
});
document.getElementById('btnLobbyMissions').addEventListener('click', () => {
  sound.playClick();
  openMissionsModal();
});

el.btnToggleSound.addEventListener('click', () => {
  profile.settings.sound = !profile.settings.sound;
  profile.settings.haptics = profile.settings.sound;
  sound.setSettings(profile.settings);
  saveProfile(profile);
  syncSoundButton();
  if (profile.settings.sound) sound.playClick();
});

el.btnResumeRun.addEventListener('click', () => {
  sound.playClick();
  arcadeHub.switchTo('blast');
  resumeSavedRun();
});

document.querySelectorAll('.mode-card').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playClick();
    arcadeHub.switchTo('blast');
    startNewRun(btn.dataset.mode);
  });
});

el.btnCancelTool.addEventListener('click', () => {
  sound.playClick();
  cancelToolMode();
});

el.btnToolHammer.addEventListener('click', () => enterToolMode('hammer'));
el.btnToolBomb.addEventListener('click', () => enterToolMode('bomb'));

el.btnToolReroll.addEventListener('click', () => {
  const res = engine.useReroll();
  if (res.ok) {
    sound.playClick();
    interaction.selectedSlot = null;
    saveActiveRun(engine);
    updateAllUI();
    showToast('새로운 블록 트레이로 교체되었습니다');
  } else {
    sound.playInvalid();
  }
});

el.btnRerollDraft.addEventListener('click', () => {
  const res = engine.rerollDraft();
  if (res.ok) {
    sound.playClick();
    saveActiveRun(engine);
    renderDraftModalContent(false);
    updateHeaderAndHUD();
  } else {
    sound.playInvalid();
  }
});

el.btnSkipDraft.addEventListener('click', () => {
  sound.playCoin();
  engine.skipDraft();
  syncCoinsFromEngine();
  el.modalDraft.classList.add('hidden');
  updateAllUI();
  syncAudioMood();
  saveActiveRun(engine);
});

// Revive Modal Handlers
el.btnAcceptRevive.addEventListener('click', () => {
  if (profile.coins < REVIVE_COIN_COST) return;
  const res = engine.reviveRun();
  if (res.ok) {
    profile.coins -= REVIVE_COIN_COST;
    saveProfile(profile);
    sound.playFever();
    el.modalRevive.classList.add('hidden');
    if (res.clearedCells.length > 0) {
      renderer.spawnClearFX({
        clearedCells: res.clearedCells,
        linesCount: 2,
        totalPoints: 0,
        scoreCenter: { r: 3.5, c: 3.5 },
      });
    }
    saveActiveRun(engine);
    updateAllUI();
    syncAudioMood();
    showToast('긴급 오버클럭 복구 성공! 다시 반격하세요', 2600);
  }
});

el.btnDeclineRevive.addEventListener('click', () => {
  sound.playGameOver();
  el.modalRevive.classList.add('hidden');
  clearActiveRun();
  recordRunProgress(profile, engine, true);
  openGameOverModal(lastIsNewBest);
});

el.btnClaimStreak.addEventListener('click', () => {
  const res = claimDailyStreakReward(profile);
  if (res.ok) {
    sound.playCoin();
    showToast(`연속 출석 보상 +${res.reward} 코인 획득!`);
    openMissionsModal();
    updateHeaderAndHUD();
  }
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playClick();
    document.getElementById(btn.dataset.close).classList.add('hidden');
  });
});

document.querySelectorAll('[data-shop-tab]').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    sound.playClick();
    document.querySelectorAll('[data-shop-tab]').forEach((b) => b.classList.remove('active'));
    tabBtn.classList.add('active');
    const tab = tabBtn.dataset.shopTab;
    el.shopUpgradesList.classList.toggle('hidden', tab !== 'upgrades');
    el.shopThemesList.classList.toggle('hidden', tab !== 'themes');
  });
});

el.rankStrip?.addEventListener('click', () => {
  sound.playClick();
  openMissionsModal();
});

document.querySelectorAll('#diffBar .diff-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playClick();
    applySelectedDifficulty(btn.dataset.diff, true);
  });
});

el.btnOpenDifficulty?.addEventListener('click', () => {
  sound.playClick();
  openDifficultyModal();
});

el.btnApplyDifficultyRun?.addEventListener('click', () => {
  sound.playClick();
  el.modalDifficulty?.classList.add('hidden');
  const diffId = profile.selectedDifficulty || 'standard';
  if (arcadeHub?.activeId === 'blast') {
    startNewRun(engine?.mode === 'daily' ? 'adventure' : (engine?.mode || 'adventure'));
    const bonus = computeRunDifficultyBonus(diffId, profile.selectedMutators || []);
    showToast(`${bonus.preset.label} · HEAT ${bonus.heat} (×${bonus.totalScoreMult.toFixed(2)}) 런 시작!`, 2600);
  } else {
    arcadeHub?.switchTo('blast');
    startNewRun('adventure');
  }
});

el.comboPill?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!el.multiplierInspector || !engine) return;
  sound.playClick();
  const willShow = el.multiplierInspector.classList.contains('hidden');
  if (willShow) renderMultiplierInspector();
  el.multiplierInspector.classList.toggle('hidden', !willShow);
});

document.addEventListener('click', (e) => {
  if (
    el.multiplierInspector &&
    !el.multiplierInspector.classList.contains('hidden') &&
    !el.multiplierInspector.contains(e.target) &&
    !el.comboPill?.contains(e.target)
  ) {
    el.multiplierInspector.classList.add('hidden');
  }
});

el.btnClaimJackpot?.addEventListener('click', () => {
  const res = claimBountyJackpot(profile);
  if (res.ok) {
    sound.playStageClear();
    showToast('7종 바운티 GRAND JACKPOT! +200 코인 & +300 XP!', 3500);
    openMissionsModal();
    updateHeaderAndHUD();
    updateRankAndBountyDots();
  }
});

document.querySelectorAll('[data-mission-tab]').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    sound.playClick();
    selectMissionsTab(tabBtn.dataset.missionTab);
  });
});

async function shareTextOrCopy(title, text, okMsg, url) {
  const res = await shareOrCopy({ title, text, url });
  if (res.ok) {
    sound.playCoin();
    showToast(res.method === 'share' ? '공유 완료!' : okMsg, 2600);
  } else if (res.method !== 'cancelled') {
    showToast('복사 권한이 없어 클립보드에 접근할 수 없습니다', 2400);
  }
}

document.getElementById('btnShareText').addEventListener('click', () => {
  shareTextOrCopy('PRISM BLAST 기록', buildShareText(engine), '결과 카드가 복사되었습니다! 카톡·SNS에 붙여넣으세요');
});

document.getElementById('btnChallengeLink').addEventListener('click', () => {
  const link = buildChallengeUrl(engine);
  const beatRival = engine.rival && engine.score > engine.rival.score;
  const prefix = beatRival
    ? `PRISM BLAST 역전 성공! 내 기록(${engine.score.toLocaleString()}점)을 다시 깨보세요:`
    : `PRISM BLAST 같은 시드 도전장! 내 기록(${engine.score.toLocaleString()}점)을 이겨보세요:`;
  shareTextOrCopy('PRISM BLAST 같은 판 도전장', `${prefix}\n${link}`, '같은 판 도전장 링크 복사 완료!', link);
});

document.getElementById('btnExportPoster').addEventListener('click', () => {
  sound.playClick();
  const dataUrl = exportRunPosterDataUrl(engine);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `prism-blast-${engine.score}.png`;
  a.click();
  showToast('9:16 런 포스터 이미지가 저장되었습니다');
});

document.getElementById('btnPlayAgain').addEventListener('click', () => {
  sound.playClick();
  startNewRun(engine.mode, engine.rival ? { seed: engine.initialSeed, rival: engine.rival } : {});
});

document.getElementById('btnBackToLobby').addEventListener('click', () => {
  sound.playClick();
  el.modalGameOver.classList.add('hidden');
  openHomeModal();
});

// ResizeObserver + visualViewport immunity for Side Ad Rail layout accuracy!
function handleResize() {
  if (typeof arcadeHub !== 'undefined' && arcadeHub && arcadeHub.activeId !== 'blast') return;
  renderer.resize();
  if (engine) updateTrayUI();
}
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => handleResize());
  ro.observe(boardFrame);
  ro.observe(appShell);
}
window.addEventListener('resize', handleResize);
window.visualViewport?.addEventListener('resize', handleResize);
handleResize();

// Initialize 7-Game Unified Arcade Hub + Showcase HOME Lobby
arcadeHub = new ArcadeHub({
  sound,
  blastView: document.getElementById('prismBlastView'),
  arcadeHost: document.getElementById('arcadeGameHost'),
  switcherBar: document.getElementById('arcadeSwitcher'),
  getProfile: () => profile,
  getRelayState: () => getRelayState(),
  canInstallPwa: () => Boolean(deferredInstallPrompt),
  onInstallPwa: async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') {
      deferredInstallPrompt = null;
      arcadeHub?.refreshHome?.();
    }
  },
  onCoinsEarned: (amount, toastMsg) => {
    profile.coins += amount;
    saveProfile(profile);
    el.coinValue.textContent = profile.coins.toLocaleString();
    addArcadeXp(profile, amount * 2);
    updateRankAndBountyDots();
    refreshSpotlightRail();
    if (toastMsg) showToast(toastMsg, 2600);
  },
  onSpendCoins: (cost) => {
    if (profile.coins < cost) return false;
    profile.coins -= cost;
    saveProfile(profile);
    el.coinValue.textContent = profile.coins.toLocaleString();
    return true;
  },
  onHighScore: (gameKey, val, modeId = null) => {
    const isNew = recordArcadeScore(profile, gameKey, val, modeId);
    checkPassiveTrophies();
    return isNew;
  },
  getModeBest: (gameKey, modeId = null) => getArcadeModeBest(profile, gameKey, modeId),
  onProgress: (gameId, evt, val) => {
    handleArcadeProgress(gameId, evt, val);
  },
  onSpeciesDiscovered: (gameKey, tier) => {
    const res = recordSpeciesDiscovery(profile, gameKey, tier);
    checkPassiveTrophies();
    return res;
  },
  onTrophyEvent: (trophyId) => triggerTrophy(trophyId),
  onRelayTrigger: (sourceGame, label) => igniteRelay(sourceGame, label),
  getGlobalBonus: () => getGlobalArcadeBonus(profile),
  getDifficulty: () => profile.selectedDifficulty || 'standard',
  onDifficultyClear: (gameId, diffId) => handleDifficultyClear(gameId, diffId),
  onOpenMissions: (tab) => openMissionsModal(tab || 'bounties'),
  onOpenShop: () => openShopModal(),
  onShowToast: (msg, dur) => showToast(msg, dur),
  onSwitch: (gameId, meta) => {
    if (el.diffBar) {
      el.diffBar.classList.remove('hidden');
    }
    if (gameId === 'blast') {
      el.scoreValue.classList.remove('arcade-title-mode');
      displayedScore = engine.score;
      el.scoreValue.textContent = engine.score.toLocaleString();
      updateAllUI();
      syncAudioMood();
      handleResize();
      requestAnimationFrame(() => {
        handleResize();
        updateTrayUI();
      });
    } else if (meta) {
      clearPendingModalTimer();
      clearCascadeRibbon();
      cancelToolMode();
      interaction.drag = null;
      interaction.selectedSlot = null;
      interaction.ghost = null;
      renderer.clearOverlay();
      sound.updateAmbience({ combo: 0, feverTurns: 0, isBoss: false });

      el.modeTitle.textContent = meta.genre;
      el.bossTag.classList.add('hidden');
      el.pactTag.classList.add('hidden');
      el.scoreValue.classList.add('arcade-title-mode');
      el.scoreValue.textContent = meta.name;
    }
    refreshSpotlightRail();
  },
});

// Zero-Friction Boot: Deep-Link (?game=suika&mode=bomb&rescue=...) OR Showcase HOME Lobby!
updateRankAndBountyDots();
syncDifficultyBarUI();
const urlChallenge = parseChallengeFromUrl();
const arcadeDeepLink = parseArcadeDeepLink();
if (urlChallenge && !arcadeDeepLink) {
  startNewRun(urlChallenge.mode, { seed: urlChallenge.seed, rival: urlChallenge.rival });
} else if (loadActiveRun()) {
  resumeSavedRun();
} else {
  startNewRun('adventure');
}

const standaloneGame = document.documentElement.dataset.standalone || null;
const resolvedDeepGame = arcadeDeepLink?.game === 'melon' ? 'suika' : arcadeDeepLink?.game;
if (resolvedDeepGame && ['home', 'blast', 'suika', 'neko', 'flow', 'survivor', 'merge', 'forge'].includes(resolvedDeepGame)) {
  arcadeHub.switchTo(resolvedDeepGame, {
    modeId: arcadeDeepLink.mode,
    seed: arcadeDeepLink.seed,
    rivalScore: arcadeDeepLink.rivalScore,
    rescue: arcadeDeepLink.rescue,
  });
} else if (standaloneGame && ['blast', 'suika', 'neko'].includes(standaloneGame)) {
  arcadeHub.switchTo(standaloneGame);
} else if (!urlChallenge) {
  arcadeHub.switchTo('home');
}
refreshSpotlightRail();
syncSoundButton();

function toggleGlobalSound() {
  profile.settings.sound = !profile.settings.sound;
  saveProfile(profile);
  sound.setSettings(profile.settings);
  syncSoundButton();
  if (profile.settings.sound) sound.playClick();
  showToast(profile.settings.sound ? '사운드 ON' : '사운드 OFF', 1400);
}

document.getElementById('btnQuickMute')?.addEventListener('click', toggleGlobalSound);

document.getElementById('btnPrivacyOptions')?.addEventListener('click', async () => {
  sound.playClick();
  const res = await openPrivacyConsentOptions();
  if (res.mode === 'web-toggle') {
    showToast(
      res.npa
        ? '비맞춤형 광고(NPA)로 전환되었습니다 (개인화 광고 거부)'
        : '기본 광고 설정으로 복원되었습니다',
      2800
    );
  } else if (res.ok) {
    showToast('개인정보 및 광고 동의 설정을 열었습니다', 2200);
  }
});

document.getElementById('btnExportSave')?.addEventListener('click', async () => {
  const code = exportProfileCode(profile);
  const res = await shareOrCopy({ title: 'PRISM ARCADE 세이브 백업 코드', text: code });
  if (res.ok) {
    sound.playCoin();
    showToast('세이브 백업 코드(PA7) 복사 완료! 다른 기기에서 복원하세요', 3000);
  } else if (res.method !== 'cancelled') {
    showToast('백업 코드를 복사할 수 없습니다', 2200);
  }
});

document.getElementById('btnImportSave')?.addEventListener('click', () => {
  const input = window.prompt('백업한 PRISM ARCADE 세이브 코드(PA7:...)를 붙여넣으세요:');
  if (!input) return;
  const res = importProfileCode(input);
  if (!res.ok) {
    sound.playInvalid();
    showToast('올바르지 않은 세이브 코드입니다 (PA7:... 형식 확인)', 2600);
    return;
  }
  profile = res.profile;
  saveProfile(profile);
  applyTheme(profile.activeTheme);
  updateHeaderAndHUD();
  updateRankAndBountyDots();
  refreshSpotlightRail();
  arcadeHub?.refreshHome?.();
  sound.playStageClear();
  showToast(`세이브 복원 완료! (LV.${profile.arcadeRank.level} · ${profile.coins.toLocaleString()} 코인)`, 3200);
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    toggleGlobalSound();
  }
});

// Native Android/iOS Capacitor Shell Integration (hardware Back button + dark StatusBar)
initNativeShell({
  onHardwareBack: () => {
    const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
    if (openModal) {
      openModal.classList.add('hidden');
      return true;
    }
    if (arcadeHub && arcadeHub.activeId !== 'home') {
      arcadeHub.switchTo('home');
      return true;
    }
    return false;
  },
});

let lastTime = performance.now();
function loop(now) {
  if (document.hidden) {
    lastTime = now;
    requestAnimationFrame(loop);
    return;
  }
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (arcadeHub.activeId === 'blast') {
    if (displayedScore < engine.score) {
      const step = Math.max(1, Math.ceil((engine.score - displayedScore) * Math.min(1, dt * 15)));
      displayedScore = Math.min(engine.score, displayedScore + step);
      el.scoreValue.textContent = displayedScore.toLocaleString();
    } else if (displayedScore > engine.score) {
      displayedScore = engine.score;
      el.scoreValue.textContent = displayedScore.toLocaleString();
    }
    renderer.updateAndRender(dt, engine, interaction);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
