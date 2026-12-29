/**
 * Automated AI Playtester & Balance Auditor for PRISM BLAST.
 * Plays 100 Adventure runs & 40 Classic runs using a tactical heuristic bot
 * to evaluate stage clear rates, turn budgets, and score progression.
 */

import { GameEngine, BOARD_SIZE } from '../src/engine/gameEngine.js';

const FULL_ROW = (1 << BOARD_SIZE) - 1;
const _baseRows = new Uint8Array(BOARD_SIZE);
const _afterRows = new Uint8Array(BOARD_SIZE);

function evaluateMove(board, baseRows, piece, row, col) {
  const cells = piece.cells;
  const nCells = cells.length;

  // Fast validity check using precomputed 8-bit row masks
  for (let i = 0; i < nCells; i++) {
    const r = row + cells[i][0];
    const c = col + cells[i][1];
    if (baseRows[r] & (1 << c)) return -Infinity;
  }

  for (let r = 0; r < BOARD_SIZE; r++) _afterRows[r] = baseRows[r];
  for (let i = 0; i < nCells; i++) {
    _afterRows[row + cells[i][0]] |= 1 << (col + cells[i][1]);
  }

  let clearRowMask = 0;
  let clearColMask = FULL_ROW;
  let lines = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    const m = _afterRows[r];
    if (m === FULL_ROW) {
      clearRowMask |= 1 << r;
      lines++;
    }
    clearColMask &= m;
  }
  if (clearColMask !== 0) {
    let tmp = clearColMask;
    while (tmp) {
      lines++;
      tmp &= tmp - 1;
    }
  }

  let neighbors = 0;
  for (let i = 0; i < nCells; i++) {
    const r = row + cells[i][0];
    const c = col + cells[i][1];
    if (r === 0) neighbors += 0.6;
    else if (baseRows[r - 1] & (1 << c)) neighbors += 1.2;
    if (r === BOARD_SIZE - 1) neighbors += 0.6;
    else if (baseRows[r + 1] & (1 << c)) neighbors += 1.2;
    if (c === 0) neighbors += 0.6;
    else if (baseRows[r] & (1 << (c - 1))) neighbors += 1.2;
    if (c === BOARD_SIZE - 1) neighbors += 0.6;
    else if (baseRows[r] & (1 << (c + 1))) neighbors += 1.2;
  }

  // Apply line clears to _afterRows for fast occupancy + isolated 1x1 hole check
  const keepColMask = FULL_ROW ^ clearColMask;
  for (let r = 0; r < BOARD_SIZE; r++) {
    _afterRows[r] = (clearRowMask & (1 << r)) ? 0 : (_afterRows[r] & keepColMask);
  }

  let filled = 0;
  let holesPenalty = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    if (clearRowMask & (1 << r)) continue;
    const rowBits = _afterRows[r];
    const upBits = r === 0 ? FULL_ROW : _afterRows[r - 1];
    const dnBits = r === BOARD_SIZE - 1 ? FULL_ROW : _afterRows[r + 1];
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (clearColMask & (1 << c)) continue;
      const bit = 1 << c;
      if (rowBits & bit) {
        filled++;
      } else {
        const up = (upBits & bit) !== 0;
        const dn = (dnBits & bit) !== 0;
        const lt = c === 0 || (rowBits & (1 << (c - 1))) !== 0;
        const rt = c === BOARD_SIZE - 1 || (rowBits & (1 << (c + 1))) !== 0;
        if (up && dn && lt && rt) holesPenalty += 12;
      }
    }
  }

  return lines * 140 + (lines >= 2 ? lines * 95 : 0) + neighbors * 3.5 + nCells * 4 - holesPenalty - filled * 0.6;
}

function chooseBestMove(engine) {
  let best = null;
  let bestVal = -Infinity;
  const board = engine.board;

  for (let r = 0; r < BOARD_SIZE; r++) {
    const brow = board[r];
    let m = 0;
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (brow[c] !== null) m |= 1 << c;
    }
    _baseRows[r] = m;
  }

  for (let slot = 0; slot < engine.tray.length; slot++) {
    const piece = engine.tray[slot];
    if (!piece || piece.used) continue;
    const maxR = BOARD_SIZE - piece.bounds.rows;
    const maxC = BOARD_SIZE - piece.bounds.cols;
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c <= maxC; c++) {
        const val = evaluateMove(board, _baseRows, piece, r, c);
        if (val > bestVal) {
          bestVal = val;
          best = { slot, r, c };
        }
      }
    }
  }
  return best;
}

