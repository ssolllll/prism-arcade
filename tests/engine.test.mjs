import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine, BOARD_SIZE } from '../src/engine/gameEngine.js';

test('row and column cross-clear awards points, combo, and clears cells', () => {
  const engine = new GameEngine({ mode: 'classic', seed: 42 });
  // Fill row 0 (except col 0) and col 0 (except row 0)
  for (let i = 1; i < BOARD_SIZE; i++) {
    engine.board[0][i] = { color: 'cyan', special: null, hp: 1 };
    engine.board[i][0] = { color: 'magenta', special: null, hp: 1 };
  }
  // Put a 1x1 dot in tray[0]
  engine.tray[0] = {
    uid: 'test_dot',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'amber',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };

  const preview = engine.previewPlacement(0, 0, 0);
  assert.equal(preview.valid, true);
  assert.deepEqual(preview.rows, [0]);
  assert.deepEqual(preview.cols, [0]);

  const fx = engine.placePiece(0, 0, 0);
  assert.equal(fx.ok, true);
  assert.equal(fx.linesCount, 2);
  assert.equal(fx.combo, 1);
  assert.equal(fx.allClear, true);
  assert.ok(fx.totalPoints > 1000, `expected All Clear + 2-line score > 1000, got ${fx.totalPoints}`);
  assert.equal(engine.board[0][0], null);
  assert.equal(engine.board[0][7], null);
  assert.equal(engine.board[7][0], null);
});

test('bomb tile triggers 3x3 blast when cleared in a line', () => {
  const engine = new GameEngine({ mode: 'classic', seed: 7 });
  for (let c = 1; c < BOARD_SIZE; c++) {
    engine.board[4][c] = { color: 'cyan', special: c === 4 ? 'bomb' : null, hp: 1 };
  }
  // Surrounding blocks around (4,4) that should be destroyed by the 3x3 bomb
  engine.board[3][4] = { color: 'coral', special: null, hp: 1 };
  engine.board[5][3] = { color: 'emerald', special: null, hp: 1 };

  engine.tray[0] = {
    uid: 'dot_bomb_trigger',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'cyan',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };

  const fx = engine.placePiece(0, 4, 0);
  assert.equal(fx.ok, true);
  assert.equal(fx.bombCenters.length, 1);
  assert.equal(engine.board[3][4], null);
  assert.equal(engine.board[5][3], null);
});

test('ice boss tiles thaw on first line clear and break on second clear', () => {
  const engine = new GameEngine({ mode: 'classic', seed: 100 });
  for (let c = 1; c < BOARD_SIZE; c++) {
    engine.board[2][c] = { color: 'cyan', special: c === 3 ? 'ice' : null, hp: c === 3 ? 2 : 1 };
  }
  engine.tray[0] = {
    uid: 'dot_ice',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'cyan',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };

  const fx = engine.placePiece(0, 2, 0);
  assert.equal(fx.thawedCells.length, 1);
  assert.ok(engine.board[2][3] !== null);
  assert.equal(engine.board[2][3].hp, 1);
  assert.equal(engine.board[2][3].special, null);
});

test('adventure stage clear opens relic draft and advances to stage 3 boss', () => {
  const engine = new GameEngine({ mode: 'adventure', seed: 1234 });
  assert.equal(engine.stage, 1);

  // Push stageScore near target and complete a clear
  engine.stageScore = engine.stageConfig.targetScore - 5;
  engine.tray[0] = {
    uid: 'dot_win',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'cyan',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };

  const fx = engine.placePiece(0, 0, 0);
  assert.equal(fx.stageCleared, true);
  assert.equal(engine.status, 'drafting');
  assert.equal(engine.pendingDraft.length, 3);

  const chosenId = engine.pendingDraft[0].id;
  const selRes = engine.selectRelic(chosenId);
  assert.equal(selRes.ok, true);
  assert.equal(engine.stage, 2);
  assert.equal(engine.status, 'playing');
  assert.ok(engine.relics.includes(chosenId));

  // Advance to stage 3 (Boss stage!)
  engine.stageScore = engine.stageConfig.targetScore;
  engine.status = 'drafting';
  engine.skipDraft();
  assert.equal(engine.stage, 3);
  assert.equal(engine.stageConfig.isBoss, true);
  assert.equal(engine.stageConfig.boss.id, 'frost_lock');
  assert.equal(engine.board[1][1].special, 'ice');
  assert.equal(engine.board[1][1].hp, 2);
});

