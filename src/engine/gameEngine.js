import { createRNG, getTodayDateKey } from './rng.js';
import {
  PIECE_COLORS,
  canPlacePieceAt,
  canPlacePieceAnywhere,
  generateSmartTray,
} from './pieces.js';
import {
  RELIC_BY_ID,
  getRelicCount,
  getActiveSynergies,
  rollRelicChoices,
} from './relics.js';
import { getStageConfig, PRISM_PACTS, PACT_BY_ID } from './stages.js';
import { getDifficultyPreset, computeRunDifficultyBonus } from './difficulty.js';

export const BOARD_SIZE = 8;

export const BAZAAR_ITEMS = [
  { id: 'reroll', name: '리롤 +1', cost: 12, icon: 'reroll' },
  { id: 'hammer', name: '해머 +1', cost: 15, icon: 'hammer' },
  { id: 'fever_boost', name: '피버 +65%', cost: 18, icon: 'bolt' },
  { id: 'bomb', name: '폭탄 +1', cost: 22, icon: 'bomb' },
];

export function createEmptyBoard() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

export function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export class GameEngine {
  constructor(options = {}) {
    this.mode = options.mode || 'adventure';
    this.dateKey = options.dateKey || getTodayDateKey();
    const defaultSeed =
      this.mode === 'daily'
        ? `PRISM-DAILY-${this.dateKey}`
        : options.seed ?? (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;

    this.initialSeed = defaultSeed;
    this.rng = createRNG(defaultSeed);
    this.rival = options.rival || null;

    // Daily mode locks to Standard & 0 Mutators for fair global seed leaderboards!
    this.difficulty = this.mode === 'daily' ? 'standard' : (options.difficulty || 'standard');
    this.mutators = this.mode === 'daily' ? [] : (options.mutators || []).slice();
    this.globalBonus = { scoreMult: 1, coinMult: 1, ...(options.globalBonus || {}) };

    this.metaUpgrades = {
      scoreBoostLevel: 0,
      goldRateLevel: 0,
      toolsLevel: 0,
      feverLevel: 0,
      ...(options.metaUpgrades || {}),
    };

    this.board = createEmptyBoard();
    this.score = 0;
    this.stage = 1;
    this.stageScore = 0;
    this.stageConfig = null;
    this.turnsLeft = null;
    this.turnsPlayed = 0;
    this.stageTurnsPlayed = 0;
    this.nonClearStreak = 0;
    this.totalLinesCleared = 0;
    this.maxCombo = 0;
    this.bestSingleBlast = 0;
    this.coinsEarned = 0;
    this.runGold = 20;
    this.lastInterestEarned = 0;
    this.turnTimeline = [];
    this.paceCheckpoints = [];

    // Combo with dynamic grace window (base 3)
    this.combo = 0;
    this.comboGrace = 0;

    // Fever Gauge (0..100)
    this.feverGauge = 0;
    this.feverTurns = 0;
    this.pendingFeverBoost = false;

    // Relics, Synergies, Pacts & Mid-Run Bazaar
    this.relics = [];
    this.pendingDraft = null;
    this.pendingPactChoices = [];
    this.selectedNextPactId = null;
    this.activePact = null;
    this.draftRerollCost = 15;
    this.bazaarBought = [];
    this.lastStandCharges = 0;
    this.overdraftUsedStage = false;
    this.clearsTowardBomb = 0;
    this.nextTrayHasBomb = false;
    this.nextDraftBoosted = false;

    // 1-Slot Tactical Hold Vault
    this.vaultPiece = null;
    this.vaultUsedThisTurn = false;

    // 1-Per-Run Second-Chance Revive
    this.revivedUsed = false;

    const diffBlast = getDifficultyPreset(this.difficulty).blast;
    const bonusTools = this.metaUpgrades.toolsLevel || 0;
    this.tools = {
      hammer: 1 + (bonusTools >= 1 ? 1 : 0) + (bonusTools >= 4 ? 1 : 0) + (diffBlast.bonusHammer || 0),
      reroll: 1 + (bonusTools >= 2 ? 1 : 0) + (diffBlast.bonusReroll || 0),
      bomb: bonusTools >= 3 ? 1 : 0,
    };

    this.status = 'playing'; // 'playing' | 'drafting' | 'gameover'
    this.gameOverReason = null;
    this.tray = [];

    if (options.savedState) {
      this._hydrate(options.savedState);
    } else {
      this._initMode(Boolean(options.instantClearOpening));
    }
  }

  _initMode(instantClearOpening = false) {
    if (this.mode === 'adventure') {
      this._setupAdventureStage(1, false, instantClearOpening);
    } else if (this.mode === 'daily') {
      this.stage = 1;
      this.turnsLeft = 36;
      this.stageConfig = {
        stage: 1,
        targetScore: 3500,
        maxTurns: 36,
        isBoss: false,
        boss: null,
        pact: null,
        coinReward: 60,
        title: `DAILY ${this.dateKey}`,
      };
      const starter = rollRelicChoices([], this.rng, 1)[0];
      if (starter) {
        this.relics.push(starter.id);
        if (starter.id === 'last_stand') this.lastStandCharges += 1;
      }
      this._seedPrepopulatedPattern(6);
      this._refillTray();
    } else {
      this.stage = 1;
      this.turnsLeft = null;
      this.stageConfig = {
        stage: 1,
        targetScore: 0,
        maxTurns: null,
        isBoss: false,
        boss: null,
        pact: null,
        coinReward: 0,
        title: 'ENDLESS CLASSIC',
      };
      this._refillTray();
    }
  }

  _seedPrepopulatedPattern(count) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 100) {
      guard++;
      const r = this.rng.int(1, BOARD_SIZE - 2);
      const c = this.rng.int(1, BOARD_SIZE - 2);
      if (!this.board[r][c]) {
        this.board[r][c] = {
          color: this.rng.pick(PIECE_COLORS),
          special: placed === 0 ? 'gold' : null,
          hp: 1,
        };
        placed++;
      }
    }
  }

  _seedInstantOpeningBoard() {
    const colors = ['cyan', 'violet', 'magenta', 'amber', 'emerald', 'coral'];
    const row = 4;
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (c === 3 || c === 4) continue;
      this.board[row][c] = {
        color: colors[c % colors.length],
        special: c === 5 ? 'gold' : null,
        hp: 1,
      };
    }
    this.board[3][2] = { color: 'cyan', special: null, hp: 1 };
    this.board[5][5] = { color: 'magenta', special: null, hp: 1 };
  }

  hasMutator(id) {
    return this.mutators.includes(id);
  }

  getRunMultipliers() {
    return computeRunDifficultyBonus(this.difficulty, this.mutators);
  }

  getMaxComboGrace() {
    if (this.hasMutator('tighter_grace')) return 1;
    const diffBlast = getDifficultyPreset(this.difficulty).blast;
    let grace = 3 + (diffBlast.graceDelta || 0);
    if (getRelicCount(this.relics, 'glass_prism') > 0) grace -= 1;
    if (this.activePact?.graceDelta) grace += this.activePact.graceDelta;
    return Math.max(1, grace);
  }

  isVaultSealed() {
    return Boolean(this.activePact?.sealVault);
  }

  _setupAdventureStage(stageNum, keepCombo = true, instantClearOpening = false) {
    this.stage = stageNum;
    this.stageScore = 0;
    this.stageTurnsPlayed = 0;
    this.nonClearStreak = 0;
    this.overdraftUsedStage = false;

    const pact = this.selectedNextPactId ? PACT_BY_ID[this.selectedNextPactId] || null : null;
    this.activePact = pact;
    this.selectedNextPactId = null;

    const diffBlast = getDifficultyPreset(this.difficulty).blast;
    this.stageConfig = getStageConfig(stageNum, pact, diffBlast, this.mutators);
    this.turnsLeft = this.stageConfig.maxTurns;
    this.board = createEmptyBoard();
    this.pendingDraft = null;
    this.pendingPactChoices = [];
    this.bazaarBought = [];
    this.vaultUsedThisTurn = false;
    this.status = 'playing';

    if (this.pendingFeverBoost) {
      this.feverGauge = Math.min(99, this.feverGauge + 65);
      this.pendingFeverBoost = false;
    }

    if (!keepCombo) {
      this.combo = 0;
      this.comboGrace = 0;
    }

    const rerollRelics = getRelicCount(this.relics, 'pocket_reroll');
    if (rerollRelics > 0) {
      this.tools.reroll += rerollRelics;
      this.tools.hammer += rerollRelics;
    }

    if (this.stageConfig.boss) {
      const bossId = this.stageConfig.boss.id;
      if (bossId === 'frost_lock') {
        const spots = [
          [1, 1], [1, 6], [3, 3], [4, 4], [6, 1], [6, 6],
        ];
        for (const [r, c] of spots) {
          this.board[r][c] = { color: 'cyan', special: 'ice', hp: 2 };
        }
      } else if (bossId === 'obsidian_pillars') {
        const spots = [
          [2, 2], [2, 5], [5, 2], [5, 5],
        ];
        for (const [r, c] of spots) {
          this.board[r][c] = { color: 'violet', special: 'stone', hp: 2 };
        }
      } else if (bossId === 'prism_vortex') {
        // Gravity vortex starts with elevated suspended prism blocks
        const spots = [
          [1, 2], [1, 5], [2, 3], [2, 4], [3, 1], [3, 6],
        ];
        for (const [r, c] of spots) {
          this.board[r][c] = {
            color: this.rng.pick(PIECE_COLORS),
            special: r === 2 && c === 3 ? 'gold' : null,
            hp: 1,
          };
        }
      } else if (bossId === 'overclock_quota') {
        const spots = [
          [2, 3], [3, 5], [4, 2], [5, 4],
        ];
        for (const [r, c] of spots) {
          this.board[r][c] = { color: 'amber', special: 'gold', hp: 1 };
        }
      }
    } else if (stageNum === 1 && instantClearOpening) {
      this._seedInstantOpeningBoard();
    } else if (stageNum >= 2) {
      const prefill = Math.min(8, 2 + Math.floor(stageNum / 2));
      this._seedPrepopulatedPattern(prefill);
    }

    // Eclipse difficulty & Frostbite mutator extra stage hazards
    if (diffBlast.stageHazards && !this.stageConfig.boss) {
      this._seedHazardTiles('ice', 2, 2);
      this._seedHazardTiles('stone', 1, 2);
    }
    if (this.hasMutator('frostbite_board')) {
      this._seedHazardTiles('ice', 3, 2);
    }

    this._refillTray();

    if (stageNum === 1 && instantClearOpening) {
      this.tray[0] = {
        uid: 'opening_duo',
        templateId: 'domino_h',
        name: 'Duo H',
        tier: 1,
        color: 'cyan',
        cells: [[0, 0], [0, 1]],
        bounds: { rows: 1, cols: 2 },
        specialIndex: 0,
        specialType: 'gold',
        used: false,
      };
    }
  }

  _getRates() {
    const midas = getRelicCount(this.relics, 'golden_touch');
    const rainbow = getRelicCount(this.relics, 'rainbow_prism');
    const tiny = getRelicCount(this.relics, 'tiny_architect');
    const isOverclock = this.stageConfig?.boss?.id === 'overclock_quota';

    let goldRate = 0.08 + (this.metaUpgrades.goldRateLevel || 0) * 0.03 + midas * 0.18;
    let rainbowRate = 0.025 + rainbow * 0.12;
    if (isOverclock) {
      goldRate *= 2;
      rainbowRate *= 2;
    }
    return {
      goldRate: Math.min(0.6, goldRate),
      rainbowRate: Math.min(0.35, rainbowRate),
      tinyBias: tiny,
    };
  }

  _seedHazardTiles(special, count, hp = 2) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 80) {
      guard++;
      const r = this.rng.int(1, BOARD_SIZE - 2);
      const c = this.rng.int(1, BOARD_SIZE - 2);
      if (!this.board[r][c]) {
        this.board[r][c] = {
          color: special === 'ice' ? 'cyan' : 'violet',
          special,
          hp,
        };
        placed++;
      }
    }
  }

  _refillTray() {
    const { goldRate, rainbowRate, tinyBias } = this._getRates();
    const diffBlast = getDifficultyPreset(this.difficulty).blast;
    const forceBomb = this.nextTrayHasBomb;
    this.nextTrayHasBomb = false;

    const effectiveDifficulty =
      this.mode === 'classic'
        ? 1 + Math.floor(this.totalLinesCleared / 14)
        : this.stage;

    const heavyBias =
      (diffBlast.heavyBias || 0) + (this.hasMutator('heavy_polyominoes') ? 0.85 : 0);

    this.tray = generateSmartTray(this.board, this.rng, {
      goldRate,
      rainbowRate,
      tinyBias: tinyBias + (diffBlast.tinyBias || 0),
      heavyBias,
      guaranteeFittable: diffBlast.guaranteeFittable !== false,
      forceBombOnFirst: forceBomb,
      difficulty: effectiveDifficulty,
    });
  }

  getBaseMultiplier() {
    const upg = 1 + (this.metaUpgrades.scoreBoostLevel || 0) * 0.08;
    const diff = this.getRunMultipliers().totalScoreMult;
    const rank = this.globalBonus?.scoreMult || 1;
    return upg * diff * rank;
  }

  getCoinMultiplier() {
    return this.getRunMultipliers().totalCoinMult * (this.globalBonus?.coinMult || 1);
  }

  /**
   * Live Multiplier Inspector breakdown for granular tactical HUD popover!
   */
  getMultiplierBreakdown() {
    const runMult = this.getRunMultipliers();
    const upgMult = 1 + (this.metaUpgrades.scoreBoostLevel || 0) * 0.08;
    const rankMult = this.globalBonus?.scoreMult || 1;
    const comboCatalyst = getRelicCount(this.relics, 'combo_catalyst');
    const pactCombo = this.activePact?.comboBoost || 0;
    const comboMult = this.combo >= 2 ? 1 + (this.combo - 1) * (0.35 + comboCatalyst * 0.4 + pactCombo) : 1;
    const feverOverdrive = getRelicCount(this.relics, 'fever_overdrive');
    const feverMult = this.feverTurns > 0 ? (feverOverdrive > 0 ? 2.5 : 2.0) : 1;
    const glassMult = getRelicCount(this.relics, 'glass_prism') > 0 ? 1.75 : 1;
    const total = Number((upgMult * rankMult * runMult.totalScoreMult * comboMult * feverMult * glassMult).toFixed(2));

    let nextBossInfo = null;
    if (this.stageConfig?.boss) {
      const diffDelta = getDifficultyPreset(this.difficulty).blast.bossTickDelta || 0;
      const mutDelta = this.hasMutator('boss_overclock') ? -1 : 0;
      const basePeriod =
        this.stageConfig.boss.id === 'frost_lock' ? 5
          : this.stageConfig.boss.id === 'prism_vortex' ? 4
          : this.stageConfig.boss.id === 'overclock_quota' ? 3 : 2;
      const period = Math.max(2, basePeriod + diffDelta + mutDelta);
      const turnsUntil = period - (this.stageTurnsPlayed % period);
      nextBossInfo = {
        name: this.stageConfig.boss.badge,
        turnsUntil: this.stageConfig.boss.id === 'obsidian_pillars' ? Math.max(1, 2 - this.nonClearStreak) : turnsUntil,
      };
    }

    return {
      difficultyId: this.difficulty,
      difficultyLabel: runMult.preset.label,
      difficultyMult: runMult.preset.scoreMult,
      difficultyScoreMult: runMult.preset.scoreMult,
      heat: runMult.heat,
      mutators: this.mutators.slice(),
      mutMult: runMult.mutScoreMult,
      mutatorScoreMult: runMult.mutScoreMult,
      upgMult: Number(upgMult.toFixed(2)),
      metaScoreMult: Number(upgMult.toFixed(2)),
      rankMult: Number(rankMult.toFixed(2)),
      globalScoreMult: Number(rankMult.toFixed(2)),
      pactMult: this.activePact?.scoreMult || 1,
      combo: this.combo,
      comboMult: Number(comboMult.toFixed(2)),
      feverMult,
      glassMult,
      coinMult: Number(this.getCoinMultiplier().toFixed(2)),
      total,
      effectiveScoreMult: total,
      nextBossInfo,
    };
  }

  getActiveSynergies() {
    return getActiveSynergies(this.relics);
  }

  canPlace(trayIndex, row, col) {
    if (this.status !== 'playing') return false;
    const piece = this.tray[trayIndex];
    if (!piece || piece.used) return false;
    return canPlacePieceAt(this.board, piece.cells, row, col);
  }

  canPlaceFromVault(row, col) {
    if (this.status !== 'playing' || !this.vaultPiece || this.isVaultSealed()) return false;
    return canPlacePieceAt(this.board, this.vaultPiece.cells, row, col);
  }

  swapWithVault(slotIndex) {
    if (this.status !== 'playing' || this.vaultUsedThisTurn || this.isVaultSealed()) {
      return { ok: false, reason: 'locked' };
    }
    const piece = this.tray[slotIndex];
    if (!piece || piece.used) {
      if (this.vaultPiece && piece && piece.used) {
        this.tray[slotIndex] = { ...this.vaultPiece, used: false };
        this.vaultPiece = null;
        this.vaultUsedThisTurn = true;
        return { ok: true, action: 'withdraw' };
      }
      return { ok: false, reason: 'invalid_slot' };
    }

    const activeSyns = this.getActiveSynergies();
    const hasGoldenVault = activeSyns.some((s) => s.id === 'golden_vault');

    if (this.vaultPiece === null) {
      const stored = { ...piece, used: false };
      if (hasGoldenVault && stored.specialType === null) {
        stored.specialIndex = 0;
        stored.specialType = 'gold';
      }
      this.vaultPiece = stored;
      this.tray[slotIndex] = { ...piece, used: true };
      if (this.tray.every((p) => p.used)) {
        this._refillTray();
      }
      this.vaultUsedThisTurn = true;
      return { ok: true, action: 'store' };
    } else {
      const prevVault = this.vaultPiece;
      const stored = { ...piece, used: false };
      if (hasGoldenVault && stored.specialType === null) {
        stored.specialIndex = 0;
        stored.specialType = 'gold';
      }
      this.vaultPiece = stored;
      this.tray[slotIndex] = { ...prevVault, used: false };
      this.vaultUsedThisTurn = true;
      return { ok: true, action: 'swap' };
    }
  }

  _previewPieceObject(piece, row, col) {
    if (!piece || !canPlacePieceAt(this.board, piece.cells, row, col)) {
      return { valid: false, rows: [], cols: [], estimatedPoints: 0, willClearStage: false };
    }
    const occupied = new Set(piece.cells.map(([dr, dc]) => `${row + dr},${col + dc}`));
    const fullRows = [];
    const fullCols = [];

    for (let r = 0; r < BOARD_SIZE; r++) {
      let full = true;
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (!this.board[r][c] && !occupied.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) fullRows.push(r);
    }

    for (let c = 0; c < BOARD_SIZE; c++) {
      let full = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (!this.board[r][c] && !occupied.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    const lines = fullRows.length + fullCols.length;
    const sweeperCount = getRelicCount(this.relics, 'board_sweeper');
    let estimatedPoints = Math.round(
      piece.cells.length * 10 * this.getBaseMultiplier() * (sweeperCount > 0 ? 1 + sweeperCount : 1)
    );

    if (lines > 0) {
      const nextCombo = this.combo + 1;
      const baseLineScore = lines * 100 + (lines > 1 ? lines * lines * 45 : 0);
      const comboCatalyst = getRelicCount(this.relics, 'combo_catalyst');
      const pactCombo = this.activePact?.comboBoost || 0;
      const comboMult = 1 + (nextCombo - 1) * (0.35 + comboCatalyst * 0.4 + pactCombo);
      const multiNova = getRelicCount(this.relics, 'multi_nova');
      const multiMult = lines >= 2 && multiNova > 0 ? Math.pow(1.5, multiNova) : 1;
      const feverOverdrive = getRelicCount(this.relics, 'fever_overdrive');
      const feverMult = this.feverTurns > 0 ? (feverOverdrive > 0 ? 2.5 : 2.0) : 1;
      const glassMult = getRelicCount(this.relics, 'glass_prism') > 0 ? 1.75 : 1;
      estimatedPoints += Math.round(
        baseLineScore * comboMult * multiMult * feverMult * glassMult * this.getBaseMultiplier()
      );
    }

    const willClearStage =
      this.mode === 'adventure' &&
      this.stageConfig &&
      this.stageScore + estimatedPoints >= this.stageConfig.targetScore;

    return {
      valid: true,
      rows: fullRows,
      cols: fullCols,
      estimatedPoints,
      willClearStage,
    };
  }

  previewPlacement(trayIndex, row, col) {
    if (this.status !== 'playing') {
      return { valid: false, rows: [], cols: [], estimatedPoints: 0, willClearStage: false };
    }
    const piece = this.tray[trayIndex];
    if (!piece || piece.used) {
      return { valid: false, rows: [], cols: [], estimatedPoints: 0, willClearStage: false };
    }
    return this._previewPieceObject(piece, row, col);
  }

  previewVaultPlacement(row, col) {
    if (!this.canPlaceFromVault(row, col)) {
      return { valid: false, rows: [], cols: [], estimatedPoints: 0, willClearStage: false };
    }
    return this._previewPieceObject(this.vaultPiece, row, col);
  }

  placeFromVault(row, col) {
    if (!this.canPlaceFromVault(row, col)) return { ok: false };
    const piece = this.vaultPiece;
    this.vaultPiece = null;
    return this._executePiecePlacement(piece, row, col, true);
  }

  placePiece(trayIndex, row, col) {
    if (!this.canPlace(trayIndex, row, col)) return { ok: false };
    const piece = this.tray[trayIndex];
    piece.used = true;
    return this._executePiecePlacement(piece, row, col, false);
  }

  _executePiecePlacement(piece, row, col, fromVault) {
    const placedCells = [];
    piece.cells.forEach(([dr, dc], idx) => {
      const r = row + dr;
      const c = col + dc;
      const special = idx === piece.specialIndex ? piece.specialType : null;
      this.board[r][c] = {
        color: piece.color,
        special,
        hp: 1,
      };
      placedCells.push({ r, c, color: piece.color, special });
    });

    this.vaultUsedThisTurn = false;
    this.turnsPlayed += 1;
    this.stageTurnsPlayed += 1;
    if (this.turnsLeft !== null) {
      this.turnsLeft = Math.max(0, this.turnsLeft - 1);
    }

    const activeSyns = this.getActiveSynergies();
    const hasSyn = (id) => activeSyns.some((s) => s.id === id);

    // Vault Alchemist: enchant piece currently resting in Vault!
    const alchemistCount = getRelicCount(this.relics, 'vault_alchemist');
    if (alchemistCount > 0 && this.vaultPiece && !fromVault) {
      if (this.vaultPiece.specialType === null) {
        this.vaultPiece.specialIndex = 0;
        this.vaultPiece.specialType = 'gold';
      } else if (this.vaultPiece.specialType === 'gold') {
        this.vaultPiece.specialType = 'rainbow';
      }
    }

    const sweeperCount = getRelicCount(this.relics, 'board_sweeper');
    const placementPoints = Math.round(
      piece.cells.length * 10 * this.getBaseMultiplier() * (sweeperCount > 0 ? 1 + sweeperCount : 1)
    );

    const clearedRows = [];
    const clearedCols = [];

    for (let r = 0; r < BOARD_SIZE; r++) {
      if (this.board[r].every((cell) => cell !== null)) clearedRows.push(r);
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      let full = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (!this.board[r][c]) {
          full = false;
          break;
        }
      }
      if (full) clearedCols.push(c);
    }

    const linesCount = clearedRows.length + clearedCols.length;
    const isCrossClear = clearedRows.length > 0 && clearedCols.length > 0;

    const fx = {
      ok: true,
      fromVault,
      placedCells,
      pieceCellCount: piece.cells.length,
      clearedRows,
      clearedCols,
      clearedCells: [],
      thawedCells: [],
      bombCenters: [],
      lightningCells: [],
      bossAction: null,
      linesCount,
      placementPoints,
      clearPoints: 0,
      totalPoints: placementPoints,
      coinsGained: 0,
      combo: this.combo,
      comboGrace: this.comboGrace,
      feverActive: this.feverTurns > 0,
      feverTriggered: false,
      allClear: false,
      rainbowTriggered: false,
      resonanceTriggered: false,
      overkill: false,
      overdraftTriggered: false,
      stageCleared: false,
      lastStandTriggered: false,
      gameOver: false,
      gameOverReason: null,
      scoreSteps: [],
      triggeredRelics: [],
      triggeredSynergies: [],
      scoreCenter: this._computeCenter(placedCells),
    };

    if (fromVault && hasSyn('golden_vault')) {
      fx.coinsGained += 10;
      fx.triggeredSynergies.push('golden_vault');
    }

    const wasFever = this.feverTurns > 0;
    if (this.feverTurns > 0) {
      this.feverTurns -= 1;
    }

    if (linesCount > 0) {
      this.nonClearStreak = 0;
      this.combo += 1;
      this.comboGrace = this.getMaxComboGrace();
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      fx.combo = this.combo;
      fx.comboGrace = this.comboGrace;
      this.totalLinesCleared += linesCount;

      const targetMap = new Map();
      const addTarget = (r, c, forceDestroy = false) => {
        if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return;
        const key = `${r},${c}`;
        const prev = targetMap.get(key);
        targetMap.set(key, { r, c, forceDestroy: (prev?.forceDestroy || false) || forceDestroy });
      };

      for (const r of clearedRows) {
        for (let c = 0; c < BOARD_SIZE; c++) addTarget(r, c, isCrossClear);
      }
      for (const c of clearedCols) {
        for (let r = 0; r < BOARD_SIZE; r++) addTarget(r, c, isCrossClear);
      }

      const explodedBombs = new Set();
      let foundNewBomb = true;
      while (foundNewBomb) {
        foundNewBomb = false;
        for (const [key, entry] of Array.from(targetMap.entries())) {
          const cell = this.board[entry.r][entry.c];
          if (cell && cell.special === 'bomb' && !explodedBombs.has(key)) {
            explodedBombs.add(key);
            foundNewBomb = true;
            fx.bombCenters.push({ r: entry.r, c: entry.c });
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                addTarget(entry.r + dr, entry.c + dc, true);
              }
            }
          }
        }
      }

      const lightningCount = getRelicCount(this.relics, 'cross_lightning');
      if (lightningCount > 0 && isCrossClear) {
        fx.triggeredRelics.push('cross_lightning');
        const extraTesla = hasSyn('tesla_bomber') ? 2 : 0;
        const candidates = [];
        for (let r = 0; r < BOARD_SIZE; r++) {
          for (let c = 0; c < BOARD_SIZE; c++) {
            if (this.board[r][c] && !targetMap.has(`${r},${c}`)) {
              candidates.push({ r, c });
            }
          }
        }
        const zaps = this.rng.shuffle(candidates).slice(0, 4 * lightningCount + extraTesla);
        for (const z of zaps) {
          addTarget(z.r, z.c, true);
          fx.lightningCells.push(z);
        }
      }

      const colorHistogram = {};
      let goldCount = 0;
      let rainbowCount = 0;

      for (const { r, c, forceDestroy } of targetMap.values()) {
        const cell = this.board[r][c];
        if (!cell) continue;

        if (!forceDestroy && cell.hp > 1) {
          cell.hp -= 1;
          if (cell.special === 'ice') cell.special = null;
          fx.thawedCells.push({ r, c, color: cell.color, special: cell.special });
          continue;
        }

        colorHistogram[cell.color] = (colorHistogram[cell.color] || 0) + 1;
        if (cell.special === 'gold') goldCount++;
        if (cell.special === 'rainbow') rainbowCount++;

        fx.clearedCells.push({ r, c, color: cell.color, special: cell.special });
        this.board[r][c] = null;
      }

      // Step-by-step Cascade Scoring
      const interestRelic = getRelicCount(this.relics, 'interest_engine');
      const interestFlat =
        interestRelic > 0 ? Math.min(10, Math.floor(this.runGold / 10)) * 25 * interestRelic : 0;
      const baseLineScore = linesCount * 100 + (linesCount > 1 ? linesCount * linesCount * 45 : 0) + interestFlat;

      let running = baseLineScore * this.getBaseMultiplier();
      fx.scoreSteps.push({
        source: 'base',
        label: linesCount > 1 ? `${linesCount}줄 동시` : '라인 클리어',
        op: '+',
        value: Math.round(running),
      });

      if (interestFlat > 0) {
        fx.triggeredRelics.push('interest_engine');
      }

      const comboCatalyst = getRelicCount(this.relics, 'combo_catalyst');
      const pactCombo = this.activePact?.comboBoost || 0;
      const comboMult = 1 + (this.combo - 1) * (0.35 + comboCatalyst * 0.4 + pactCombo);
      if (this.combo >= 2) {
        running *= comboMult;
        if (comboCatalyst > 0) fx.triggeredRelics.push('combo_catalyst');
        fx.scoreSteps.push({
          source: 'combo',
          relicId: comboCatalyst > 0 ? 'combo_catalyst' : null,
          label: `COMBO x${this.combo}`,
          op: '×',
          value: Number(comboMult.toFixed(2)),
        });
      }

      const multiNova = getRelicCount(this.relics, 'multi_nova');
      if (linesCount >= 2 && multiNova > 0) {
        const multiMult = Math.pow(1.5, multiNova);
        running *= multiMult;
        fx.triggeredRelics.push('multi_nova');
        fx.scoreSteps.push({
          source: 'relic',
          relicId: 'multi_nova',
          label: '멀티 노바',
          op: '×',
          value: Number(multiMult.toFixed(2)),
        });
      }

      const glassPrism = getRelicCount(this.relics, 'glass_prism');
      if (glassPrism > 0) {
        running *= 1.75;
        fx.triggeredRelics.push('glass_prism');
        fx.scoreSteps.push({
          source: 'relic',
          relicId: 'glass_prism',
          label: '유리 대포',
          op: '×',
          value: 1.75,
        });
      }

      const feverOverdrive = getRelicCount(this.relics, 'fever_overdrive');
      if (wasFever) {
        const feverMult = feverOverdrive > 0 ? 2.5 : 2.0;
        running *= feverMult;
        if (feverOverdrive > 0) fx.triggeredRelics.push('fever_overdrive');
        fx.scoreSteps.push({
          source: 'fever',
          relicId: feverOverdrive > 0 ? 'fever_overdrive' : null,
          label: 'FEVER',
          op: '×',
          value: feverMult,
        });
        if (hasSyn('overheat_engine')) {
          running *= 1.3;
          this.comboGrace = this.getMaxComboGrace();
          fx.triggeredSynergies.push('overheat_engine');
          fx.scoreSteps.push({ source: 'synergy', label: '과열 엔진', op: '×', value: 1.3 });
        }
      }

      if (rainbowCount > 0) {
        const rainbowMult = Math.pow(2, rainbowCount);
        running *= rainbowMult;
        fx.rainbowTriggered = true;
        if (getRelicCount(this.relics, 'rainbow_prism') > 0) {
          fx.triggeredRelics.push('rainbow_prism');
        }
        fx.scoreSteps.push({ source: 'rainbow', label: '레인보우', op: '×', value: rainbowMult });
      }

      let remainingBlocks = 0;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (this.board[r][c]) remainingBlocks++;
        }
      }
      const emptyRatio = 1 - remainingBlocks / (BOARD_SIZE * BOARD_SIZE);
      if (sweeperCount > 0 && emptyRatio > 0.25) {
        const sweeperMult = 1 + emptyRatio * 0.35 * sweeperCount;
        running *= sweeperMult;
        fx.triggeredRelics.push('board_sweeper');
        fx.scoreSteps.push({
          source: 'relic',
          relicId: 'board_sweeper',
          label: '스위퍼',
          op: '×',
          value: Number(sweeperMult.toFixed(2)),
        });
      }

      if (hasSyn('tesla_bomber') && isCrossClear) {
        running *= 1.35;
        fx.triggeredSynergies.push('tesla_bomber');
        fx.scoreSteps.push({ source: 'synergy', label: '테슬라 폭격수', op: '×', value: 1.35 });
      }
      if (hasSyn('precision_nova') && linesCount >= 2) {
        running *= 1.25;
        fx.triggeredSynergies.push('precision_nova');
        fx.scoreSteps.push({ source: 'synergy', label: '정밀 노바', op: '×', value: 1.25 });
      }
      if (hasSyn('high_roller') && this.runGold >= 40 && this.combo >= 3) {
        running *= 1.45;
        fx.triggeredSynergies.push('high_roller');
        fx.scoreSteps.push({ source: 'synergy', label: '하이 롤러', op: '×', value: 1.45 });
      }

      let clearPoints = Math.round(running);

      const extraCells = Math.max(0, fx.clearedCells.length - linesCount * BOARD_SIZE);
      if (extraCells > 0) clearPoints += extraCells * 25;

      const midasCount = getRelicCount(this.relics, 'golden_touch');
      if (goldCount > 0) {
        const goldPts = goldCount * (80 + midasCount * 120);
        clearPoints += goldPts;
        fx.coinsGained += goldCount * (2 + midasCount * 3);
        if (midasCount > 0) fx.triggeredRelics.push('golden_touch');
        fx.scoreSteps.push({ source: 'gold', label: '황금 보너스', op: '+', value: goldPts });
      }

      if (hasSyn('prism_tycoon') && (goldCount > 0 || rainbowCount > 0)) {
        clearPoints += 250;
        fx.coinsGained += 5;
        fx.triggeredSynergies.push('prism_tycoon');
        fx.scoreSteps.push({ source: 'synergy', label: '프리즘 재벌', op: '+', value: 250 });
      }

      const resonanceCount = getRelicCount(this.relics, 'color_resonance');
      if (resonanceCount > 0) {
        const maxSameColor = Math.max(0, ...Object.values(colorHistogram));
        if (maxSameColor >= 4) {
          const resPts = 200 * resonanceCount;
          clearPoints += resPts;
          fx.resonanceTriggered = true;
          fx.triggeredRelics.push('color_resonance');
          fx.scoreSteps.push({
            source: 'relic',
            relicId: 'color_resonance',
            label: '색채 공명',
            op: '+',
            value: resPts,
          });
        }
      }

      if (remainingBlocks === 0) {
        const acPts = Math.round(800 * this.getBaseMultiplier());
        clearPoints += acPts;
        fx.allClear = true;
        fx.coinsGained += 10;
        fx.scoreSteps.push({ source: 'allclear', label: 'ALL CLEAR', op: '+', value: acPts });
      }

      if (linesCount >= 2) fx.coinsGained += linesCount * 2;
      if (this.combo >= 3) fx.coinsGained += 2;

      fx.clearPoints = clearPoints;
      fx.totalPoints = placementPoints + clearPoints;
      fx.scoreCenter = this._computeCenter(fx.clearedCells);

      if (fx.totalPoints > this.bestSingleBlast) {
        this.bestSingleBlast = fx.totalPoints;
      }

      const feverChargeBonus =
        1 + (this.metaUpgrades.feverLevel || 0) * 0.12 + feverOverdrive * 0.45;
      if (!wasFever) {
        this.feverGauge = Math.min(
          100,
          this.feverGauge + Math.round((linesCount * 18 + this.combo * 6) * feverChargeBonus)
        );
        if (this.feverGauge >= 100) {
          this.feverGauge = 0;
          this.feverTurns = 5;
          fx.feverTriggered = true;
          fx.feverActive = true;
        }
      }

      const bombCore = getRelicCount(this.relics, 'prism_bomb');
      if (bombCore > 0) {
        this.clearsTowardBomb += linesCount;
        const threshold = bombCore >= 2 ? 3 : 4;
        if (this.clearsTowardBomb >= threshold) {
          this.clearsTowardBomb -= threshold;
          this.nextTrayHasBomb = true;
          fx.triggeredRelics.push('prism_bomb');
        }
      }

      this.turnTimeline.push(
        fx.allClear ? 'A' : fx.bombCenters.length > 0 ? 'B' : linesCount >= 2 ? 'M' : wasFever ? 'F' : 'C'
      );
    } else {
      this.nonClearStreak += 1;
      if (this.comboGrace > 0) {
        this.comboGrace -= 1;
        if (this.comboGrace === 0) {
          this.combo = 0;
        }
      }
      if (this.hasMutator('tighter_grace') && this.nonClearStreak >= 2) {
        this.feverGauge = Math.max(0, this.feverGauge - 15);
      }
      fx.combo = this.combo;
      fx.comboGrace = this.comboGrace;
      this.turnTimeline.push('.');
    }

    const scaledCoins = Math.round(fx.coinsGained * this.getCoinMultiplier());
    fx.coinsGained = scaledCoins;
    this.score += fx.totalPoints;
    this.stageScore += fx.totalPoints;
    this.coinsEarned += scaledCoins;
    this.runGold += scaledCoins;

    // Active Turn-Reactive Boss Mechanics + Frostbite Mutator tick
    if (this.mode === 'adventure' && this.stageConfig?.boss && this.stageScore < this.stageConfig.targetScore) {
      this._applyBossTurnTick(fx);
    }
    if (this.hasMutator('frostbite_board') && this.stageTurnsPlayed % 4 === 0 && this.stageScore < (this.stageConfig?.targetScore || Infinity)) {
      this._applyFrostbiteMutatorTick(fx);
    }

    // Record 5-turn Ghost Pace Checkpoints for Rival challenges
    if (this.turnsPlayed % 5 === 0) {
      this.paceCheckpoints.push(this.score);
    }

    fx.triggeredRelics = [...new Set(fx.triggeredRelics)];

    // Check Stage Clear
    if (this._checkAdventureStageClear(fx)) {
      return fx;
    }

    if (this.tray.every((p) => p.used)) {
      this._refillTray();
    }

    // Check Out of Turns + Overdraft Core relic auto-save!
    if (this.turnsLeft !== null && this.turnsLeft <= 0) {
      if (
        this.mode === 'adventure' &&
        !this.overdraftUsedStage &&
        getRelicCount(this.relics, 'overdraft_core') > 0 &&
        this.runGold >= 25
      ) {
        this.overdraftUsedStage = true;
        this.runGold -= 25;
        this.turnsLeft += 4;
        fx.overdraftTriggered = true;
        fx.triggeredRelics.push('overdraft_core');
      } else if (this.mode === 'daily') {
        const dailyBonus = 30 + Math.floor(this.score / 250);
        this.coinsEarned += dailyBonus;
        fx.coinsGained += dailyBonus;
        this.status = 'gameover';
        this.gameOverReason = 'daily_complete';
        fx.gameOver = true;
        fx.gameOverReason = 'daily_complete';
        return fx;
      } else {
        this.status = 'gameover';
        this.gameOverReason = 'out_of_turns';
        fx.gameOver = true;
        fx.gameOverReason = 'out_of_turns';
        return fx;
      }
    }

    if (!this.hasAnyValidMove()) {
      if (this.lastStandCharges > 0) {
        this.lastStandCharges -= 1;
        fx.lastStandTriggered = true;
        fx.triggeredRelics.push('last_stand');
        for (let r = 2; r <= 5; r++) {
          for (let c = 2; c <= 5; c++) {
            if (this.board[r][c]) {
              fx.clearedCells.push({ r, c, color: this.board[r][c].color, special: 'last_stand' });
              this.board[r][c] = null;
            }
          }
        }
        if (!this.hasAnyValidMove()) {
          this.status = 'gameover';
          this.gameOverReason = 'no_moves';
          fx.gameOver = true;
          fx.gameOverReason = 'no_moves';
        }
      } else {
        this.status = 'gameover';
        this.gameOverReason = 'no_moves';
        fx.gameOver = true;
        fx.gameOverReason = 'no_moves';
      }
    }

    return fx;
  }

  _applyFrostbiteMutatorTick(fx) {
    let iceCount = 0;
    const normals = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = this.board[r][c];
        if (!cell) continue;
        if (cell.special === 'ice') iceCount++;
        else if (cell.special === null) normals.push({ r, c });
      }
    }
    if (iceCount < 8 && normals.length > 0) {
      const pick = this.rng.pick(normals);
      this.board[pick.r][pick.c].special = 'ice';
      this.board[pick.r][pick.c].hp = 2;
      if (!fx.bossAction) fx.bossAction = '서리 침식 변형자: 블록 1칸이 동결되었습니다!';
    }
  }

  _applyBossTurnTick(fx) {
    const bossId = this.stageConfig.boss.id;
    const tickMod =
      (getDifficultyPreset(this.difficulty).blast.bossTickDelta || 0) +
      (this.hasMutator('boss_overclock') ? -1 : 0);

    const frostPeriod = Math.max(2, 5 + tickMod);
    const vortexPeriod = Math.max(2, 4 + tickMod);
    const overclockPeriod = Math.max(2, 3 + tickMod);

    if (bossId === 'frost_lock' && this.stageTurnsPlayed % frostPeriod === 0) {
      let iceCount = 0;
      const normalCells = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const cell = this.board[r][c];
          if (!cell) continue;
          if (cell.special === 'ice') iceCount++;
          else if (cell.special === null) normalCells.push({ r, c });
        }
      }
      if (iceCount < 6 && normalCells.length > 0) {
        const pick = this.rng.pick(normalCells);
        this.board[pick.r][pick.c].special = 'ice';
        this.board[pick.r][pick.c].hp = 2;
        fx.bossAction = '서리 보스가 블록 1칸을 동결했습니다!';
      }
    } else if (bossId === 'obsidian_pillars' && this.nonClearStreak >= 2) {
      this.nonClearStreak = 0;
      let stoneCount = 0;
      const openInner = [];
      for (let r = 1; r < BOARD_SIZE - 1; r++) {
        for (let c = 1; c < BOARD_SIZE - 1; c++) {
          const cell = this.board[r][c];
          if (cell?.special === 'stone') stoneCount++;
          else if (!cell) openInner.push({ r, c });
        }
      }
      if (stoneCount < 6 && openInner.length > 0) {
        const pick = this.rng.pick(openInner);
        this.board[pick.r][pick.c] = { color: 'violet', special: 'stone', hp: 2 };
        fx.bossAction = '흑요석 기둥 1개가 보드에 낙하했습니다!';
      }
    } else if (bossId === 'prism_vortex' && this.stageTurnsPlayed % vortexPeriod === 0) {
      // Gravity pulls all blocks downward cleanly!
      let moved = false;
      for (let c = 0; c < BOARD_SIZE; c++) {
        let writeRow = BOARD_SIZE - 1;
        for (let r = BOARD_SIZE - 1; r >= 0; r--) {
          if (this.board[r][c]) {
            if (r !== writeRow) {
              this.board[writeRow][c] = this.board[r][c];
              this.board[r][c] = null;
              moved = true;
            }
            writeRow--;
          }
        }
      }
      if (moved) {
        // Auto-clear any rows completed by gravity!
        let gravityCleared = 0;
        for (let r = 0; r < BOARD_SIZE; r++) {
          if (this.board[r].every((cell) => cell !== null)) {
            gravityCleared++;
            for (let c = 0; c < BOARD_SIZE; c++) {
              fx.clearedCells.push({ r, c, color: this.board[r][c].color, special: this.board[r][c].special });
              this.board[r][c] = null;
            }
          }
        }
        if (gravityCleared > 0) {
          const bonus = Math.round(gravityCleared * 180 * this.getBaseMultiplier());
          this.score += bonus;
          this.stageScore += bonus;
          fx.totalPoints += bonus;
          fx.bossAction = `중력 압축! ${gravityCleared}줄 자동 연쇄 (+${bonus})`;
        } else {
          fx.bossAction = '중력 소용돌이 발동! 블록이 아래로 압축되었습니다';
        }
      }
    } else if (bossId === 'overclock_quota' && this.stageTurnsPlayed % overclockPeriod === 0) {
      const normals = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (this.board[r][c] && this.board[r][c].special === null) {
            normals.push({ r, c });
          }
        }
      }
      if (normals.length > 0) {
        const pick = this.rng.pick(normals);
        this.board[pick.r][pick.c].special = 'gold';
        fx.bossAction = '하이퍼 코어가 블록 1개를 황금으로 변환했습니다!';
      }
    }
  }

  _checkAdventureStageClear(fx) {
    if (this.mode !== 'adventure' || !this.stageConfig) return false;
    if (this.stageScore < this.stageConfig.targetScore) return false;

    const overkillRatio = this.stageScore / this.stageConfig.targetScore;
    fx.overkill = overkillRatio >= 1.35;

    // Run Gold Interest (+2G per 10G held, capped at +10G)
    const interest = Math.min(10, Math.floor(this.runGold / 10) * 2);
    this.lastInterestEarned = interest;

    const turnBonusCoins = Math.floor((this.turnsLeft || 0) * 1.5);
    const overkillCoins = fx.overkill ? 15 : 0;
    const stageCoins = Math.round(
      (this.stageConfig.coinReward + turnBonusCoins + overkillCoins + interest) * this.getCoinMultiplier()
    );

    this.coinsEarned += stageCoins;
    this.runGold += stageCoins;
    fx.coinsGained += stageCoins;
    fx.stageCleared = true;

    // Grant Pact completion tool rewards!
    if (this.activePact?.grantTools) {
      this.tools.hammer += this.activePact.grantTools.hammer || 0;
      this.tools.bomb += this.activePact.grantTools.bomb || 0;
    }
    if (this.activePact?.boostNextDraft) {
      this.nextDraftBoosted = true;
    }

    if (this.stage % 2 === 0) {
      this.tools.hammer += 1;
    }

    const boostDraft = fx.overkill || this.nextDraftBoosted;
    this.nextDraftBoosted = false;

    this.draftRerollCost = 15;
    this.bazaarBought = [];
    this.pendingDraft = rollRelicChoices(this.relics, this.rng, 3, boostDraft);
    this.pendingPactChoices = this.rng.shuffle(PRISM_PACTS).slice(0, 2);
    this.selectedNextPactId = null;
    this.status = 'drafting';
    return true;
  }

  // --- Mid-Run Prism Bazaar Methods ---
  rerollDraft() {
    if (this.status !== 'drafting') return { ok: false };
    if (this.runGold < this.draftRerollCost) return { ok: false, reason: 'gold' };
    this.runGold -= this.draftRerollCost;
    this.draftRerollCost += 5;
    this.pendingDraft = rollRelicChoices(this.relics, this.rng, 3, false);
    return { ok: true, choices: this.pendingDraft, nextCost: this.draftRerollCost };
  }

  buyBazaarItem(itemId) {
    if (this.status !== 'drafting') return { ok: false };
    const item = BAZAAR_ITEMS.find((x) => x.id === itemId);
    if (!item) return { ok: false };
    if (this.bazaarBought.includes(itemId)) return { ok: false, reason: 'bought' };
    if (this.runGold < item.cost) return { ok: false, reason: 'gold' };

    this.runGold -= item.cost;
    this.bazaarBought.push(itemId);
    if (itemId === 'hammer') this.tools.hammer += 1;
    else if (itemId === 'reroll') this.tools.reroll += 1;
    else if (itemId === 'bomb') this.tools.bomb += 1;
    else if (itemId === 'fever_boost') this.pendingFeverBoost = true;
    return { ok: true, item };
  }

  selectNextPact(pactId) {
    if (this.status !== 'drafting') return false;
    if (pactId === null || this.selectedNextPactId === pactId) {
      this.selectedNextPactId = null;
      return true;
    }
    if (!PACT_BY_ID[pactId]) return false;
    this.selectedNextPactId = pactId;
    return true;
  }

  // --- 1-Per-Run Second-Chance Revive ---
  canRevive() {
    const diffBlast = getDifficultyPreset(this.difficulty).blast;
    if (diffBlast.allowRevive === false) return false;
    return (
      this.status === 'gameover' &&
      !this.revivedUsed &&
      this.gameOverReason !== 'daily_complete'
    );
  }

  reviveRun() {
    if (!this.canRevive()) return { ok: false };
    this.revivedUsed = true;
    const clearedCells = [];

    if (this.gameOverReason === 'out_of_turns') {
      this.turnsLeft = (this.turnsLeft || 0) + 5;
    } else {
      // Clear center 4x4 + refill fresh tray!
      for (let r = 2; r <= 5; r++) {
        for (let c = 2; c <= 5; c++) {
          if (this.board[r][c]) {
            clearedCells.push({ r, c, color: this.board[r][c].color, special: 'revive' });
            this.board[r][c] = null;
          }
        }
      }
      this._refillTray();
    }

    this.status = 'playing';
    this.gameOverReason = null;
    return { ok: true, clearedCells };
  }

  hasAnyValidMove() {
    for (const piece of this.tray) {
      if (!piece.used && canPlacePieceAnywhere(this.board, piece.cells)) {
        return true;
      }
    }
    if (
      this.vaultPiece &&
      !this.isVaultSealed() &&
      canPlacePieceAnywhere(this.board, this.vaultPiece.cells)
    ) {
      return true;
    }
    return false;
  }

  selectRelic(relicId) {
    if (this.status !== 'drafting') return false;
    const valid = this.pendingDraft?.some((r) => r.id === relicId);
    if (!valid || !RELIC_BY_ID[relicId]) return false;

    const prevSyns = new Set(this.getActiveSynergies().map((s) => s.id));
    this.relics.push(relicId);
    if (relicId === 'last_stand') {
      this.lastStandCharges += 1;
    }
    const newSyns = this.getActiveSynergies().filter((s) => !prevSyns.has(s.id));
    this._setupAdventureStage(this.stage + 1, true, false);
    return { ok: true, unlockedSynergies: newSyns };
  }

  skipDraft() {
    if (this.status !== 'drafting') return false;
    this.coinsEarned += 20;
    this.runGold += 20;
    this._setupAdventureStage(this.stage + 1, true, false);
    return true;
  }

  useReroll() {
    if (this.status !== 'playing' || this.tools.reroll <= 0) return { ok: false };
    this.tools.reroll -= 1;
    const { goldRate, rainbowRate, tinyBias } = this._getRates();
    const fresh = generateSmartTray(this.board, this.rng, {
      goldRate,
      rainbowRate,
      tinyBias: tinyBias + 0.5,
      difficulty: this.stage,
    });
    this.tray = this.tray.map((p, idx) => (p.used ? p : fresh[idx]));
    return { ok: true, tray: this.tray };
  }

  useHammer(row, col) {
    if (this.status !== 'playing' || this.tools.hammer <= 0) return { ok: false };
    if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return { ok: false };
    const cell = this.board[row][col];
    if (!cell) return { ok: false };

    this.tools.hammer -= 1;
    this.board[row][col] = null;
    const pts = Math.round(35 * this.getBaseMultiplier());
    this.score += pts;
    this.stageScore += pts;

    const res = {
      ok: true,
      clearedCells: [{ r: row, c: col, color: cell.color, special: cell.special }],
      points: pts,
      coinsGained: 0,
      stageCleared: false,
      overkill: false,
    };
    this._checkAdventureStageClear(res);
    return res;
  }

  useBomb(row, col) {
    if (this.status !== 'playing' || this.tools.bomb <= 0) return { ok: false };
    if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return { ok: false };

    const clearedCells = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && this.board[r][c]) {
          clearedCells.push({
            r,
            c,
            color: this.board[r][c].color,
            special: this.board[r][c].special,
          });
          this.board[r][c] = null;
        }
      }
    }
    if (clearedCells.length === 0) return { ok: false };

    this.tools.bomb -= 1;
    const pts = Math.round(clearedCells.length * 40 * this.getBaseMultiplier());
    this.score += pts;
    this.stageScore += pts;

    const res = {
      ok: true,
      center: { r: row, c: col },
      clearedCells,
      points: pts,
      coinsGained: 0,
      stageCleared: false,
      overkill: false,
    };
    this._checkAdventureStageClear(res);
    return res;
  }

  _computeCenter(cells) {
    if (!cells || cells.length === 0) return { r: 3.5, c: 3.5 };
    let sr = 0;
    let sc = 0;
    for (const cell of cells) {
      sr += cell.r;
      sc += cell.c;
    }
    return { r: sr / cells.length, c: sc / cells.length };
  }

  serialize() {
    return {
      version: 4,
      mode: this.mode,
      dateKey: this.dateKey,
      initialSeed: this.initialSeed,
      difficulty: this.difficulty,
      mutators: this.mutators.slice(),
      globalBonus: this.globalBonus,
      rival: this.rival,
      rngState: this.rng.getState(),
      metaUpgrades: this.metaUpgrades,
      board: cloneBoard(this.board),
      score: this.score,
      stage: this.stage,
      stageScore: this.stageScore,
      stageConfig: this.stageConfig,
      turnsLeft: this.turnsLeft,
      turnsPlayed: this.turnsPlayed,
      stageTurnsPlayed: this.stageTurnsPlayed,
      nonClearStreak: this.nonClearStreak,
      totalLinesCleared: this.totalLinesCleared,
      maxCombo: this.maxCombo,
      bestSingleBlast: this.bestSingleBlast,
      coinsEarned: this.coinsEarned,
      runGold: this.runGold,
      lastInterestEarned: this.lastInterestEarned,
      turnTimeline: this.turnTimeline.slice(-48),
      paceCheckpoints: this.paceCheckpoints.slice(-12),
      combo: this.combo,
      comboGrace: this.comboGrace,
      feverGauge: this.feverGauge,
      feverTurns: this.feverTurns,
      pendingFeverBoost: this.pendingFeverBoost,
      relics: this.relics.slice(),
      pendingDraft: this.pendingDraft ? this.pendingDraft.map((r) => r.id) : null,
      pendingPactChoices: this.pendingPactChoices ? this.pendingPactChoices.map((p) => p.id) : [],
      selectedNextPactId: this.selectedNextPactId,
      activePact: this.activePact,
      draftRerollCost: this.draftRerollCost,
      bazaarBought: this.bazaarBought.slice(),
      lastStandCharges: this.lastStandCharges,
      overdraftUsedStage: this.overdraftUsedStage,
      clearsTowardBomb: this.clearsTowardBomb,
      nextTrayHasBomb: this.nextTrayHasBomb,
      nextDraftBoosted: this.nextDraftBoosted,
      vaultPiece: this.vaultPiece ? JSON.parse(JSON.stringify(this.vaultPiece)) : null,
      vaultUsedThisTurn: this.vaultUsedThisTurn,
      revivedUsed: this.revivedUsed,
      tools: { ...this.tools },
      status: this.status,
      gameOverReason: this.gameOverReason,
      tray: JSON.parse(JSON.stringify(this.tray)),
    };
  }

  _hydrate(s) {
    this.mode = s.mode;
    this.dateKey = s.dateKey;
    this.initialSeed = s.initialSeed;
    this.difficulty = s.difficulty || 'standard';
    this.mutators = (s.mutators || []).slice();
    this.globalBonus = { scoreMult: 1, coinMult: 1, ...(s.globalBonus || {}) };
    this.rival = s.rival || null;
    this.rng.setState(s.rngState);
    this.metaUpgrades = { ...this.metaUpgrades, ...(s.metaUpgrades || {}) };
    this.board = cloneBoard(s.board);
    this.score = s.score;
    this.stage = s.stage;
    this.stageScore = s.stageScore;
    this.stageConfig = s.stageConfig;
    this.turnsLeft = s.turnsLeft;
    this.turnsPlayed = s.turnsPlayed;
    this.stageTurnsPlayed = s.stageTurnsPlayed || 0;
    this.nonClearStreak = s.nonClearStreak || 0;
    this.totalLinesCleared = s.totalLinesCleared;
    this.maxCombo = s.maxCombo;
    this.bestSingleBlast = s.bestSingleBlast || 0;
    this.coinsEarned = s.coinsEarned;
    this.runGold = s.runGold ?? 20;
    this.lastInterestEarned = s.lastInterestEarned || 0;
    this.turnTimeline = (s.turnTimeline || []).slice();
    this.paceCheckpoints = (s.paceCheckpoints || []).slice();
    this.combo = s.combo;
    this.comboGrace = s.comboGrace;
    this.feverGauge = s.feverGauge;
    this.feverTurns = s.feverTurns;
    this.pendingFeverBoost = Boolean(s.pendingFeverBoost);
    this.relics = (s.relics || []).slice();
    this.pendingDraft = s.pendingDraft
      ? s.pendingDraft.map((id) => RELIC_BY_ID[id]).filter(Boolean)
      : null;
    this.pendingPactChoices = (s.pendingPactChoices || [])
      .map((id) => PACT_BY_ID[id])
      .filter(Boolean);
    this.selectedNextPactId = s.selectedNextPactId || null;
    this.activePact = s.activePact || null;
    this.draftRerollCost = s.draftRerollCost || 15;
    this.bazaarBought = (s.bazaarBought || []).slice();
    this.lastStandCharges = s.lastStandCharges || 0;
    this.overdraftUsedStage = Boolean(s.overdraftUsedStage);
    this.clearsTowardBomb = s.clearsTowardBomb || 0;
    this.nextTrayHasBomb = Boolean(s.nextTrayHasBomb);
    this.nextDraftBoosted = Boolean(s.nextDraftBoosted);
    this.vaultPiece = s.vaultPiece || null;
    this.vaultUsedThisTurn = Boolean(s.vaultUsedThisTurn);
    this.revivedUsed = Boolean(s.revivedUsed);
    this.tools = { ...s.tools };
    this.status = s.status;
    this.gameOverReason = s.gameOverReason || null;
    this.tray = s.tray || [];
  }
}
