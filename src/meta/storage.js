/**
 * Meta-progression persistence (localStorage) v3.0:
 * - Coins, High Scores, 7-Day Escalating Streak Rewards
 * - Permanent Upgrades & 4 Visual Themes
 * - Relic & Synergy Discovery Codex (%)
 * - Claimable Missions + Auto-Save Mid-Run State
 */

import { getTodayDateKey } from '../engine/rng.js';
import { RELIC_CATALOG, SYNERGY_CATALOG } from '../engine/relics.js';
import { getDifficultyPreset } from '../engine/difficulty.js';

const PROFILE_KEY = 'prism_blast_profile_v1';
const RUN_SAVE_KEY = 'prism_blast_active_run_v1';

export const STREAK_REWARDS = [25, 35, 50, 70, 95, 130, 200];

export const DAILY_BOUNTY_CATALOG = [
  { id: 'suika',    game: 'MELON DROP',    desc: '멜론 드롭에서 5단계 감 이상 3회 합성',      target: 3,  coins: 40, xp: 90 },
  { id: 'neko',     game: 'NEKO MERGE',    desc: '고양이 머지 5단계 러시안블루 이상 3회 합성', target: 3,  coins: 40, xp: 90 },
  { id: 'blast',    game: 'PRISM BLAST',   desc: '블라스트에서 6줄 클리어',                  target: 6,  coins: 35, xp: 80 },
  { id: 'flow',     game: 'FLOW FACTORY',  desc: '플로우 1스테이지 클리어',                  target: 1,  coins: 35, xp: 80 },
  { id: 'survivor', game: 'NOVA SURVIVOR', desc: '서바이버에서 적 25마리 처치',              target: 25, coins: 35, xp: 80 },
  { id: 'merge',    game: 'ORB MERGE',     desc: '오브 머지에서 5단계 크리스털 2회 합성',     target: 2,  coins: 35, xp: 80 },
  { id: 'forge',    game: 'PRISM FORGE',   desc: '포지에서 보스 4마리 격파',                 target: 4,  coins: 35, xp: 80 },
];

export const TROPHY_CATALOG = [
  { id: 'suika_apple',    game: 'suika',    tier: 'bronze',    name: '과수원 입문자',       desc: '멜론 드롭에서 사과(6단계) 진화',           coins: 25,  xp: 50 },
  { id: 'suika_melon',    game: 'suika',    tier: 'silver',    name: '황금 멜론 연금술사',   desc: '멜론 드롭에서 멜론(10단계) 진화',          coins: 70,  xp: 120 },
  { id: 'suika_king',     game: 'suika',    tier: 'prismatic', name: '전설의 왕수박',       desc: '멜론 드롭에서 최종 수박(11단계) 완성!',     coins: 220, xp: 350 },
  { id: 'neko_tabby',     game: 'neko',     tier: 'bronze',    name: '캣카페 단골집사',     desc: '고양이 머지에서 치즈태비(6단계) 진화',     coins: 25,  xp: 50 },
  { id: 'neko_lion',      game: 'neko',     tier: 'silver',    name: '갈기 사자냥 집사',    desc: '고양이 머지에서 사자냥(10단계) 진화',      coins: 70,  xp: 120 },
  { id: 'neko_cosmic',    game: 'neko',     tier: 'prismatic', name: '우주대왕냥 알현',     desc: '고양이 머지에서 우주대왕냥(11단계) 완성!', coins: 240, xp: 380 },
  { id: 'merge_chain4',   game: 'any',      tier: 'gold',      name: '연쇄 폭격 마에스트로', desc: '물리 머지에서 4연쇄(CHAIN x4) 달성',       coins: 80,  xp: 140 },
  { id: 'merge_fever',    game: 'any',      tier: 'silver',    name: '피버 타임 지배자',    desc: '수박·고양이 머지에서 피버 모드 발동',      coins: 45,  xp: 80 },
  { id: 'merge_score2500',game: 'any',      tier: 'gold',      name: '물리 머지 장인',      desc: '수박 또는 고양이 머지 단일 런 2,500점',    coins: 95,  xp: 160 },
  { id: 'bomb_surgeon',   game: 'suika',    tier: 'silver',    name: '폭탄 해체 전문가',    desc: '폭탄 러시 모드에서 폭탄 과일 기폭',        coins: 40,  xp: 75 },
  { id: 'lowg_juggler',   game: 'any',      tier: 'silver',    name: '무중력 곡예사',       desc: '저중력·우주 모드에서 1,000점 돌파',       coins: 60,  xp: 100 },
  { id: 'rescue_hero',    game: 'any',      tier: 'prismatic', name: '기적의 구출 영웅',    desc: '구출 도전장에서 위기 상자 역전 성공!',     coins: 150, xp: 240 },
  { id: 'relay_chain',    game: 'hub',      tier: 'gold',      name: '릴레이 오버드라이브',  desc: '다른 게임으로 점프해 릴레이 버프 발동',    coins: 75,  xp: 130 },
  { id: 'collector_half', game: 'hub',      tier: 'silver',    name: '도감 수집가',         desc: '과일·고양이 도감 합산 12종 이상 등록',     coins: 80,  xp: 140 },
  { id: 'collector_all',  game: 'hub',      tier: 'prismatic', name: '그랜드 큐레이터',     desc: '과일 11종 + 고양이 11종 전체 완성!',      coins: 300, xp: 500 },
  { id: 'rank_5',         game: 'hub',      tier: 'silver',    name: '아케이드 에이스',     desc: '통합 아케이드 랭크 Lv.5 달성',            coins: 90,  xp: 120 },
  { id: 'blast_boss',     game: 'blast',    tier: 'gold',      name: '프리즘 보스 슬레이어', desc: 'PRISM BLAST 스테이지 3 보스 격파',       coins: 100, xp: 180 },
  { id: 'all_rounder',    game: 'hub',      tier: 'gold',      name: '7종 올라운더',        desc: '3개 이상 서로 다른 게임에서 기록 경신',    coins: 110, xp: 180 },
];