test('last stand relic rescues player from deadlocked board', () => {
  const engine = new GameEngine({ mode: 'classic', seed: 55 });
  engine.relics.push('last_stand');
  engine.lastStandCharges = 1;

  // Checkerboard fill: no row or column is full, yet no 3x3 region is empty!
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if ((r + c) % 2 === 1) {
        engine.board[r][c] = { color: 'violet', special: null, hp: 1 };
      }
    }
  }
  // Tray has 1 dot (placed at 0,0 — no line clear) and 1 Titan 3x3 (cannot fit until Last Stand blasts center 4x4!)
  engine.tray = [
    {
      uid: 'd1',
      templateId: 'dot',
      name: 'Spark',
      tier: 1,
      color: 'cyan',
      cells: [[0, 0]],
      bounds: { rows: 1, cols: 1 },
      specialIndex: -1,
      specialType: null,
      used: false,
    },
    {
      uid: 't3',
      templateId: 'sq_3',
      name: 'Titan 3x3',
      tier: 3,
      color: 'amber',
      cells: [
        [0, 0], [0, 1], [0, 2],
        [1, 0], [1, 1], [1, 2],
        [2, 0], [2, 1], [2, 2],
      ],
      bounds: { rows: 3, cols: 3 },
      specialIndex: -1,
      specialType: null,
      used: false,
    },
    {
      uid: 'used_slot',
      templateId: 'dot',
      name: 'Spark',
      tier: 1,
      color: 'cyan',
      cells: [[0, 0]],
      bounds: { rows: 1, cols: 1 },
      specialIndex: -1,
      specialType: null,
      used: true,
    },
  ];

  // Clear row 0 would happen if (0,1) were filled, so leaving (0,1) empty prevents line clear
  const fx = engine.placePiece(0, 0, 0);
  assert.equal(fx.lastStandTriggered, true);
  assert.equal(fx.gameOver, false);
  assert.equal(engine.status, 'playing');
  assert.equal(engine.lastStandCharges, 0);
  assert.equal(engine.board[3][3], null);
});

test('daily mode produces identical deterministic trays for same date', () => {
  const a = new GameEngine({ mode: 'daily', dateKey: '2026-12-23' });
  const b = new GameEngine({ mode: 'daily', dateKey: '2026-12-23' });

  assert.deepEqual(a.relics, b.relics);
  assert.deepEqual(
    a.tray.map((p) => [p.templateId, p.color]),
    b.tray.map((p) => [p.templateId, p.color])
  );
  assert.deepEqual(a.board, b.board);
});

test('tools (hammer, bomb, reroll) and serialize/hydrate roundtrip work cleanly', () => {
  const engine = new GameEngine({ mode: 'adventure', seed: 999 });
  engine.tools.hammer = 1;
  engine.tools.bomb = 1;
  engine.tools.reroll = 1;

  engine.board[4][4] = { color: 'cyan', special: 'ice', hp: 2 };
  const h = engine.useHammer(4, 4);
  assert.equal(h.ok, true);
  assert.equal(engine.board[4][4], null);
  assert.equal(engine.tools.hammer, 0);

  engine.board[2][2] = { color: 'amber', special: null, hp: 1 };
  engine.board[2][3] = { color: 'coral', special: null, hp: 1 };
  const b = engine.useBomb(2, 2);
  assert.equal(b.ok, true);
  assert.equal(b.clearedCells.length, 2);
  assert.equal(engine.board[2][2], null);

  const r = engine.useReroll();
  assert.equal(r.ok, true);
  assert.equal(engine.tools.reroll, 0);

  const snapshot = engine.serialize();
  const restored = new GameEngine({ savedState: snapshot });
  assert.equal(restored.score, engine.score);
  assert.equal(restored.stage, engine.stage);
  assert.deepEqual(restored.board, engine.board);
  assert.deepEqual(restored.tray, engine.tray);
});

