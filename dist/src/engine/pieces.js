/**
 * Polyomino piece catalog & smart anti-frustration tray generator.
 * Like top App Store hits (Block Blast!), the generator biases trays so at least
 * one piece can fit when the board isn't completely locked, keeping flow fair & fun.
 */

export const PIECE_COLORS = [
  'cyan',
  'magenta',
  'amber',
  'emerald',
  'violet',
  'coral',
];

export const PIECE_CATALOG = [
  // Small / Precision (tier 1)
  { id: 'dot', name: 'Spark', tier: 1, weight: 8, cells: [[0, 0]] },
  { id: 'domino_h', name: 'Duo H', tier: 1, weight: 10, cells: [[0, 0], [0, 1]] },
  { id: 'domino_v', name: 'Duo V', tier: 1, weight: 10, cells: [[0, 0], [1, 0]] },
  { id: 'tri_h', name: 'Bar 3H', tier: 1, weight: 11, cells: [[0, 0], [0, 1], [0, 2]] },
  { id: 'tri_v', name: 'Bar 3V', tier: 1, weight: 11, cells: [[0, 0], [1, 0], [2, 0]] },
  { id: 'corner_tl', name: 'Corner', tier: 1, weight: 9, cells: [[0, 0], [0, 1], [1, 0]] },
  { id: 'corner_tr', name: 'Corner', tier: 1, weight: 9, cells: [[0, 0], [0, 1], [1, 1]] },
  { id: 'corner_bl', name: 'Corner', tier: 1, weight: 9, cells: [[0, 0], [1, 0], [1, 1]] },
  { id: 'corner_br', name: 'Corner', tier: 1, weight: 9, cells: [[0, 1], [1, 0], [1, 1]] },

  // Medium / Tactical (tier 2)
  { id: 'sq_2', name: 'Quad', tier: 2, weight: 12, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { id: 'bar_4h', name: 'Line 4H', tier: 2, weight: 9, cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { id: 'bar_4v', name: 'Line 4V', tier: 2, weight: 9, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: 't_up', name: 'T-Prism', tier: 2, weight: 8, cells: [[0, 1], [1, 0], [1, 1], [1, 2]] },
  { id: 't_down', name: 'T-Prism', tier: 2, weight: 8, cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  { id: 't_left', name: 'T-Prism', tier: 2, weight: 7, cells: [[0, 1], [1, 0], [1, 1], [2, 1]] },
  { id: 't_right', name: 'T-Prism', tier: 2, weight: 7, cells: [[0, 0], [1, 0], [1, 1], [2, 0]] },
  { id: 'l_1', name: 'L-Prism', tier: 2, weight: 8, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  { id: 'l_2', name: 'J-Prism', tier: 2, weight: 8, cells: [[0, 1], [1, 1], [2, 1], [2, 0]] },
  { id: 'l_3', name: 'L-Flat', tier: 2, weight: 7, cells: [[0, 0], [0, 1], [0, 2], [1, 0]] },
  { id: 'l_4', name: 'J-Flat', tier: 2, weight: 7, cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { id: 'z_1', name: 'Z-Bolt', tier: 2, weight: 6, cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  { id: 's_1', name: 'S-Bolt', tier: 2, weight: 6, cells: [[0, 1], [0, 2], [1, 0], [1, 1]] },

  // Large / High-Reward (tier 3)
  { id: 'bar_5h', name: 'Beam 5H', tier: 3, weight: 5, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
  { id: 'bar_5v', name: 'Beam 5V', tier: 3, weight: 5, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { id: 'big_l1', name: 'Mega L', tier: 3, weight: 5, cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: 'big_l2', name: 'Mega J', tier: 3, weight: 5, cells: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]] },
  { id: 'rect_2x3', name: 'Block 2x3', tier: 3, weight: 5, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]] },
  { id: 'rect_3x2', name: 'Block 3x2', tier: 3, weight: 5, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]] },
  { id: 'sq_3', name: 'Titan 3x3', tier: 3, weight: 4, cells: [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [2, 0], [2, 1], [2, 2],
  ] },
];

export function getPieceBounds(cells) {
  let maxR = 0;
  let maxC = 0;
  for (let i = 0; i < cells.length; i++) {
    const r = cells[i][0];
    const c = cells[i][1];
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}

// Precompute bounds once per catalog template (avoids recomputing on every placement/tray scan)
for (const tpl of PIECE_CATALOG) {
  tpl.bounds = getPieceBounds(tpl.cells);
}

export function canPlacePieceAt(board, cells, row, col) {
  const size = board.length;
  for (let i = 0; i < cells.length; i++) {
    const r = row + cells[i][0];
    const c = col + cells[i][1];
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    if (board[r][c] !== null) return false;
  }
  return true;
}

export function canPlacePieceAnywhere(board, cells, precomputedBounds = null) {
  const size = board.length;
  const { rows, cols } = precomputedBounds || getPieceBounds(cells);
  const maxR = size - rows;
  const maxC = size - cols;
  for (let r = 0; r <= maxR; r++) {
    for (let c = 0; c <= maxC; c++) {
      if (canPlacePieceAt(board, cells, r, c)) return true;
    }
  }
  return false;
}

function pickWeighted(catalog, rng, weightFn) {
  let total = 0;
  const weights = catalog.map((p) => {
    const w = Math.max(0.1, weightFn(p));
    total += w;
    return w;
  });
  let roll = rng.next() * total;
  for (let i = 0; i < catalog.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return catalog[i];
  }
  return catalog[catalog.length - 1];
}

export function createPieceInstance(template, rng, options = {}) {
  const { goldRate = 0.08, rainbowRate = 0.03, forceSpecial = null, uidPrefix = 'p' } = options;
  const color = rng.pick(PIECE_COLORS);
  const cells = template.cells.map(([r, c]) => [r, c]);

  // Optionally attach a special tile to one cell of the piece
  let specialIndex = -1;
  let specialType = null;
  if (forceSpecial) {
    specialIndex = rng.int(0, cells.length - 1);
    specialType = forceSpecial;
  } else {
    const roll = rng.next();
    if (roll < rainbowRate) {
      specialIndex = rng.int(0, cells.length - 1);
      specialType = 'rainbow';
    } else if (roll < rainbowRate + goldRate) {
      specialIndex = rng.int(0, cells.length - 1);
      specialType = 'gold';
    }
  }

  return {
    uid: `${uidPrefix}_${Math.floor(rng.next() * 1e9).toString(36)}`,
    templateId: template.id,
    name: template.name,
    tier: template.tier,
    color,
    cells,
    bounds: getPieceBounds(cells),
    specialIndex,
    specialType,
    used: false,
  };
}

/**
 * Generates a tray of 3 pieces with smart anti-frustration logic:
 * - Calculates board occupancy.
 * - Adjusts piece tier weights when board gets tight or Tiny Architect relic is active.
 * - Guarantees at least 1 playable piece if any piece in the catalog can fit.
 * - Avoids giving 3 identical pieces in one tray.
 */
export function generateSmartTray(board, rng, options = {}) {
  const {
    tinyBias = 0,
    heavyBias = 0,
    guaranteeFittable = true,
    goldRate = 0.08,
    rainbowRate = 0.03,
    forceBombOnFirst = false,
    difficulty = 1,
  } = options;

  const size = board.length;
  let filled = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] !== null) filled++;
    }
  }
  const occupancy = filled / (size * size);

  const fittable = PIECE_CATALOG.filter((p) => canPlacePieceAnywhere(board, p.cells, p.bounds));

  const weightFn = (p) => {
    let w = p.weight;
    if (p.tier === 1) {
      w *= Math.max(0.28, (1 + occupancy * 1.4 + tinyBias * 1.2) * (1 - heavyBias * 0.45));
    } else if (p.tier === 3) {
      w *= Math.max(
        0.25,
        (1.05 - occupancy * 0.85 + (difficulty - 1) * 0.04 - tinyBias * 0.35) * (1 + heavyBias * 0.85)
      );
    }
    return w;
  };

  const chosen = [];
  const usedIds = new Set();

  for (let i = 0; i < 3; i++) {
    let template = null;
    // Slot 0 tries to guarantee at least one fittable piece
    if (i === 0 && guaranteeFittable && fittable.length > 0) {
      template = pickWeighted(fittable, rng, weightFn);
    } else {
      for (let tries = 0; tries < 6; tries++) {
        const candidate = pickWeighted(PIECE_CATALOG, rng, weightFn);
        if (!usedIds.has(candidate.id) || tries === 5) {
          template = candidate;
          break;
        }
      }
    }
    usedIds.add(template.id);
    chosen.push(
      createPieceInstance(template, rng, {
        goldRate,
        rainbowRate,
        forceSpecial: i === 0 && forceBombOnFirst ? 'bomb' : null,
        uidPrefix: `p${i}`,
      })
    );
  }

  // Shuffle tray order so the guaranteed fittable piece isn't always slot 0
  return rng.shuffle(chosen);
}
