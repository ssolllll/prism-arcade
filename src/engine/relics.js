/**
 * Roguelike Relics (16 total) + Named Cross-Synergy Builds (6 total).
 */

export const RELIC_CATALOG = [
  {
    id: 'combo_catalyst',
    name: '콤보 촉매',
    enName: 'Combo Catalyst',
    icon: 'flame',
    rarity: 'common',
    desc: '연속 클리어 콤보 배수가 단계당 +0.4 추가 증가합니다.',
    maxStacks: 3,
  },
  {
    id: 'multi_nova',
    name: '멀티 노바',
    enName: 'Multi Nova',
    icon: 'burst',
    rarity: 'rare',
    desc: '한 번에 2줄 이상 동시 클리어 시 점수가 1.5배 폭증합니다.',
    maxStacks: 3,
  },
  {
    id: 'golden_touch',
    name: '미다스의 프리즘',
    enName: 'Midas Prism',
    icon: 'coin',
    rarity: 'common',
    desc: '황금 타일 등장률 +18%, 황금 타일 파괴 시 +120점 & +3G.',
    maxStacks: 3,
  },
  {
    id: 'prism_bomb',
    name: '연쇄 폭탄 코어',
    enName: 'Chain Bomb Core',
    icon: 'bomb',
    rarity: 'epic',
    desc: '4번 줄을 클리어할 때마다 다음 트레이에 3×3 폭탄 블록이 생성됩니다.',
    maxStacks: 2,
  },
  {
    id: 'tiny_architect',
    name: '미니 빌더',
    enName: 'Tiny Architect',
    icon: 'grid',
    rarity: 'common',
    desc: '1~3칸 소형 정밀 블록 등장 확률이 크게 상승합니다.',
    maxStacks: 2,
  },
  {
    id: 'color_resonance',
    name: '색채 공명',
    enName: 'Color Resonance',
    icon: 'prism',
    rarity: 'rare',
    desc: '클리어한 줄에 같은 색 블록이 4개 이상이면 보너스 +200점 × 스택.',
    maxStacks: 3,
  },
  {
    id: 'fever_overdrive',
    name: '피버 오버드라이브',
    enName: 'Fever Overdrive',
    icon: 'bolt',
    rarity: 'rare',
    desc: '피버 게이지 충전량 +45%, 피버 중 점수 배수가 2.5배로 강화됩니다.',
    maxStacks: 2,
  },
  {
    id: 'cross_lightning',
    name: '크로스 라이트닝',
    enName: 'Cross Lightning',
    icon: 'spark',
    rarity: 'epic',
    desc: '가로+세로 교차 클리어 시 보드 위 랜덤 블록 4개를 추가 섬멸합니다.',
    maxStacks: 2,
  },
  {
    id: 'pocket_reroll',
    name: '전술 리롤 팩',
    enName: 'Tactical Reroll',
    icon: 'reroll',
    rarity: 'common',
    desc: '매 스테이지 시작 시 리롤 +1, 해머 +1 충전됩니다.',
    maxStacks: 2,
  },
  {
    id: 'board_sweeper',
    name: '퍼펙트 스위퍼',
    enName: 'Perfect Sweeper',
    icon: 'star',
    rarity: 'rare',
    desc: '블록 배치 점수 2배 & 보드를 많이 비울수록 클리어 보너스 +35%.',
    maxStacks: 2,
  },
  {
    id: 'last_stand',
    name: '라스트 스탠드',
    enName: 'Last Stand',
    icon: 'shield',
    rarity: 'epic',
    desc: '놓을 곳이 없을 때 1회 자동 발동! 중앙 4×4를 폭파해 생존합니다.',
    maxStacks: 2,
  },
  {
    id: 'rainbow_prism',
    name: '레인보우 시너지',
    enName: 'Rainbow Synergy',
    icon: 'diamond',
    rarity: 'epic',
    desc: '레인보우 와일드 타일 등장률 +12%, 파괴 시 해당 턴 점수 2배!',
    maxStacks: 2,
  },
  // v3.0 Tradeoff & Economy Build Relics
  {
    id: 'vault_alchemist',
    name: '금고 연금술사',
    enName: 'Vault Alchemist',
    icon: 'vault',
    rarity: 'rare',
    desc: 'Vault에 보관한 블록이 1턴 지날 때마다 황금→레인보우 타일로 진화합니다.',
    maxStacks: 2,
  },
  {
    id: 'interest_engine',
    name: '복리 프리즘',
    enName: 'Compound Prism',
    icon: 'coin',
    rarity: 'rare',
    desc: '보유 런 골드 10G당 라인 클리어 기본 점수 +25점 추가.',
    maxStacks: 2,
  },
  {
    id: 'glass_prism',
    name: '유리 대포 프리즘',
    enName: 'Glass Prism',
    icon: 'diamond',
    rarity: 'epic',
    desc: '모든 클리어 점수 ×1.75 폭증! 단, 콤보 유예가 1턴 줄어듭니다.',
    maxStacks: 1,
  },
  {
    id: 'overdraft_core',
    name: '비상 연장 코어',
    enName: 'Overdraft Core',
    icon: 'bolt',
    rarity: 'epic',
    desc: '턴이 0이 될 때 보유 골드 25G를 자동 차감해 +4턴 연장 (스테이지당 1회).',
    maxStacks: 1,
  },
];