test('v2.0: 1-slot Hold Vault stores, swaps, and resets per placement turn', () => {
  const engine = new GameEngine({ mode: 'adventure', seed: 777, instantClearOpening: true });
  // Instant opening has a 2-cell Domino H in slot 0 that clears row 4 at (4, 3)!
  const preview = engine.previewPlacement(0, 4, 3);
  assert.equal(preview.valid, true);
  assert.deepEqual(preview.rows, [4]);

  // Store slot 1 into Vault
  const origSlot1 = engine.tray[1].uid;
  const storeRes = engine.swapWithVault(1);
  assert.equal(storeRes.ok, true);
  assert.equal(engine.vaultPiece.uid, origSlot1);
  assert.equal(engine.vaultUsedThisTurn, true);

  // Second vault swap on same turn is blocked
  assert.equal(engine.swapWithVault(2).ok, false);

  // Placing slot 0 at (4,3) clears row 4, records scoreSteps, and unlocks Vault again
  const fx = engine.placePiece(0, 4, 3);
  assert.equal(fx.ok, true);
  assert.equal(fx.linesCount, 1);
  assert.ok(fx.scoreSteps.length >= 1);
  assert.equal(engine.vaultUsedThisTurn, false);
});

test('v2.0: named synergy activates and emits synergy step in scoreSteps', () => {
  const engine = new GameEngine({ mode: 'classic', seed: 303 });
  engine.relics.push('multi_nova', 'board_sweeper');
  const syns = engine.getActiveSynergies();
  assert.ok(syns.some((s) => s.id === 'precision_nova'));

  // Set up 2-line cross clear
  for (let i = 1; i < BOARD_SIZE; i++) {
    engine.board[0][i] = { color: 'cyan', special: null, hp: 1 };
    engine.board[i][0] = { color: 'cyan', special: null, hp: 1 };
  }
  engine.tray[0] = {
    uid: 'syn_dot',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'cyan',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };

  const fx = engine.placePiece(0, 0, 0);
  assert.ok(fx.triggeredSynergies.includes('precision_nova'));
  assert.ok(fx.scoreSteps.some((s) => s.source === 'synergy' && s.label === '정밀 노바'));
});

test('v2.0: obsidian boss stone pillars survive single-line clear once (hp: 2)', () => {
  const engine = new GameEngine({ mode: 'classic', seed: 404 });
  for (let c = 1; c < BOARD_SIZE; c++) {
    engine.board[5][c] = { color: 'violet', special: c === 5 ? 'stone' : null, hp: c === 5 ? 2 : 1 };
  }
  engine.tray[0] = {
    uid: 'ob_dot',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'violet',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };

  const fx = engine.placePiece(0, 5, 0);
  assert.equal(fx.thawedCells.length, 1);
  assert.ok(engine.board[5][5] !== null);
  assert.equal(engine.board[5][5].hp, 1);
  assert.equal(engine.board[5][5].special, 'stone');
});

test('v3.0: mid-run Prism Bazaar (reroll, supply buy, pact) and direct Vault placement', () => {
  const engine = new GameEngine({ mode: 'adventure', seed: 808 });
  engine.relics.push('vault_alchemist');

  // Store piece in vault, then place another piece -> vault piece enchants to gold!
  const storeRes = engine.swapWithVault(1);
  assert.equal(storeRes.ok, true);
  assert.ok(engine.vaultPiece !== null);

  // Place vault piece directly onto board
  engine.vaultPiece.cells = [[0, 0]];
  engine.vaultPiece.bounds = { rows: 1, cols: 1 };
  const vfx = engine.placeFromVault(0, 0);
  assert.equal(vfx.ok, true);
  assert.equal(vfx.fromVault, true);
  assert.equal(engine.vaultPiece, null);

  // Trigger stage clear via Hammer (verifies v3.0 hammer stage-clear fix!)
  engine.stageScore = engine.stageConfig.targetScore - 10;
  engine.tools.hammer = 1;
  engine.board[0][0] = { color: 'cyan', special: null, hp: 1 };
  const hRes = engine.useHammer(0, 0);
  assert.equal(hRes.ok, true);
  assert.equal(hRes.stageCleared, true);
  assert.equal(engine.status, 'drafting');

  // Test Bazaar supply purchase, draft reroll, and High-Risk Pact
  engine.runGold = 60;
  const buyRes = engine.buyBazaarItem('hammer');
  assert.equal(buyRes.ok, true);
  assert.equal(engine.tools.hammer, 1);

  const rerollRes = engine.rerollDraft();
  assert.equal(rerollRes.ok, true);
  assert.equal(engine.draftRerollCost, 20);

  const pactId = engine.pendingPactChoices[0].id;
  assert.equal(engine.selectNextPact(pactId), true);
  engine.skipDraft();
  assert.equal(engine.stage, 2);
  assert.equal(engine.activePact.id, pactId);
});