export function getXpNeeded(level) {
  return Math.round(100 + (level - 1) * 45 + Math.pow(level - 1, 1.35) * 12);
}

export function getGlobalArcadeBonus(profile) {
  const lv = Math.max(1, profile?.arcadeRank?.level || 1);
  return {
    level: lv,
    scoreMult: 1 + (lv - 1) * 0.02,
    coinMult: 1 + Math.floor((lv - 1) / 2) * 0.03,
    scorePct: (lv - 1) * 2,
    coinPct: Math.floor((lv - 1) / 2) * 3,
  };
}

export const UPGRADE_CATALOG = [
  {
    id: 'scoreBoostLevel',
    name: '프리즘 증폭기',
    icon: 'burst',
    desc: '모든 획득 점수 +8% 영구 증가',
    maxLevel: 5,
    baseCost: 60,
    costStep: 55,
  },
  {
    id: 'goldRateLevel',
    name: '황금 광맥',
    icon: 'coin',
    desc: '황금 보너스 타일 등장 확률 +3%',
    maxLevel: 5,
    baseCost: 70,
    costStep: 65,
  },
  {
    id: 'toolsLevel',
    name: '전술 배낭',
    icon: 'vault',
    desc: '시작 시 해머·리롤·폭탄 아이템 영구 추가',
    maxLevel: 4,
    baseCost: 90,
    costStep: 90,
  },
  {
    id: 'feverLevel',
    name: '피버 가속 코어',
    icon: 'bolt',
    desc: '피버 게이지 충전 속도 +12%',
    maxLevel: 4,
    baseCost: 75,
    costStep: 70,
  },
];

export const THEME_CATALOG = [
  {
    id: 'neon',
    name: '옵티컬 프리즘',
    cost: 0,
    preview: ['#0c101b', '#56e8ff', '#ff4db2', '#f5b818'],
  },
  {
    id: 'sakura',
    name: '코지 사쿠라',
    cost: 120,
    preview: ['#19111f', '#ff9bc4', '#87ceff', '#ffd16b'],
  },
  {
    id: 'sunset',
    name: '도쿄 선셋',
    cost: 180,
    preview: ['#160d1c', '#ffa25c', '#ff5e99', '#b378f7'],
  },
  {
    id: 'obsidian',
    name: '옵시디언 골드',
    cost: 280,
    preview: ['#0a0b0f', '#f5c542', '#56bdf2', '#e2e8f0'],
  },
];