function simulateAdventureRuns(count = 100) {
  const stageReachCounts = {};
  let totalScore = 0;
  let totalMaxCombo = 0;
  let outOfTurns = 0;
  let noMoves = 0;

  for (let i = 0; i < count; i++) {
    const engine = new GameEngine({ mode: 'adventure', seed: 10000 + i * 37 });
    let safety = 0;
    while (engine.status !== 'gameover' && safety < 500) {
      safety++;
      if (engine.status === 'drafting') {
        if (!engine.pendingDraft || engine.pendingDraft.length === 0) {
          engine.skipDraft();
          continue;
        }
        // Bot prioritizes high-impact scoring relics
        const priority = [
          'glass_prism', 'multi_nova', 'combo_catalyst', 'fever_overdrive', 'rainbow_prism',
          'interest_engine', 'golden_touch', 'board_sweeper', 'prism_bomb', 'last_stand',
        ];
        const choice =
          engine.pendingDraft.find((r) => priority.includes(r.id)) || engine.pendingDraft[0];
        engine.selectRelic(choice.id);
        continue;
      }

      const move = chooseBestMove(engine);
      if (!move) {
        if (engine.tools.reroll > 0) {
          engine.useReroll();
          continue;
        }
        break;
      }
      engine.placePiece(move.slot, move.r, move.c);
    }

    for (let s = 1; s <= engine.stage; s++) {
      stageReachCounts[s] = (stageReachCounts[s] || 0) + 1;
    }
    totalScore += engine.score;
    totalMaxCombo += engine.maxCombo;
    if (engine.gameOverReason === 'out_of_turns') outOfTurns++;
    else noMoves++;
  }

  console.log(`\n=== ADVENTURE ROGUELIKE SIMULATION (${count} runs) ===`);
  console.log(`Avg Score: ${Math.round(totalScore / count).toLocaleString()} | Avg Max Combo: ${(totalMaxCombo / count).toFixed(2)}`);
  console.log(`End Reasons -> Out of Turns: ${outOfTurns} | Board Full: ${noMoves}`);
  console.log('Stage Reach Rates:');
  for (let s = 1; s <= 10; s++) {
    const reached = stageReachCounts[s] || 0;
    if (reached === 0 && s > 6) break;
    const bar = '#'.repeat(Math.round((reached / count) * 24));
    const bossLabel = s % 3 === 0 ? ' [BOSS]' : '';
    console.log(`  Stage ${String(s).padStart(2, ' ')}${bossLabel.padEnd(7, ' ')}: ${String(reached).padStart(3, ' ')}% ${bar}`);
  }
}

function simulateClassicRuns(count = 40) {
  let totalTurns = 0;
  let totalScore = 0;
  let totalLines = 0;
  let maxScore = 0;

  for (let i = 0; i < count; i++) {
    const engine = new GameEngine({ mode: 'classic', seed: 50000 + i * 53 });
    let guard = 0;
    while (engine.status === 'playing' && guard < 300) {
      guard++;
      const move = chooseBestMove(engine);
      if (!move) break;
      engine.placePiece(move.slot, move.r, move.c);
    }
    totalTurns += engine.turnsPlayed;
    totalScore += engine.score;
    totalLines += engine.totalLinesCleared;
    if (engine.score > maxScore) maxScore = engine.score;
  }

  console.log(`\n=== CLASSIC ENDLESS SIMULATION (${count} runs) ===`);
  console.log(
    `Avg Turns: ${(totalTurns / count).toFixed(1)} | Avg Lines: ${(totalLines / count).toFixed(1)} | Avg Score: ${Math.round(totalScore / count).toLocaleString()} | Peak Score: ${maxScore.toLocaleString()}`
  );
}

simulateAdventureRuns(100);
simulateClassicRuns(40);