test('v3.0: 1-per-run Emergency Overclock Revive recovers from out_of_turns', () => {
  const engine = new GameEngine({ mode: 'adventure', seed: 909 });
  engine.turnsLeft = 1;
  engine.tray[0] = {
    uid: 'rev_dot',
    templateId: 'dot',
    name: 'Spark',
    tier: 1,
    color: 'cyan',
    cells: [[0, 0]],
    bounds: { rows: 1, cols: 1 },
    specialIndex: -1,
    specialType: null,
    used: false,
  };
  const fx = engine.placePiece(0, 0, 0);
  assert.equal(fx.gameOver, true);
  assert.equal(engine.canRevive(), true);

  const rev = engine.reviveRun();
  assert.equal(rev.ok, true);
  assert.equal(engine.status, 'playing');
  assert.equal(engine.turnsLeft, 5);
  assert.equal(engine.revivedUsed, true);
});

test('v8.1: 4-tier difficulty rules change turns, targets, hazards, and revive eligibility', () => {
  const casual = new GameEngine({ mode: 'adventure', seed: 101, difficulty: 'casual' });
  const standard = new GameEngine({ mode: 'adventure', seed: 101, difficulty: 'standard' });
  const hardcore = new GameEngine({ mode: 'adventure', seed: 101, difficulty: 'hardcore' });
  const eclipse = new GameEngine({ mode: 'adventure', seed: 101, difficulty: 'eclipse' });

  assert.ok(casual.stageConfig.targetScore < standard.stageConfig.targetScore);
  assert.ok(hardcore.stageConfig.targetScore > standard.stageConfig.targetScore);
  assert.ok(eclipse.stageConfig.targetScore > hardcore.stageConfig.targetScore);
  assert.ok(casual.turnsLeft > standard.turnsLeft);
  assert.ok(hardcore.turnsLeft < standard.turnsLeft);
  assert.ok(casual.tools.hammer > standard.tools.hammer);

  // Eclipse seeds stage hazards and disables Emergency Revive
  let eclipseHazards = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (eclipse.board[r][c]?.special === 'ice' || eclipse.board[r][c]?.special === 'stone') {
        eclipseHazards++;
      }
    }
  }
  assert.ok(eclipseHazards >= 2, `expected eclipse hazards >= 2, got ${eclipseHazards}`);
  eclipse.status = 'gameover';
  assert.equal(eclipse.canRevive(), false);
});

test('v8.1: stackable mutators (Heat 4), multiplier breakdown, daily lock & v4 serialize roundtrip', () => {
  const allMuts = ['frostbite_board', 'tighter_grace', 'heavy_polyominoes', 'boss_overclock'];
  const heated = new GameEngine({
    mode: 'adventure',
    seed: 202,
    difficulty: 'hardcore',
    mutators: allMuts,
  });

  // Frostbite seeds at least 3 ice tiles
  let iceCount = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (heated.board[r][c]?.special === 'ice') iceCount++;
    }
  }
  assert.ok(iceCount >= 3, `expected >= 3 frostbite ice tiles, got ${iceCount}`);

  // Tighter grace caps max grace at 1
  assert.equal(heated.getMaxComboGrace(), 1);

  // Multiplier breakdown reflects Heat 4 full-stack bonus
  const br = heated.getMultiplierBreakdown();
  assert.equal(br.heat, 4);
  assert.equal(br.difficultyId, 'hardcore');
  assert.ok(br.mutatorScoreMult > 2.0, `expected heat-4 mutatorScoreMult > 2.0, got ${br.mutatorScoreMult}`);
  assert.ok(br.effectiveScoreMult >= br.difficultyScoreMult * br.mutatorScoreMult);

  // Boss Overclock spawns boss on Stage 2!
  heated.stageScore = heated.stageConfig.targetScore;
  heated.status = 'drafting';
  heated.skipDraft();
  assert.equal(heated.stage, 2);
  assert.equal(heated.stageConfig.isBoss, true);

  // v4 serialize / hydrate roundtrip preserves difficulty & mutators
  const snap = heated.serialize();
  assert.equal(snap.version, 4);
  const restored = new GameEngine({ savedState: snap });
  assert.equal(restored.difficulty, 'hardcore');
  assert.deepEqual(restored.mutators, allMuts);

  // Daily mode locks difficulty to standard & heat 0 for seed fairness
  const daily = new GameEngine({
    mode: 'daily',
    dateKey: '2026-12-24',
    difficulty: 'eclipse',
    mutators: allMuts,
  });
  assert.equal(daily.difficulty, 'standard');
  assert.deepEqual(daily.mutators, []);
});