export const MISSION_CATALOG = [
  {
    id: 'lines_25',
    title: '첫 블라스트 마스터',
    desc: '누적 25줄 클리어',
    metric: 'totalLines',
    target: 25,
    reward: 50,
  },
  {
    id: 'combo_4',
    title: '리듬 타는 손맛',
    desc: '한 게임에서 4콤보 달성',
    metric: 'bestCombo',
    target: 4,
    reward: 65,
  },
  {
    id: 'stage_3',
    title: '첫 보스 격파',
    desc: '어드벤처 스테이지 3 클리어 (스테이지 4 도달)',
    metric: 'bestStage',
    target: 4,
    reward: 110,
  },
  {
    id: 'score_5000',
    title: '하이 스코어러',
    desc: '단일 런 5,000점 달성',
    metric: 'bestAnyScore',
    target: 5000,
    reward: 120,
  },
  {
    id: 'lines_150',
    title: '프리즘 파괴자',
    desc: '누적 150줄 클리어',
    metric: 'totalLines',
    target: 150,
    reward: 160,
  },
  {
    id: 'stage_6',
    title: '로그라이크 챔피언',
    desc: '어드벤처 스테이지 6 클리어 (스테이지 7 도달)',
    metric: 'bestStage',
    target: 7,
    reward: 250,
  },
  {
    id: 'stage_9',
    title: '프리즘 마스터',
    desc: '어드벤처 스테이지 9 보스 격파 (스테이지 10 도달)',
    metric: 'bestStage',
    target: 10,
    reward: 400,
  },
  {
    id: 'crown_hardcore',
    title: '하드코어 정복자',
    desc: '아무 게임이나 HARDCORE 난이도 크라운 획득',
    metric: 'hardcoreCrowns',
    target: 1,
    reward: 220,
  },
  {
    id: 'crown_eclipse',
    title: '이클립스 전설',
    desc: '아무 게임이나 ECLIPSE 극한 크라운 획득',
    metric: 'eclipseCrowns',
    target: 1,
    reward: 450,
  },
  {
    id: 'heat4_clear',
    title: '히트 4 마스터',
    desc: 'PRISM BLAST에서 4종 변형자 풀스택으로 보스 격파',
    metric: 'blastMaxHeat',
    target: 4,
    reward: 500,
  },
];

export function createDefaultProfile() {
  return {
    coins: 60,
    highScores: {
      adventure: 0,
      classic: 0,
      daily: {},
    },
    arcadeHighScores: {
      suika: 0,
      neko: 0,
      flow: 0,
      survivor: 0,
      merge: 0,
      forge: 1,
    },
    arcadeModeScores: {},
    dailySeedScores: {},
    arcadeRank: {
      level: 1,
      xp: 0,
    },
    dailyBounties: {
      date: getTodayDateKey(),
      progress: { suika: 0, neko: 0, blast: 0, flow: 0, survivor: 0, merge: 0, forge: 0 },
      claimed: [],
      jackpotClaimed: false,
    },
    stats: {
      gamesPlayed: 0,
      totalLines: 0,
      bestCombo: 0,
      bestStage: 1,
      bestAnyScore: 0,
      hardcoreCrowns: 0,
      eclipseCrowns: 0,
      blastMaxHeat: 0,
    },
    selectedDifficulty: 'standard',
    selectedMutators: [],
    mastery: {
      crowns: { blast: 0, flow: 0, survivor: 0, merge: 0, forge: 0, suika: 0, neko: 0 },
      blastMaxHeat: 0,
      relicCrowns: {},
    },
    upgrades: {
      scoreBoostLevel: 0,
      goldRateLevel: 0,
      toolsLevel: 0,
      feverLevel: 0,
    },
    codex: {
      discoveredRelics: [],
      discoveredSynergies: [],
      defeatedBosses: [],
      discoveredFruits: [0],
      discoveredCats: [0],
    },
    unlockedTrophies: [],
    unlockedThemes: ['neon'],
    activeTheme: 'neon',
    claimedMissions: [],
    settings: {
      sound: true,
      haptics: true,
    },
    lastPlayedDate: null,
    dailyStreak: 0,
    streakClaimedDate: null,
  };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw);
    const def = createDefaultProfile();
    return {
      ...def,
      ...parsed,
      highScores: { ...def.highScores, ...(parsed.highScores || {}) },
      arcadeHighScores: { ...def.arcadeHighScores, ...(parsed.arcadeHighScores || {}) },
      arcadeModeScores: { ...(parsed.arcadeModeScores || {}) },
      dailySeedScores: { ...(parsed.dailySeedScores || {}) },
      arcadeRank: { ...def.arcadeRank, ...(parsed.arcadeRank || {}) },
      dailyBounties:
        parsed.dailyBounties?.date === getTodayDateKey()
          ? {
              ...def.dailyBounties,
              ...parsed.dailyBounties,
              progress: { ...def.dailyBounties.progress, ...(parsed.dailyBounties.progress || {}) },
            }
          : def.dailyBounties,
      stats: { ...def.stats, ...(parsed.stats || {}) },
      selectedDifficulty: parsed.selectedDifficulty || 'standard',
      selectedMutators: Array.isArray(parsed.selectedMutators) ? parsed.selectedMutators : [],
      mastery: {
        crowns: { ...def.mastery.crowns, ...(parsed.mastery?.crowns || {}) },
        blastMaxHeat: parsed.mastery?.blastMaxHeat || 0,
        relicCrowns: { ...(parsed.mastery?.relicCrowns || {}) },
      },
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      codex: {
        discoveredRelics: parsed.codex?.discoveredRelics || [],
        discoveredSynergies: parsed.codex?.discoveredSynergies || [],
        defeatedBosses: parsed.codex?.defeatedBosses || [],
        discoveredFruits: parsed.codex?.discoveredFruits || [0],
        discoveredCats: parsed.codex?.discoveredCats || [0],
      },
      unlockedTrophies: Array.isArray(parsed.unlockedTrophies) ? parsed.unlockedTrophies : [],
      settings: { ...def.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota error
  }
}

