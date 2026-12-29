/**
 * Unified 4-Tier Difficulty Presets (across ALL 7 Games) + 4 Stackable PRISM BLAST Mutators.
 * Every tier changes real tactical rules — not just flat HP inflation.
 */

export const DIFFICULTY_ORDER = ['casual', 'standard', 'hardcore', 'eclipse'];

export const DIFFICULTY_PRESETS = {
  casual: {
    id: 'casual',
    rank: 1,
    label: 'CASUAL',
    shortLabel: '이지',
    color: '#34d399',
    scoreMult: 0.8,
    coinMult: 0.85,
    desc: '여유로운 턴·도크 확장·완화된 보스 기믹 (입문 추천)',
    blast: {
      turnDelta: 4,
      targetMult: 0.82,
      graceDelta: 1,
      bonusHammer: 1,
      bonusReroll: 1,
      tinyBias: 0.4,
      heavyBias: 0,
      bossTickDelta: 1,
      stageHazards: false,
      allowRevive: true,
      guaranteeFittable: true,
    },
    flow: { dockSlots: 6, flushCharges: 2, armorRate: 0, feverMult: 1.3 },
    survivor: { draftCards: 4, dashCd: 3.8, enemyHpMult: 0.8, bulletSpeed: 110, bossInterval: 30, allowHeal: true, dualRing: false, dasherRate: 0.14 },
    merge: { gravity: 840, overflowSec: 2.8, zapStart: 2, shakeStart: 3, dropMaxTier: 3, prefill: 0, narrowPad: 0, wind: false },
    suika: { gravMult: 0.92, overflowSec: 2.7, bonusPop: 1, bonusShake: 1, prefill: 0, narrowPad: 0, dropMaxDelta: 0, allowRevive: true, wind: false },
    forge: { label: 'NORMAL', hpMult: 0.78, lootMult: 0.85, shieldEvery: 4, enrageSec: 34, cdMult: 0.82 },
  },
  standard: {
    id: 'standard',
    rank: 2,
    label: 'STANDARD',
    shortLabel: '노말',
    color: '#56e8ff',
    scoreMult: 1.0,
    coinMult: 1.0,
    desc: '밸런스 검증 완료 표준 규칙 (×1.0 보상)',
    blast: {
      turnDelta: 0,
      targetMult: 1.0,
      graceDelta: 0,
      bonusHammer: 0,
      bonusReroll: 0,
      tinyBias: 0,
      heavyBias: 0,
      bossTickDelta: 0,
      stageHazards: false,
      allowRevive: true,
      guaranteeFittable: true,
    },
    flow: { dockSlots: 5, flushCharges: 1, armorRate: 0, feverMult: 1.0 },
    survivor: { draftCards: 3, dashCd: 5.2, enemyHpMult: 1.0, bulletSpeed: 132, bossInterval: 26, allowHeal: true, dualRing: false, dasherRate: 0.22 },
    merge: { gravity: 940, overflowSec: 1.9, zapStart: 1, shakeStart: 2, dropMaxTier: 3, prefill: 0, narrowPad: 0, wind: false },
    suika: { gravMult: 1.0, overflowSec: 2.3, bonusPop: 0, bonusShake: 0, prefill: 0, narrowPad: 0, dropMaxDelta: 0, allowRevive: true, wind: false },
    forge: { label: 'NIGHTMARE', hpMult: 1.0, lootMult: 1.0, shieldEvery: 3, enrageSec: 25, cdMult: 1.0 },
  },
  hardcore: {
    id: 'hardcore',
    rank: 3,
    label: 'HARDCORE',
    shortLabel: '하드',
    color: '#f5b818',
    scoreMult: 1.4,
    coinMult: 1.35,
    desc: '강화 보스·도크 축소·빙결 장갑·고중력 (×1.40 점수 / ×1.35 코인)',
    blast: {
      turnDelta: -2,
      targetMult: 1.18,
      graceDelta: -1,
      bonusHammer: 0,
      bonusReroll: 0,
      tinyBias: 0,
      heavyBias: 0.45,
      bossTickDelta: -1,
      stageHazards: false,
      allowRevive: true,
      guaranteeFittable: true,
    },
    flow: { dockSlots: 4, flushCharges: 1, armorRate: 0.16, feverMult: 0.95 },
    survivor: { draftCards: 2, dashCd: 6.0, enemyHpMult: 1.35, bulletSpeed: 175, bossInterval: 19, allowHeal: true, dualRing: false, dasherRate: 0.34 },
    merge: { gravity: 1220, overflowSec: 1.4, zapStart: 1, shakeStart: 1, dropMaxTier: 4, prefill: 3, narrowPad: 0, wind: false },
    suika: { gravMult: 1.16, overflowSec: 1.55, bonusPop: 0, bonusShake: -1, prefill: 2, narrowPad: 0, dropMaxDelta: 1, allowRevive: true, wind: false },
    forge: { label: 'TORMENT', hpMult: 2.1, lootMult: 1.8, shieldEvery: 2, enrageSec: 19, cdMult: 1.15 },
  },
  eclipse: {
    id: 'eclipse',
    rank: 4,
    label: 'ECLIPSE',
    shortLabel: '극한',
    color: '#ff48b0',
    scoreMult: 2.0,
    coinMult: 1.85,
    desc: '부활 불가·상시 해저드·횡풍·이중 탄막·최고 크라운 (×2.00 점수 / ×1.85 코인)',
    blast: {
      turnDelta: -3,
      targetMult: 1.32,
      graceDelta: -1,
      bonusHammer: 0,
      bonusReroll: 0,
      tinyBias: 0,
      heavyBias: 0.75,
      bossTickDelta: -1,
      stageHazards: true,
      allowRevive: false,
      guaranteeFittable: false,
    },
    flow: { dockSlots: 4, flushCharges: 0, armorRate: 0.3, feverMult: 0.9 },
    survivor: { draftCards: 2, dashCd: 6.8, enemyHpMult: 1.68, bulletSpeed: 215, bossInterval: 15, allowHeal: false, dualRing: true, dasherRate: 0.44 },
    merge: { gravity: 1260, overflowSec: 1.1, zapStart: 0, shakeStart: 1, dropMaxTier: 4, prefill: 4, narrowPad: 16, wind: true },
    suika: { gravMult: 1.24, overflowSec: 1.2, bonusPop: -1, bonusShake: -1, prefill: 3, narrowPad: 10, dropMaxDelta: 1, allowRevive: false, wind: true },
    forge: { label: 'ECLIPSE', hpMult: 4.5, lootMult: 3.2, shieldEvery: 1, enrageSec: 15, cdMult: 1.25 },
  },
};