export const SYNERGY_CATALOG = [
  {
    id: 'tesla_bomber',
    name: '테슬라 폭격수',
    requires: ['prism_bomb', 'cross_lightning'],
    icon: 'spark',
    desc: '교차 클리어 번개 +2칸 추가 섬멸 & 클리어 점수 ×1.35',
  },
  {
    id: 'overheat_engine',
    name: '과열 엔진',
    requires: ['combo_catalyst', 'fever_overdrive'],
    icon: 'flame',
    desc: '피버 발동 중 콤보 배수 추가 ×1.3 & 콤보 유예 초기화',
  },
  {
    id: 'prism_tycoon',
    name: '프리즘 재벌',
    requires: ['golden_touch', 'rainbow_prism'],
    icon: 'crown',
    desc: '황금/레인보우 타일 파괴 시 보너스 +250점 & +5G',
  },
  {
    id: 'precision_nova',
    name: '정밀 노바',
    requires: ['multi_nova', 'board_sweeper'],
    icon: 'burst',
    desc: '2줄 이상 동시 클리어 시 추가 ×1.25 증폭',
  },
  {
    id: 'golden_vault',
    name: '황금 금고',
    requires: ['vault_alchemist', 'golden_touch'],
    icon: 'vault',
    desc: 'Vault 보관 즉시 황금 인챈트 & 보관 조각 배치 시 +10G',
  },
  {
    id: 'high_roller',
    name: '하이 롤러',
    requires: ['interest_engine', 'glass_prism'],
    icon: 'crown',
    desc: '보유 골드 40G+ 상태에서 콤보 x3+ 달성 시 최종 점수 ×1.45',
  },
];

export const RELIC_BY_ID = Object.fromEntries(RELIC_CATALOG.map((r) => [r.id, r]));
export const SYNERGY_BY_ID = Object.fromEntries(SYNERGY_CATALOG.map((s) => [s.id, s]));

export function getRelicCount(relics, relicId) {
  let count = 0;
  for (const id of relics) {
    if (id === relicId) count++;
  }
  return count;
}

export function getActiveSynergies(relics) {
  const owned = new Set(relics);
  return SYNERGY_CATALOG.filter((syn) => syn.requires.every((req) => owned.has(req)));
}

export function rollRelicChoices(ownedRelics, rng, count = 3, boostRare = false) {
  const pool = RELIC_CATALOG.filter((r) => getRelicCount(ownedRelics, r.id) < r.maxStacks);
  const rarityWeight = boostRare
    ? { common: 5, rare: 11, epic: 10 }
    : { common: 10, rare: 7.5, epic: 4.8 };

  const ownedSet = new Set(ownedRelics);
  const synergyTargets = new Set();
  for (const syn of SYNERGY_CATALOG) {
    const have = syn.requires.filter((id) => ownedSet.has(id));
    if (have.length === 1) {
      for (const req of syn.requires) {
        if (!ownedSet.has(req)) synergyTargets.add(req);
      }
    }
  }

  const chosen = [];
  const available = pool.slice();

  while (chosen.length < count && available.length > 0) {
    let total = 0;
    const weights = available.map((r) => {
      const base = rarityWeight[r.rarity] || 5;
      const w = synergyTargets.has(r.id) ? base * 1.45 : base;
      total += w;
      return w;
    });
    let roll = rng.next() * total;
    let pickedIdx = available.length - 1;
    for (let i = 0; i < available.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        pickedIdx = i;
        break;
      }
    }
    chosen.push(available[pickedIdx]);
    available.splice(pickedIdx, 1);
  }
  return chosen;
}