export function updateDailyStreak(profile) {
  const today = getTodayDateKey();
  if (profile.lastPlayedDate === today) return profile;

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getTodayDateKey(yesterdayDate);

  if (profile.lastPlayedDate === yesterday) {
    profile.dailyStreak = (profile.dailyStreak || 0) + 1;
  } else {
    profile.dailyStreak = 1;
  }
  profile.lastPlayedDate = today;
  saveProfile(profile);
  return profile;
}

export function canClaimDailyStreakReward(profile) {
  const today = getTodayDateKey();
  return profile.streakClaimedDate !== today;
}

export function getTodayStreakRewardAmount(profile) {
  const dayIdx = Math.min(STREAK_REWARDS.length - 1, Math.max(0, (profile.dailyStreak || 1) - 1));
  return STREAK_REWARDS[dayIdx];
}

export function claimDailyStreakReward(profile) {
  const today = getTodayDateKey();
  if (profile.streakClaimedDate === today) return { ok: false };
  const reward = getTodayStreakRewardAmount(profile);
  profile.streakClaimedDate = today;
  profile.coins += reward;
  saveProfile(profile);
  return { ok: true, reward };
}

export function getCodexProgress(profile) {
  const total = RELIC_CATALOG.length + SYNERGY_CATALOG.length + 22;
  const found =
    (profile.codex?.discoveredRelics?.length || 0) +
    (profile.codex?.discoveredSynergies?.length || 0) +
    (profile.codex?.discoveredFruits?.length || 0) +
    (profile.codex?.discoveredCats?.length || 0);
  return {
    found,
    total,
    fruits: profile.codex?.discoveredFruits?.length || 0,
    cats: profile.codex?.discoveredCats?.length || 0,
    percent: Math.round((found / Math.max(1, total)) * 100),
  };
}

export function recordSpeciesDiscovery(profile, gameKey, tier) {
  if (!profile.codex) {
    profile.codex = { discoveredRelics: [], discoveredSynergies: [], defeatedBosses: [], discoveredFruits: [0], discoveredCats: [0] };
  }
  const key = gameKey === 'suika' ? 'discoveredFruits' : gameKey === 'neko' ? 'discoveredCats' : null;
  if (!key) return { isNew: false, totalCount: 0 };
  if (!Array.isArray(profile.codex[key])) profile.codex[key] = [0];
  if (!profile.codex[key].includes(tier)) {
    profile.codex[key].push(tier);
    profile.codex[key].sort((a, b) => a - b);
    saveProfile(profile);
    return { isNew: true, totalCount: profile.codex[key].length };
  }
  return { isNew: false, totalCount: profile.codex[key].length };
}

export function unlockTrophy(profile, trophyId) {
  if (!Array.isArray(profile.unlockedTrophies)) profile.unlockedTrophies = [];
  if (profile.unlockedTrophies.includes(trophyId)) return null;
  const def = TROPHY_CATALOG.find((t) => t.id === trophyId);
  if (!def) return null;
  profile.unlockedTrophies.push(trophyId);
  profile.coins += def.coins;
  addArcadeXp(profile, def.xp);
  saveProfile(profile);
  return def;
}

export function recordCodexFromEngine(profile, engine) {
  let changed = false;
  if (!profile.codex) {
    profile.codex = { discoveredRelics: [], discoveredSynergies: [], defeatedBosses: [] };
  }
  for (const rId of engine.relics || []) {
    if (!profile.codex.discoveredRelics.includes(rId)) {
      profile.codex.discoveredRelics.push(rId);
      changed = true;
    }
  }
  for (const syn of engine.getActiveSynergies ? engine.getActiveSynergies() : []) {
    if (!profile.codex.discoveredSynergies.includes(syn.id)) {
      profile.codex.discoveredSynergies.push(syn.id);
      changed = true;
    }
  }
  if (changed) saveProfile(profile);
}