export const PRISM_MUTATORS = [
  {
    id: 'frostbite_board',
    name: '서리 침식',
    desc: '매 스테이지 빙결 타일 3칸 생성 + 4턴마다 일반 블록 1칸 추가 동결',
    scoreBonus: 0.2,
    coinBonus: 0.2,
  },
  {
    id: 'tighter_grace',
    name: '찰나의 콤보',
    desc: '콤보 유예 상한 1턴 고정 + 2연속 노클리어 시 피버 게이지 -15',
    scoreBonus: 0.25,
    coinBonus: 0.2,
  },
  {
    id: 'heavy_polyominoes',
    name: '중량 폴리노미오',
    desc: '대형(Tier 3) 블록 등장률 대폭 상승, 소형(Tier 1) 블록 감소',
    scoreBonus: 0.3,
    coinBonus: 0.25,
  },
  {
    id: 'boss_overclock',
    name: '보스 오버클록',
    desc: '매 2스테이지마다 보스전 출현 + 보스 기믹 주기 -1턴 + 목표 +12%',
    scoreBonus: 0.35,
    coinBonus: 0.3,
  },
];

export const MUTATOR_BY_ID = Object.fromEntries(PRISM_MUTATORS.map((m) => [m.id, m]));

export const CROWN_META = [
  { rank: 0, name: '미달성', color: '#475569' },
  { rank: 1, name: '브론즈 크라운', color: '#cd7f32' },
  { rank: 2, name: '실버 크라운', color: '#cbd5e1' },
  { rank: 3, name: '골드 크라운', color: '#f5b818' },
  { rank: 4, name: '프리즘 크라운', color: '#ff48b0' },
];

export function getDifficultyPreset(id) {
  return DIFFICULTY_PRESETS[id] || DIFFICULTY_PRESETS.standard;
}

export function computeRunDifficultyBonus(difficultyId = 'standard', mutators = []) {
  const preset = getDifficultyPreset(difficultyId);
  const validMuts = (mutators || []).filter((id) => Boolean(MUTATOR_BY_ID[id]));
  let mutScoreSum = 0;
  let mutCoinSum = 0;
  for (const id of validMuts) {
    mutScoreSum += MUTATOR_BY_ID[id].scoreBonus;
    mutCoinSum += MUTATOR_BY_ID[id].coinBonus;
  }
  const fullHeatBonus = validMuts.length >= PRISM_MUTATORS.length ? 0.25 : 0;
  const mutScoreMult = 1 + mutScoreSum + fullHeatBonus;
  const mutCoinMult = 1 + mutCoinSum + fullHeatBonus;

  return {
    preset,
    heat: validMuts.length,
    mutScoreMult: Number(mutScoreMult.toFixed(2)),
    mutCoinMult: Number(mutCoinMult.toFixed(2)),
    totalScoreMult: Number((preset.scoreMult * mutScoreMult).toFixed(2)),
    totalCoinMult: Number((preset.coinMult * mutCoinMult).toFixed(2)),
  };
}
