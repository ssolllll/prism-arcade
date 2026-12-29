/**
 * Adventure Roguelike Stage definitions, Active Turn-Reactive Bosses (4 total),
 * and High-Risk Prism Pacts for high-stakes risk-reward tension.
 */

export const BOSS_MODIFIERS = [
  {
    id: 'frost_lock',
    name: '빙결 보스: 서리 감옥',
    badge: 'FROST BOSS',
    icon: 'frost',
    desc: '빙결 타일 6개 생성 + 매 5턴마다 인접 블록 1개를 추가 동결합니다!',
    bonusCoins: 28,
  },
  {
    id: 'obsidian_pillars',
    name: '석화 보스: 흑요석 기둥',
    badge: 'OBSIDIAN BOSS',
    icon: 'stone',
    desc: '2타 장갑 흑요석 4개 + 2턴 연속 노클리어 시 흑요석 1개가 추가 낙하합니다!',
    bonusCoins: 35,
  },
  {
    id: 'prism_vortex',
    name: '중력 보스: 프리즘 소용돌이',
    badge: 'GRAVITY BOSS',
    icon: 'prism',
    desc: '매 4턴마다 모든 블록이 아래로 낙하 압축됩니다! (압축으로 줄 완성 시 자동 폭발)',
    bonusCoins: 42,
  },
  {
    id: 'overclock_quota',
    name: '과부하 보스: 하이퍼 코어',
    badge: 'OVERCLOCK BOSS',
    icon: 'bolt',
    desc: '높은 목표 점수 대신 황금·레인보우 확률 2배 + 매 3턴마다 황금 변환!',
    bonusCoins: 45,
  },
];

export const PRISM_PACTS = [
  {
    id: 'overload_pact',
    name: '과부하 서약',
    riskDesc: '다음 스테이지 목표 +25%, 턴 -3',
    rewardDesc: '클리어 시 +30G & 다음 드래프트 희귀/에픽 확률 급상승',
    targetMult: 1.25,
    turnDelta: -3,
    bonusGold: 30,
    boostNextDraft: true,
  },
  {
    id: 'glass_combo_pact',
    name: '유리 콤보 서약',
    riskDesc: '콤보 유예 1턴 축소',
    rewardDesc: '이번 스테이지 콤보 배수 +0.45 & 클리어 시 +25G',
    targetMult: 1.0,
    turnDelta: 0,
    bonusGold: 25,
    comboBoost: 0.45,
    graceDelta: -1,
  },
  {
    id: 'vault_seal_pact',
    name: '금고 봉인 서약',
    riskDesc: '이번 스테이지 Vault 잠금',
    rewardDesc: '클리어 시 +25G & 해머 +1, 폭탄 +1 지급',
    targetMult: 1.0,
    turnDelta: 0,
    bonusGold: 25,
    sealVault: true,
    grantTools: { hammer: 1, bomb: 1 },
  },
];

export const PACT_BY_ID = Object.fromEntries(PRISM_PACTS.map((p) => [p.id, p]));

export function getStageConfig(stageNumber, activePact = null, diffBlast = null, mutators = []) {
  const hasBossOverclock = Array.isArray(mutators) && mutators.includes('boss_overclock');
  const bossPeriod = hasBossOverclock ? 2 : 3;
  const isBoss = stageNumber % bossPeriod === 0;
  const boss = isBoss
    ? BOSS_MODIFIERS[Math.floor((stageNumber / bossPeriod - 1) % BOSS_MODIFIERS.length)]
    : null;

  const baseTarget = Math.round(340 * Math.pow(stageNumber, 1.62) + (stageNumber - 1) * 150);
  let targetScore = boss && boss.id === 'overclock_quota'
    ? Math.round(baseTarget * 1.16)
    : baseTarget;

  let maxTurns = Math.min(31, 19 + Math.floor(stageNumber * 1.1));
  let coinReward = 15 + stageNumber * 6 + (boss ? boss.bonusCoins : 0);

  if (diffBlast) {
    if (diffBlast.targetMult && diffBlast.targetMult !== 1) {
      targetScore = Math.round(targetScore * diffBlast.targetMult);
    }
    if (diffBlast.turnDelta) {
      maxTurns = Math.max(11, maxTurns + diffBlast.turnDelta);
    }
  }

  if (hasBossOverclock && isBoss) {
    targetScore = Math.round(targetScore * 1.12);
  }

  if (activePact) {
    if (activePact.targetMult && activePact.targetMult !== 1) {
      targetScore = Math.round(targetScore * activePact.targetMult);
    }
    if (activePact.turnDelta) {
      maxTurns = Math.max(11, maxTurns + activePact.turnDelta);
    }
    if (activePact.bonusGold) {
      coinReward += activePact.bonusGold;
    }
  }

  return {
    stage: stageNumber,
    targetScore,
    maxTurns,
    isBoss,
    boss,
    pact: activePact || null,
    coinReward,
    title: isBoss ? boss.name : `STAGE ${stageNumber}`,
  };
}