export function getUpgradeCost(upgradeDef, currentLevel) {
  return upgradeDef.baseCost + currentLevel * upgradeDef.costStep;
}

export function buyUpgrade(profile, upgradeId) {
  const def = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, reason: 'invalid' };
  const lvl = profile.upgrades[upgradeId] || 0;
  if (lvl >= def.maxLevel) return { ok: false, reason: 'maxed' };
  const cost = getUpgradeCost(def, lvl);
  if (profile.coins < cost) return { ok: false, reason: 'coins' };

  profile.coins -= cost;
  profile.upgrades[upgradeId] = lvl + 1;
  saveProfile(profile);
  return { ok: true, newLevel: lvl + 1, cost };
}

export function selectOrBuyTheme(profile, themeId) {
  const theme = THEME_CATALOG.find((t) => t.id === themeId);
  if (!theme) return { ok: false };

  if (profile.unlockedThemes.includes(themeId)) {
    profile.activeTheme = themeId;
    saveProfile(profile);
    return { ok: true, purchased: false };
  }
  if (profile.coins < theme.cost) return { ok: false, reason: 'coins' };

  profile.coins -= theme.cost;
  profile.unlockedThemes.push(themeId);
  profile.activeTheme = themeId;
  saveProfile(profile);
  return { ok: true, purchased: true };
}

export function claimMission(profile, missionId) {
  const m = MISSION_CATALOG.find((x) => x.id === missionId);
  if (!m) return { ok: false };
  if (profile.claimedMissions.includes(missionId)) return { ok: false };
  const progress = profile.stats[m.metric] || 0;
  if (progress < m.target) return { ok: false };

  profile.claimedMissions.push(missionId);
  profile.coins += m.reward;
  saveProfile(profile);
  return { ok: true, reward: m.reward };
}

export function ensureTodayBounties(profile) {
  const today = getTodayDateKey();
  if (!profile.dailyBounties || profile.dailyBounties.date !== today) {
    profile.dailyBounties = {
      date: today,
      progress: { suika: 0, neko: 0, blast: 0, flow: 0, survivor: 0, merge: 0, forge: 0 },
      claimed: [],
      jackpotClaimed: false,
    };
    saveProfile(profile);
  } else {
    for (const d of DAILY_BOUNTY_CATALOG) {
      if (profile.dailyBounties.progress[d.id] === undefined) {
        profile.dailyBounties.progress[d.id] = 0;
      }
    }
  }
  return profile.dailyBounties;
}

export function addArcadeXp(profile, amount) {
  if (!amount || amount <= 0) return { leveledUp: false };
  if (!profile.arcadeRank) profile.arcadeRank = { level: 1, xp: 0 };
  profile.arcadeRank.xp += Math.round(amount);

  let leveledUp = false;
  let bonusCoins = 0;
  while (profile.arcadeRank.level < 99) {
    const need = getXpNeeded(profile.arcadeRank.level);
    if (profile.arcadeRank.xp < need) break;
    profile.arcadeRank.xp -= need;
    profile.arcadeRank.level += 1;
    leveledUp = true;
    bonusCoins += 15 * (1 + Math.floor(profile.arcadeRank.level / 5));
  }
  if (bonusCoins > 0) profile.coins += bonusCoins;
  saveProfile(profile);
  return { leveledUp, newLevel: profile.arcadeRank.level, bonusCoins };
}

export function recordBountyProgress(profile, gameId, delta = 1) {
  const b = ensureTodayBounties(profile);
  if (b.progress[gameId] === undefined) return;
  b.progress[gameId] += delta;
  saveProfile(profile);
}

export function claimDailyBounty(profile, bountyId) {
  const b = ensureTodayBounties(profile);
  const def = DAILY_BOUNTY_CATALOG.find((x) => x.id === bountyId);
  if (!def || b.claimed.includes(bountyId)) return { ok: false };
  if ((b.progress[bountyId] || 0) < def.target) return { ok: false };

  b.claimed.push(bountyId);
  profile.coins += def.coins;
  const rankRes = addArcadeXp(profile, def.xp);
  saveProfile(profile);
  return { ok: true, coins: def.coins, xp: def.xp, rankRes };
}

export function claimBountyJackpot(profile) {
  const b = ensureTodayBounties(profile);
  if (b.jackpotClaimed || b.claimed.length < DAILY_BOUNTY_CATALOG.length) return { ok: false };
  b.jackpotClaimed = true;
  profile.coins += 200;
  const rankRes = addArcadeXp(profile, 300);
  saveProfile(profile);
  return { ok: true, coins: 200, xp: 300, rankRes };
}

export function countClaimableMissions(profile) {
  let count = canClaimDailyStreakReward(profile) ? 1 : 0;
  const b = ensureTodayBounties(profile);
  for (const d of DAILY_BOUNTY_CATALOG) {
    if (!b.claimed.includes(d.id) && (b.progress[d.id] || 0) >= d.target) count++;
  }
  if (!b.jackpotClaimed && b.claimed.length >= DAILY_BOUNTY_CATALOG.length) count++;
  for (const m of MISSION_CATALOG) {
    if (!profile.claimedMissions.includes(m.id) && (profile.stats[m.metric] || 0) >= m.target) {
      count++;
    }
  }
  return count;
}

export function recordRunProgress(profile, engine, isFinal = false) {
  let isNewBest = false;
  if (engine.mode === 'daily') {
    const prev = profile.highScores.daily[engine.dateKey] || 0;
    if (engine.score > prev) {
      profile.highScores.daily[engine.dateKey] = engine.score;
      isNewBest = true;
    }
  } else {
    const prev = profile.highScores[engine.mode] || 0;
    if (engine.score > prev) {
      profile.highScores[engine.mode] = engine.score;
      isNewBest = true;
    }
  }

  if (engine.maxCombo > profile.stats.bestCombo) {
    profile.stats.bestCombo = engine.maxCombo;
  }
  if (engine.mode === 'adventure' && engine.stage > profile.stats.bestStage) {
    profile.stats.bestStage = engine.stage;
  }
  if (engine.score > profile.stats.bestAnyScore) {
    profile.stats.bestAnyScore = engine.score;
  }

  recordCodexFromEngine(profile, engine);

  if (isFinal) {
    profile.stats.gamesPlayed += 1;
    profile.stats.totalLines += engine.totalLinesCleared;
  }

  saveProfile(profile);
  return { isNewBest };
}

export function recordDifficultyClear(profile, gameId, difficultyId, heat = 0) {
  if (!profile.mastery) {
    profile.mastery = {
      crowns: { blast: 0, flow: 0, survivor: 0, merge: 0, forge: 0, suika: 0, neko: 0 },
      blastMaxHeat: 0,
      relicCrowns: {},
    };
  }
  const rank = getDifficultyPreset(difficultyId).rank;
  const prev = profile.mastery.crowns[gameId] || 0;
  let upgraded = false;
  if (rank > prev) {
    profile.mastery.crowns[gameId] = rank;
    upgraded = true;
  }
  if (gameId === 'blast' && heat > (profile.mastery.blastMaxHeat || 0)) {
    profile.mastery.blastMaxHeat = heat;
    profile.stats.blastMaxHeat = heat;
    upgraded = true;
  }
  const crownVals = Object.values(profile.mastery.crowns);
  profile.stats.hardcoreCrowns = crownVals.filter((r) => r >= 3).length;
  profile.stats.eclipseCrowns = crownVals.filter((r) => r >= 4).length;
  saveProfile(profile);
  return { upgraded, rank };
}

export function recordRelicMastery(profile, engine) {
  if (!profile.mastery) return;
  const rank = getDifficultyPreset(engine.difficulty).rank;
  let changed = false;
  for (const rId of engine.relics || []) {
    if (rank > (profile.mastery.relicCrowns[rId] || 0)) {
      profile.mastery.relicCrowns[rId] = rank;
      changed = true;
    }
  }
  if (changed) saveProfile(profile);
}

export function recordArcadeScore(profile, gameKey, value, modeId = null, dateKey = getTodayDateKey()) {
  if (!profile.arcadeHighScores) {
    profile.arcadeHighScores = { suika: 0, neko: 0, flow: 0, survivor: 0, merge: 0, forge: 1 };
  }
  if (!profile.arcadeModeScores) profile.arcadeModeScores = {};
  if (!profile.dailySeedScores) profile.dailySeedScores = {};
  let isNewBest = false;
  if (modeId) {
    const mk = `${gameKey}:${modeId}`;
    const prevM = profile.arcadeModeScores[mk] || 0;
    if (value > prevM) {
      profile.arcadeModeScores[mk] = value;
      isNewBest = true;
    }
    if (modeId === 'daily') {
      const dk = `${dateKey}:${gameKey}`;
      if (value > (profile.dailySeedScores[dk] || 0)) {
        profile.dailySeedScores[dk] = value;
        isNewBest = true;
      }
    }
  }
  const prev = profile.arcadeHighScores[gameKey] || 0;
  if (value > prev) {
    profile.arcadeHighScores[gameKey] = value;
    isNewBest = true;
  }
  if (isNewBest) saveProfile(profile);
  return isNewBest;
}

export function getTodayDailySeedBest(profile, gameKey, dateKey = getTodayDateKey()) {
  if (!profile?.dailySeedScores) return 0;
  return profile.dailySeedScores[`${dateKey}:${gameKey}`] || 0;
}

export function getArcadeModeBest(profile, gameKey, modeId) {
  if (!profile) return 0;
  if (modeId) {
    return profile.arcadeModeScores?.[`${gameKey}:${modeId}`] || 0;
  }
  return profile.arcadeHighScores?.[gameKey] || 0;
}

export function getModeMasteryCount(profile, gameKey, modeIds, threshold = 1000) {
  if (!profile || !Array.isArray(modeIds)) return 0;
  return modeIds.filter((id) => getArcadeModeBest(profile, gameKey, id) >= threshold).length;
}

export function saveActiveRun(engine) {
  try {
    if (!engine || engine.status === 'gameover') {
      localStorage.removeItem(RUN_SAVE_KEY);
      return;
    }
    localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(engine.serialize()));
  } catch {
    // ignore
  }
}

export function loadActiveRun() {
  try {
    const raw = localStorage.getItem(RUN_SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearActiveRun() {
  try {
    localStorage.removeItem(RUN_SAVE_KEY);
  } catch {
    // ignore
  }
}

// ---------- Serverless Cross-Device Save Backup / Restore Transfer Code (PA7:) ----------

function encodeUtf8B64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeUtf8B64(b64) {
  const norm = String(b64).replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '==='.slice((norm.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const clampInt = (v, min, max, fallback = 0) => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
};

export function exportProfileCode(profile) {
  try {
    const payload = {
      v: 7,
      c: clampInt(profile?.coins, 0, 9999999, 60),
      r: {
        l: clampInt(profile?.arcadeRank?.level, 1, 99, 1),
        x: clampInt(profile?.arcadeRank?.xp, 0, 999999, 0),
      },
      hs: profile?.highScores || {},
      ah: profile?.arcadeHighScores || {},
      am: profile?.arcadeModeScores || {},
      ds: profile?.dailySeedScores || {},
      up: profile?.upgrades || {},
      th: Array.isArray(profile?.unlockedThemes) ? profile.unlockedThemes.slice(0, 10) : ['neon'],
      at: String(profile?.activeTheme || 'neon'),
      cx: profile?.codex || {},
      tr: Array.isArray(profile?.unlockedTrophies) ? profile.unlockedTrophies.slice(0, 40) : [],
      st: profile?.stats || {},
      ms: profile?.mastery || {},
    };
    return `PA7:${encodeUtf8B64(JSON.stringify(payload))}`;
  } catch {
    return '';
  }
}

export function importProfileCode(code) {
  try {
    const raw = String(code || '').trim();
    if (!raw.startsWith('PA7:') || raw.length > 16384) {
      return { ok: false, reason: 'invalid_format' };
    }
    const parsed = JSON.parse(decodeUtf8B64(raw.slice(4)));
    if (!parsed || parsed.v !== 7) {
      return { ok: false, reason: 'invalid_version' };
    }

    const def = createDefaultProfile();
    const validThemes = new Set(THEME_CATALOG.map((t) => t.id));
    const validTrophies = new Set(TROPHY_CATALOG.map((t) => t.id));

    const cleanModeScores = {};
    if (parsed.am && typeof parsed.am === 'object') {
      for (const [k, v] of Object.entries(parsed.am).slice(0, 40)) {
        if (/^[a-z0-9_]+:[a-z0-9_]+$/i.test(k)) {
          cleanModeScores[k] = clampInt(v, 0, 99999999, 0);
        }
      }
    }

    const cleanDailySeedScores = {};
    if (parsed.ds && typeof parsed.ds === 'object') {
      for (const [k, v] of Object.entries(parsed.ds).slice(0, 30)) {
        if (/^\d{4}-\d{2}-\d{2}:[a-z0-9_]+$/i.test(k)) {
          cleanDailySeedScores[k] = clampInt(v, 0, 99999999, 0);
        }
      }
    }

    const unlockedThemes = Array.isArray(parsed.th)
      ? [...new Set(['neon', ...parsed.th.filter((t) => validThemes.has(t))])]
      : ['neon'];
    const activeTheme = unlockedThemes.includes(parsed.at) ? parsed.at : 'neon';

    const profile = {
      ...def,
      coins: clampInt(parsed.c, 0, 9999999, 60),
      arcadeRank: {
        level: clampInt(parsed.r?.l, 1, 99, 1),
        xp: clampInt(parsed.r?.x, 0, 999999, 0),
      },
      highScores: {
        adventure: clampInt(parsed.hs?.adventure, 0, 99999999, 0),
        classic: clampInt(parsed.hs?.classic, 0, 99999999, 0),
        daily: {},
      },
      arcadeHighScores: {
        suika: clampInt(parsed.ah?.suika, 0, 99999999, 0),
        neko: clampInt(parsed.ah?.neko, 0, 99999999, 0),
        flow: clampInt(parsed.ah?.flow, 0, 99999999, 0),
        survivor: clampInt(parsed.ah?.survivor, 0, 99999999, 0),
        merge: clampInt(parsed.ah?.merge, 0, 99999999, 0),
        forge: clampInt(parsed.ah?.forge, 1, 9999, 1),
      },
      arcadeModeScores: cleanModeScores,
      dailySeedScores: cleanDailySeedScores,
      upgrades: {
        scoreBoostLevel: clampInt(parsed.up?.scoreBoostLevel, 0, 5, 0),
        goldRateLevel: clampInt(parsed.up?.goldRateLevel, 0, 5, 0),
        toolsLevel: clampInt(parsed.up?.toolsLevel, 0, 4, 0),
        feverLevel: clampInt(parsed.up?.feverLevel, 0, 4, 0),
      },
      codex: {
        discoveredRelics: Array.isArray(parsed.cx?.discoveredRelics) ? parsed.cx.discoveredRelics.slice(0, 32).map(String) : [],
        discoveredSynergies: Array.isArray(parsed.cx?.discoveredSynergies) ? parsed.cx.discoveredSynergies.slice(0, 16).map(String) : [],
        defeatedBosses: Array.isArray(parsed.cx?.defeatedBosses) ? parsed.cx.defeatedBosses.slice(0, 16).map(String) : [],
        discoveredFruits: Array.isArray(parsed.cx?.discoveredFruits)
          ? [...new Set([0, ...parsed.cx.discoveredFruits.map((n) => clampInt(n, 0, 10, 0))])]
          : [0],
        discoveredCats: Array.isArray(parsed.cx?.discoveredCats)
          ? [...new Set([0, ...parsed.cx.discoveredCats.map((n) => clampInt(n, 0, 10, 0))])]
          : [0],
      },
      unlockedTrophies: Array.isArray(parsed.tr)
        ? [...new Set(parsed.tr.filter((id) => validTrophies.has(id)))]
        : [],
      unlockedThemes,
      activeTheme,
      stats: {
        gamesPlayed: clampInt(parsed.st?.gamesPlayed, 0, 999999, 0),
        totalLines: clampInt(parsed.st?.totalLines, 0, 9999999, 0),
        bestCombo: clampInt(parsed.st?.bestCombo, 0, 999, 0),
        bestStage: clampInt(parsed.st?.bestStage, 1, 999, 1),
        bestAnyScore: clampInt(parsed.st?.bestAnyScore, 0, 99999999, 0),
        hardcoreCrowns: clampInt(parsed.st?.hardcoreCrowns, 0, 99, 0),
        eclipseCrowns: clampInt(parsed.st?.eclipseCrowns, 0, 99, 0),
        blastMaxHeat: clampInt(parsed.st?.blastMaxHeat, 0, 4, 0),
      },
      mastery: {
        crowns: {
          blast: clampInt(parsed.ms?.crowns?.blast, 0, 4, 0),
          flow: clampInt(parsed.ms?.crowns?.flow, 0, 4, 0),
          survivor: clampInt(parsed.ms?.crowns?.survivor, 0, 4, 0),
          merge: clampInt(parsed.ms?.crowns?.merge, 0, 4, 0),
          forge: clampInt(parsed.ms?.crowns?.forge, 0, 4, 0),
          suika: clampInt(parsed.ms?.crowns?.suika, 0, 4, 0),
          neko: clampInt(parsed.ms?.crowns?.neko, 0, 4, 0),
        },
        blastMaxHeat: clampInt(parsed.ms?.blastMaxHeat, 0, 4, 0),
        relicCrowns: parsed.ms?.relicCrowns && typeof parsed.ms.relicCrowns === 'object' ? parsed.ms.relicCrowns : {},
      },
    };

    return { ok: true, profile };
  } catch {
    return { ok: false, reason: 'corrupt_data' };
  }
}
