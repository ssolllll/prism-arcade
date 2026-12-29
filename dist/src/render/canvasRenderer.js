/**
 * Optical Darkroom 60fps Canvas Renderer (v3.0).
 * - True diamond-cut 4-facet crystals with miter ridges & specular vertex glints
 * - CNC machined recessed sockets + directional screen-blended stained-glass caustics
 * - Optical glow floating typography (zero chunky stroke outlines)
 * - Idle overlay canvas sleep + zero-reflow syncBoardRect() immunity for Side Ad Rails
 */

import { BOARD_SIZE } from '../engine/gameEngine.js';

export const THEME_PALETTES = {
  neon: {
    boardBg: '#0a0e17',
    socketBg: '#101625',
    socketEdge: 'rgba(148, 178, 230, 0.09)',
    glowAccent: '#56e8ff',
    colors: {
      cyan:    ['#9ef8ff', '#45d6ff', '#16b8f3', '#0084cc', '#004c8a', '56, 224, 255'],
      magenta: ['#ffa6e0', '#ff54b5', '#e6238a', '#b3126b', '#6d0740', '255, 72, 176'],
      amber:   ['#fff0a6', '#ffd24d', '#f5a612', '#c97804', '#7c4502', '255, 196, 56'],
      emerald: ['#9dffcf', '#3ee89e', '#10c479', '#058c55', '#035232', '48, 228, 152'],
      violet:  ['#d8c2ff', '#a77dff', '#7e4df2', '#5b2bc4', '#371580', '156, 108, 255'],
      coral:   ['#ffb5a3', '#ff7461', '#eb4b44', '#bc252b', '#751018', '255, 102, 92'],
    },
  },
  sakura: {
    boardBg: '#170f1d',
    socketBg: '#211529',
    socketEdge: 'rgba(255, 190, 220, 0.1)',
    glowAccent: '#ff9bc4',
    colors: {
      cyan:    ['#d4f0ff', '#87ceff', '#4ea8f5', '#2a79cc', '#184b85', '128, 198, 255'],
      magenta: ['#ffd1e6', '#ff8fbc', '#ed5b95', '#bd356d', '#751b42', '255, 128, 180'],
      amber:   ['#fff1bd', '#ffd16b', '#f2aa30', '#bf7a11', '#784805', '255, 200, 96'],
      emerald: ['#c4fae0', '#6fe0b2', '#35ba89', '#1b8a62', '#0d543a', '88, 218, 168'],
      violet:  ['#ebd9ff', '#c499ff', '#9b66eb', '#6f3dc2', '#441f80', '184, 134, 255'],
      coral:   ['#ffd0c4', '#ff9482', '#eb6759', '#b83d35', '#731e1a', '255, 136, 122'],
    },
  },
  sunset: {
    boardBg: '#140c1a',
    socketBg: '#1f1227',
    socketEdge: 'rgba(255, 168, 120, 0.1)',
    glowAccent: '#ffa25c',
    colors: {
      cyan:    ['#b2f7ef', '#4ee0d2', '#17b3a8', '#0c827c', '#054f4c', '64, 218, 206'],
      magenta: ['#ffb0d0', '#ff5e99', '#e32b6d', '#ad164e', '#69092d', '255, 86, 148'],
      amber:   ['#ffe399', '#ffb347', '#f07c1f', '#bf5108', '#752c02', '255, 160, 64'],
      emerald: ['#d8f794', '#9ee043', '#6ab818', '#488709', '#295204', '148, 216, 56'],
      violet:  ['#dfbdff', '#b378f7', '#8945db', '#6125ad', '#3a126e', '166, 108, 245'],
      coral:   ['#ffc2cb', '#ff7a8d', '#eb4460', '#b8203c', '#700d20', '255, 104, 126'],
    },
  },
  obsidian: {
    boardBg: '#090a0e',
    socketBg: '#10121a',
    socketEdge: 'rgba(245, 197, 66, 0.11)',
    glowAccent: '#f5c542',
    colors: {
      cyan:    ['#bae6fd', '#56bdf2', '#1990cc', '#0c6496', '#063d5e', '72, 188, 245'],
      magenta: ['#fbcfe8', '#f075b5', '#cc3582', '#991b5c', '#5e0d37', '236, 92, 164'],
      amber:   ['#fef08a', '#f7cf4d', '#dea414', '#a87406', '#664302', '245, 197, 66'],
      emerald: ['#a7f3d0', '#4cd99c', '#14ad73', '#097d52', '#044d32', '52, 208, 146'],
      violet:  ['#e2d9ff', '#ae94fa', '#7f5ce0', '#5839ad', '#341f6e', '156, 124, 245'],
      coral:   ['#fecaca', '#f87171', '#d93838', '#a31b1b', '#630c0c', '242, 92, 92'],
    },
  },
};

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function drawPrismBlock(ctx, x, y, size, colorKey, palette, options = {}) {
  const { special = null, alpha = 1, time = 0, hp = 1, highlight = false, flashWhite = false } = options;
  const pad = Math.max(1.5, size * 0.055);
  const bx = x + pad;
  const by = y + pad;
  const bw = size - pad * 2;
  const bh = size - pad * 2;
  const bev = Math.max(3, bw * 0.19);
  const r = Math.max(3, bw * 0.13);

  ctx.save();
  ctx.globalAlpha = alpha;

  if (flashWhite) {
    roundRectPath(ctx, bx, by, bw, bh, r);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
    return;
  }

  let facets = palette.colors[colorKey] || palette.colors.cyan;
  if (special === 'stone') {
    facets = ['#8494aa', '#56647a', '#3b4659', '#252d3b', '#141923', '120, 140, 170'];
  } else if (special === 'rainbow') {
    const hue = (time * 115) % 360;
    facets = [
      `hsl(${hue}, 95%, 82%)`,
      `hsl(${(hue + 40) % 360}, 92%, 68%)`,
      `hsl(${(hue + 80) % 360}, 90%, 58%)`,
      `hsl(${(hue + 120) % 360}, 85%, 45%)`,
      `hsl(${(hue + 160) % 360}, 82%, 32%)`,
      '255, 255, 255',
    ];
  } else if (special === 'gold') {
    facets = ['#fff7bd', '#ffe066', '#f5b818', '#c48306', '#7d4c02', '255, 214, 70'];
  }

  // Ground ambient occlusion shadow
  roundRectPath(ctx, bx + 1, by + 2.5, bw, bh, r);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, bx, by, bw, bh, r);
  ctx.clip();

  // Base table facet
  ctx.fillStyle = facets[2];
  ctx.fillRect(bx, by, bw, bh);

  // Top, Left, Right, Bottom diamond-cut bevel facets
  ctx.fillStyle = facets[0];
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw - bev, by + bev);
  ctx.lineTo(bx + bev, by + bev);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = facets[1];
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bev, by + bev);
  ctx.lineTo(bx + bev, by + bh - bev);
  ctx.lineTo(bx, by + bh);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = facets[3];
  ctx.beginPath();
  ctx.moveTo(bx + bw, by);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw - bev, by + bh - bev);
  ctx.lineTo(bx + bw - bev, by + bev);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = facets[4];
  ctx.beginPath();
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx + bev, by + bh - bev);
  ctx.lineTo(bx + bw - bev, by + bh - bev);
  ctx.lineTo(bx + bw, by + bh);
  ctx.closePath();
  ctx.fill();

  // Central table sheen
  const tableGrad = ctx.createLinearGradient(bx + bev, by + bev, bx + bw - bev, by + bh - bev);
  tableGrad.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  tableGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0.03)');
  tableGrad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = tableGrad;
  ctx.fillRect(bx + bev, by + bev, bw - bev * 2, bh - bev * 2);

  // 4-Corner Miter Ridges (true optical gem cut detail)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bev, by + bev);
  ctx.moveTo(bx + bw, by);
  ctx.lineTo(bx + bw - bev, by + bev);
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx + bev, by + bh - bev);
  ctx.moveTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw - bev, by + bh - bev);
  ctx.stroke();

  // Inner table seam
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.strokeRect(bx + bev, by + bev, bw - bev * 2, bh - bev * 2);

  // Top-left specular vertex pinpoint glint
  const vx = bx + bev;
  const vy = by + bev;
  const glint = ctx.createRadialGradient(vx, vy, 0.5, vx, vy, bev * 1.05);
  glint.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(bx, by, bev * 2.2, bev * 2.2);

  ctx.restore();

  // Outer machined rim + subtle chromatic rim when highlighted
  if (highlight) {
    ctx.strokeStyle = 'rgba(86, 232, 255, 0.7)';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, bx - 0.8, by, bw, bh, r);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    roundRectPath(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, r);
    ctx.stroke();
  } else {
    roundRectPath(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, r);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // Unified optical-language special tile emblems
  const cx = bx + bw / 2;
  const cy = by + bh / 2;

  if (special === 'gold') {
    const pulse = 0.88 + Math.sin(time * 5.5) * 0.12;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    const ro = bw * 0.27 * pulse;
    const ri = ro * 0.4;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? ro : ri;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (special === 'bomb') {
    // Faceted tungsten optical core + pulsing thermal ring
    const pulse = 0.85 + Math.sin(time * 10) * 0.15;
    const rad = bw * 0.28;
    ctx.fillStyle = '#141926';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ff922b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#ff5252';
    ctx.beginPath();
    ctx.arc(cx, cy, bw * 0.12 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (special === 'rainbow') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = Math.max(1.5, size * 0.048);
    ctx.beginPath();
    ctx.moveTo(cx, cy - bh * 0.26);
    ctx.lineTo(cx + bw * 0.26, cy);
    ctx.lineTo(cx, cy + bh * 0.26);
    ctx.lineTo(cx - bw * 0.26, cy);
    ctx.closePath();
    ctx.stroke();
  } else if (special === 'ice' && hp > 1) {
    // Chamfered frosted crystal carapace
    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, r);
    ctx.clip();
    ctx.fillStyle = 'rgba(186, 242, 255, 0.34)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bx - 2, by + bh * 0.62);
    ctx.lineTo(bx + bw * 0.62, by - 2);
    ctx.moveTo(bx + bw * 0.38, by + bh + 2);
    ctx.lineTo(bx + bw + 2, by + bh * 0.38);
    ctx.stroke();
    ctx.restore();
    roundRectPath(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, r);
    ctx.strokeStyle = '#d8f6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (special === 'stone') {
    ctx.strokeStyle = hp > 1 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 195, 110, 0.9)';
    ctx.lineWidth = hp > 1 ? 1.4 : 2;
    ctx.beginPath();
    if (hp > 1) {
      ctx.moveTo(cx, by + bh * 0.22);
      ctx.lineTo(bx + bw * 0.76, cy);
      ctx.lineTo(cx, by + bh * 0.78);
      ctx.lineTo(bx + bw * 0.24, cy);
      ctx.closePath();
    } else {
      ctx.moveTo(bx + bw * 0.22, by + bh * 0.18);
      ctx.lineTo(cx + 2, cy - 2);
      ctx.lineTo(bx + bw * 0.36, by + bh * 0.62);
      ctx.lineTo(bx + bw * 0.78, by + bh * 0.84);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export class CanvasRenderer {
  constructor(boardCanvas, overlayCanvas) {
    this.boardCanvas = boardCanvas;
    this.boardCtx = boardCanvas.getContext('2d');
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');

    this.themeId = 'neon';
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.boardRect = { left: 0, top: 0, width: 320, height: 320, pad: 8, cellSize: 38 };

    this.particles = [];
    this.shockwaves = [];
    this.laserBeams = [];
    this.floatingTexts = [];
    this.lightningBolts = [];
    this.popAnimCells = [];
    this.shatterCells = [];
    this.snapBackAnims = [];

    this.cellOffsets = Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }))
    );

    this.hitStopTimer = 0;
    this.trauma = 0;
    this.time = 0;
    this.overlayHadContent = false;

    this.dragSpring = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      scale: 0.6,
      tilt: 0,
    };
  }

  setTheme(themeId) {
    this.themeId = THEME_PALETTES[themeId] ? themeId : 'neon';
  }

  getPalette() {
    return THEME_PALETTES[this.themeId] || THEME_PALETTES.neon;
  }

  /**
   * Lightweight board position sync (no canvas buffer reallocation!).
   * Called on pointerdown so coordinates never desync even if AdSense or viewport shifts.
   */
  syncBoardRect() {
    const rect = this.boardCanvas.getBoundingClientRect();
    if (rect.width < 100) return;
    const size = Math.min(rect.width, rect.height);
    this.boardRect = {
      left: rect.left + (rect.width - size) / 2,
      top: rect.top + (rect.height - size) / 2,
      width: size,
      height: size,
      pad: 8,
      cellSize: (size - 16) / BOARD_SIZE,
    };
  }

  clearOverlay() {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    this.overlayCtx.save();
    this.overlayCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.overlayCtx.clearRect(0, 0, vw, vh);
    this.overlayCtx.restore();
    this.snapBackAnims = [];
    this.overlayHadContent = false;
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.boardCanvas.getBoundingClientRect();
    if (rect.width >= 100 && rect.height >= 100) {
      const size = Math.max(220, Math.floor(Math.min(rect.width, rect.height)));
      if (
        this.boardCanvas.width !== Math.round(size * this.dpr) ||
        this.boardCanvas.height !== Math.round(size * this.dpr)
      ) {
        this.boardCanvas.width = Math.round(size * this.dpr);
        this.boardCanvas.height = Math.round(size * this.dpr);
      }

      this.boardRect = {
        left: rect.left + (rect.width - size) / 2,
        top: rect.top + (rect.height - size) / 2,
        width: size,
        height: size,
        pad: 8,
        cellSize: (size - 16) / BOARD_SIZE,
      };
    }

    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    this.overlayCanvas.width = Math.round(vw * this.dpr);
    this.overlayCanvas.height = Math.round(vh * this.dpr);
  }

  clientToBoardCell(clientX, clientY, pieceBounds = null) {
    const { left, top, pad, cellSize } = this.boardRect;
    let localX = clientX - left - pad;
    let localY = clientY - top - pad;

    if (pieceBounds) {
      localX -= ((pieceBounds.cols - 1) * cellSize) / 2;
      localY -= ((pieceBounds.rows - 1) * cellSize) / 2;
    }

    const exactCol = localX / cellSize - 0.5;
    const exactRow = localY / cellSize - 0.5;
    return {
      row: Math.round(exactRow),
      col: Math.round(exactCol),
      exactRow,
      exactCol,
    };
  }

  findMagneticPlacement(clientX, clientY, source, slotIndex, piece, engine) {
    const previewFn = (r, c) =>
      source === 'vault'
        ? engine.previewVaultPlacement(r, c)
        : engine.previewPlacement(slotIndex, r, c);

    const { row, col, exactRow, exactCol } = this.clientToBoardCell(clientX, clientY, piece.bounds);
    const direct = previewFn(row, col);
    if (direct.valid) {
      return { row, col, valid: true, preview: direct };
    }

    let best = null;
    let bestDistSq = 0.68 * 0.68;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const rr = row + dr;
        const cc = col + dc;
        const distSq = (rr - exactRow) ** 2 + (cc - exactCol) ** 2;
        if (distSq <= bestDistSq) {
          const prev = previewFn(rr, cc);
          if (prev.valid) {
            bestDistSq = distSq;
            best = { row: rr, col: cc, valid: true, preview: prev };
          }
        }
      }
    }

    return best || { row, col, valid: false, preview: direct };
  }

  boardCellToCenter(row, col) {
    const { pad, cellSize } = this.boardRect;
    return {
      x: pad + (col + 0.5) * cellSize,
      y: pad + (row + 0.5) * cellSize,
    };
  }

  beginDragSpring(startX, startY) {
    this.dragSpring = {
      active: true,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      scale: 0.62,
      tilt: 0,
    };
  }

  spawnSnapBack(piece, fromX, fromY, toX, toY) {
    this.snapBackAnims.push({
      piece,
      fromX,
      fromY,
      toX,
      toY,
      age: 0,
      duration: 0.2,
    });
  }

  addTrauma(amount = 0.35) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  spawnPlacePop(cells) {
    let sr = 0;
    let sc = 0;
    for (const c of cells) {
      this.popAnimCells.push({ r: c.r, c: c.c, age: 0, duration: 0.2 });
      sr += c.r;
      sc += c.c;
    }
    if (cells.length > 0) {
      const cr = sr / cells.length;
      const cc = sc / cells.length;
      const placedSet = new Set(cells.map((p) => `${p.r},${p.c}`));
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (placedSet.has(`${r},${c}`)) continue;
          const dr = r - cr;
          const dc = c - cc;
          const dist = Math.hypot(dr, dc);
          if (dist > 0.1 && dist <= 2.6) {
            const impulse = (1 - dist / 2.8) * 38;
            this.cellOffsets[r][c].vx += (dc / dist) * impulse;
            this.cellOffsets[r][c].vy += (dr / dist) * impulse;
          }
        }
      }
    }
  }

  spawnClearFX(fx) {
    const palette = this.getPalette();
    const origin = fx.scoreCenter || { r: 3.5, c: 3.5 };

    if (fx.allClear || fx.bombCenters?.length > 0 || fx.lastStandTriggered) {
      this.hitStopTimer = 0.068;
      this.addTrauma(0.75);
    } else if ((fx.linesCount || 0) >= 2) {
      this.hitStopTimer = 0.048;
      this.addTrauma(0.5);
    } else if ((fx.linesCount || 0) === 1) {
      this.addTrauma(0.24);
    }

    for (const r of fx.clearedRows || []) {
      const cy = this.boardRect.pad + (r + 0.5) * this.boardRect.cellSize;
      this.laserBeams.push({ orientation: 'h', pos: cy, life: 0, maxLife: 0.22, color: palette.glowAccent });
    }
    for (const c of fx.clearedCols || []) {
      const cx = this.boardRect.pad + (c + 0.5) * this.boardRect.cellSize;
      this.laserBeams.push({ orientation: 'v', pos: cx, life: 0, maxLife: 0.22, color: palette.glowAccent });
    }

    for (const cell of fx.clearedCells || []) {
      const dist = Math.abs(cell.r - origin.r) + Math.abs(cell.c - origin.c);
      this.shatterCells.push({
        r: cell.r,
        c: cell.c,
        color: cell.color,
        special: cell.special,
        delay: Math.min(0.18, dist * 0.024),
        age: 0,
        duration: 0.22,
        burstDone: false,
      });
    }

    for (const bomb of fx.bombCenters || []) {
      const center = this.boardCellToCenter(bomb.r, bomb.c);
      this.shockwaves.push({
        x: center.x,
        y: center.y,
        radius: 8,
        maxRadius: this.boardRect.cellSize * 2.8,
        color: '#ff922b',
        chromatic: true,
        life: 0,
        maxLife: 0.42,
      });
    }

    if ((fx.linesCount || 0) >= 2) {
      const c = this.boardCellToCenter(origin.r, origin.c);
      this.shockwaves.push({
        x: c.x,
        y: c.y,
        radius: 10,
        maxRadius: this.boardRect.width * 0.54,
        color: palette.glowAccent,
        chromatic: true,
        life: 0,
        maxLife: 0.44,
      });
    }

    if (fx.lightningCells && fx.lightningCells.length > 0) {
      const o = this.boardCellToCenter(origin.r, origin.c);
      for (const target of fx.lightningCells) {
        const dest = this.boardCellToCenter(target.r, target.c);
        this.lightningBolts.push({
          x1: o.x,
          y1: o.y,
          x2: dest.x,
          y2: dest.y,
          life: 0,
          maxLife: 0.34,
        });
      }
    }

    if (fx.totalPoints > 0 && (fx.linesCount > 0 || fx.clearedCells?.length > 0)) {
      const center = this.boardCellToCenter(origin.r, origin.c);
      this.spawnFloatingText(center.x, center.y, `+${fx.totalPoints.toLocaleString()}`, '#ffffff', 25);

      if (fx.allClear) {
        this.spawnFloatingText(this.boardRect.width / 2, this.boardRect.height * 0.34, 'ALL CLEAR  +800', '#ffe066', 23);
      } else if (fx.linesCount >= 3) {
        this.spawnFloatingText(center.x, center.y - 30, `PRISM NOVA x${fx.linesCount}`, '#ff78d2', 19);
      } else if (fx.combo >= 2) {
        this.spawnFloatingText(center.x, center.y - 30, `COMBO x${fx.combo}`, '#56e8ff', 18);
      }

      if (fx.feverTriggered) {
        this.spawnFloatingText(this.boardRect.width / 2, this.boardRect.height * 0.22, 'FEVER OVERDRIVE', '#ffd166', 22);
      }
      if (fx.lastStandTriggered) {
        this.spawnFloatingText(this.boardRect.width / 2, this.boardRect.height * 0.5, 'LAST STAND SAVED', '#68ffb5', 22);
      }
    }
  }

  _burstTriangularShards(r, c, colorKey) {
    const palette = this.getPalette();
    const center = this.boardCellToCenter(r, c);
    const facets = palette.colors[colorKey] || palette.colors.cyan;
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 75 + Math.random() * 215;
      this.particles.push({
        x: center.x + (Math.random() - 0.5) * 10,
        y: center.y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 55,
        size: 4 + Math.random() * 6,
        color: facets[i % 3],
        shape: i % 2 === 0 ? 'tri' : 'diamond',
        life: 0,
        maxLife: 0.38 + Math.random() * 0.28,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 15,
      });
    }
  }

  spawnFloatingText(x, y, text, color = '#ffffff', fontSize = 20) {
    this.floatingTexts.push({
      x: Math.max(66, Math.min(this.boardRect.width - 66, x)),
      y: Math.max(38, Math.min(this.boardRect.height - 26, y)),
      text,
      color,
      fontSize,
      life: 0,
      maxLife: 0.96,
    });
  }

  renderPieceThumbnail(canvas, piece) {
    const ctx = canvas.getContext('2d');
    const dpr = this.dpr;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(32, Math.floor(rect.width || 72));
    const h = Math.max(32, Math.floor(rect.height || 72));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (!piece || piece.used) {
      ctx.restore();
      return;
    }

    const palette = this.getPalette();
    const pad = w < 44 ? 4 : 12;
    const maxDim = Math.max(piece.bounds.rows, piece.bounds.cols, 3);
    const cellSize = Math.min((w - pad) / maxDim, (h - pad) / maxDim, 23);
    const totalW = piece.bounds.cols * cellSize;
    const totalH = piece.bounds.rows * cellSize;
    const startX = (w - totalW) / 2;
    const startY = (h - totalH) / 2;

    piece.cells.forEach(([r, c], idx) => {
      const special = idx === piece.specialIndex ? piece.specialType : null;
      drawPrismBlock(
        ctx,
        startX + c * cellSize,
        startY + r * cellSize,
        cellSize,
        piece.color,
        palette,
        { special, time: this.time }
      );
    });

    ctx.restore();
  }

  updateAndRender(dt, engine, interactionState) {
    this.time += dt;
    const palette = this.getPalette();
    const ctx = this.boardCtx;
    const { width, height, pad, cellSize } = this.boardRect;

    let simDt = dt;
    const inHitStop = this.hitStopTimer > 0;
    if (inHitStop) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      simDt = 0;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma * 11;
      shakeX = (Math.random() - 0.5) * 2 * shake;
      shakeY = (Math.random() - 0.5) * 2 * shake;
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    }

    const kRipple = 240;
    const dRipple = 19;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const o = this.cellOffsets[r][c];
        if (Math.abs(o.x) > 0.02 || Math.abs(o.y) > 0.02 || Math.abs(o.vx) > 0.05 || Math.abs(o.vy) > 0.05) {
          o.vx += (-kRipple * o.x - dRipple * o.vx) * dt;
          o.vy += (-kRipple * o.y - dRipple * o.vy) * dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
        } else {
          o.x = o.y = o.vx = o.vy = 0;
        }
      }
    }

    for (let i = this.popAnimCells.length - 1; i >= 0; i--) {
      this.popAnimCells[i].age += dt;
      if (this.popAnimCells[i].age >= this.popAnimCells[i].duration) {
        this.popAnimCells.splice(i, 1);
      }
    }

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(shakeX, shakeY);

    // Machined darkroom chassis plate
    roundRectPath(ctx, 0, 0, width, height, 16);
    ctx.fillStyle = palette.boardBg;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, 0.5, 0.5, width - 1, height - 1, 16);
    ctx.stroke();

    if (engine.feverTurns > 0) {
      const pulse = 0.55 + Math.sin(this.time * 9) * 0.45;
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.42 + pulse * 0.5})`;
      ctx.lineWidth = 3;
      roundRectPath(ctx, 2, 2, width - 4, height - 4, 14);
      ctx.stroke();
    } else if (engine.combo >= 2 && engine.comboGrace === 1) {
      const pulse = 0.5 + Math.sin(this.time * 11) * 0.5;
      ctx.strokeStyle = `rgba(255, 92, 102, ${0.28 + pulse * 0.42})`;
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, 2, 2, width - 4, height - 4, 14);
      ctx.stroke();
    }

    const ghost = interactionState?.ghost;
    const previewRows = new Set(ghost?.preview?.rows || []);
    const previewCols = new Set(ghost?.preview?.cols || []);
    const hasLinePreview = previewRows.size > 0 || previewCols.size > 0;

    // 1. CNC Machined Recessed Sockets + Directional Screen-Blended Edge Caustics
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const x = pad + c * cellSize;
        const y = pad + r * cellSize;
        const sx = x + 2;
        const sy = y + 2;
        const sw = cellSize - 4;
        const sh = cellSize - 4;
        const sr = Math.max(4, cellSize * 0.13);

        // Recessed socket well
        roundRectPath(ctx, sx, sy, sw, sh, sr);
        ctx.fillStyle = palette.socketBg;
        ctx.fill();

        // Inner top-left shadow & bottom-right machined catchlight
        ctx.save();
        roundRectPath(ctx, sx, sy, sw, sh, sr);
        ctx.clip();

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy + sh);
        ctx.lineTo(sx, sy);
        ctx.lineTo(sx + sw, sy);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx + sw, sy);
        ctx.lineTo(sx + sw, sy + sh);
        ctx.lineTo(sx, sy + sh);
        ctx.stroke();

        // Directional screen-blended stained-glass edge caustics from all 4 orthogonal neighbors!
        if (!engine.board[r][c]) {
          ctx.globalCompositeOperation = 'screen';
          // Top neighbor
          if (r > 0 && engine.board[r - 1][c]) {
            const rgb = (palette.colors[engine.board[r - 1][c].color] || palette.colors.cyan)[5];
            const g = ctx.createLinearGradient(sx, sy, sx, sy + sh * 0.65);
            g.addColorStop(0, `rgba(${rgb}, 0.2)`);
            g.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx.fillStyle = g;
            ctx.fillRect(sx, sy, sw, sh * 0.65);
          }
          // Bottom neighbor
          if (r < BOARD_SIZE - 1 && engine.board[r + 1][c]) {
            const rgb = (palette.colors[engine.board[r + 1][c].color] || palette.colors.cyan)[5];
            const g = ctx.createLinearGradient(sx, sy + sh, sx, sy + sh * 0.35);
            g.addColorStop(0, `rgba(${rgb}, 0.2)`);
            g.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx.fillStyle = g;
            ctx.fillRect(sx, sy + sh * 0.35, sw, sh * 0.65);
          }
          // Left neighbor
          if (c > 0 && engine.board[r][c - 1]) {
            const rgb = (palette.colors[engine.board[r][c - 1].color] || palette.colors.cyan)[5];
            const g = ctx.createLinearGradient(sx, sy, sx + sw * 0.65, sy);
            g.addColorStop(0, `rgba(${rgb}, 0.2)`);
            g.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx.fillStyle = g;
            ctx.fillRect(sx, sy, sw * 0.65, sh);
          }
          // Right neighbor
          if (c < BOARD_SIZE - 1 && engine.board[r][c + 1]) {
            const rgb = (palette.colors[engine.board[r][c + 1].color] || palette.colors.cyan)[5];
            const g = ctx.createLinearGradient(sx + sw, sy, sx + sw * 0.35, sy);
            g.addColorStop(0, `rgba(${rgb}, 0.2)`);
            g.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx.fillStyle = g;
            ctx.fillRect(sx + sw * 0.35, sy, sw * 0.65, sh);
          }

          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.beginPath();
          ctx.arc(x + cellSize / 2, y + cellSize / 2, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 2. Spectral Pre-Clear Dispersion Beams
    if (hasLinePreview) {
      const pulse = 0.65 + Math.sin(this.time * 12) * 0.35;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const r of previewRows) {
        const y = pad + r * cellSize;
        const grad = ctx.createLinearGradient(pad, y, width - pad, y + cellSize);
        grad.addColorStop(0, `rgba(86, 232, 255, ${0.15 * pulse})`);
        grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.26 * pulse})`);
        grad.addColorStop(1, `rgba(255, 110, 196, ${0.16 * pulse})`);
        ctx.fillStyle = grad;
        ctx.fillRect(pad, y + 2, width - pad * 2, cellSize - 4);
      }
      for (const c of previewCols) {
        const x = pad + c * cellSize;
        const grad = ctx.createLinearGradient(x, pad, x + cellSize, height - pad);
        grad.addColorStop(0, `rgba(86, 232, 255, ${0.15 * pulse})`);
        grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.26 * pulse})`);
        grad.addColorStop(1, `rgba(255, 210, 102, ${0.16 * pulse})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, pad, cellSize - 4, height - pad * 2);
      }
      ctx.restore();
    }

    // 3. Placed Prism Blocks
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = engine.board[r][c];
        if (!cell) continue;
        const off = this.cellOffsets[r][c];
        const x = pad + c * cellSize + off.x;
        const y = pad + r * cellSize + off.y;
        const willClear = previewRows.has(r) || previewCols.has(c);

        let scale = 1;
        const pop = this.popAnimCells.find((p) => p.r === r && p.c === c);
        if (pop) {
          const t = pop.age / pop.duration;
          scale = 0.72 + Math.sin(t * Math.PI * 0.72) * 0.34;
        }

        ctx.save();
        if (scale !== 1) {
          ctx.translate(x + cellSize / 2, y + cellSize / 2);
          ctx.scale(scale, scale);
          ctx.translate(-(x + cellSize / 2), -(y + cellSize / 2));
        }
        drawPrismBlock(ctx, x, y, cellSize, cell.color, palette, {
          special: cell.special,
          hp: cell.hp,
          time: this.time,
          highlight: willClear,
        });
        ctx.restore();
      }
    }

    // 4. Staggered Wave Shatter Cells
    for (let i = this.shatterCells.length - 1; i >= 0; i--) {
      const sc = this.shatterCells[i];
      if (sc.delay > 0) {
        sc.delay -= simDt;
        const x = pad + sc.c * cellSize;
        const y = pad + sc.r * cellSize;
        drawPrismBlock(ctx, x, y, cellSize, sc.color, palette, {
          special: sc.special,
          time: this.time,
          flashWhite: inHitStop,
        });
        continue;
      }

      sc.age += simDt;
      if (!sc.burstDone) {
        sc.burstDone = true;
        this._burstTriangularShards(sc.r, sc.c, sc.color);
      }
      if (sc.age >= sc.duration) {
        this.shatterCells.splice(i, 1);
        continue;
      }

      const p = sc.age / sc.duration;
      const scale = p < 0.25 ? 1 + (p / 0.25) * 0.2 : Math.max(0, 1.2 * (1 - (p - 0.25) / 0.75));
      const x = pad + sc.c * cellSize;
      const y = pad + sc.r * cellSize;

      ctx.save();
      ctx.translate(x + cellSize / 2, y + cellSize / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(x + cellSize / 2), -(y + cellSize / 2));
      drawPrismBlock(ctx, x, y, cellSize, sc.color, palette, {
        special: sc.special,
        alpha: 1 - p,
        flashWhite: p < 0.28,
        time: this.time,
      });
      ctx.restore();
    }

    // 5. Active Tool Target Reticle
    if (interactionState?.activeTool && interactionState.hoverCell) {
      const { row, col } = interactionState.hoverCell;
      if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
        const radius = interactionState.activeTool === 'bomb' ? 1 : 0;
        ctx.save();
        for (let dr = -radius; dr <= radius; dr++) {
          for (let dc = -radius; dc <= radius; dc++) {
            const rr = row + dr;
            const cc = col + dc;
            if (rr < 0 || rr >= BOARD_SIZE || cc < 0 || cc >= BOARD_SIZE) continue;
            const x = pad + cc * cellSize;
            const y = pad + rr * cellSize;
            roundRectPath(ctx, x + 2, y + 2, cellSize - 4, cellSize - 4, 7);
            ctx.fillStyle = 'rgba(255, 89, 94, 0.3)';
            ctx.fill();
            ctx.strokeStyle = '#ff6b6b';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 6. Ghost Preview + Kill-Shot Pill
    if (ghost && ghost.valid && ghost.piece) {
      ghost.piece.cells.forEach(([dr, dc], idx) => {
        const r = ghost.row + dr;
        const c = ghost.col + dc;
        const x = pad + c * cellSize;
        const y = pad + r * cellSize;
        const special = idx === ghost.piece.specialIndex ? ghost.piece.specialType : null;
        drawPrismBlock(ctx, x, y, cellSize, ghost.piece.color, palette, {
          special,
          alpha: 0.46,
          time: this.time,
          highlight: hasLinePreview,
        });
      });

      if (hasLinePreview && ghost.preview?.estimatedPoints > 0) {
        const gx = pad + (ghost.col + ghost.piece.bounds.cols / 2) * cellSize;
        const gy = Math.max(22, pad + ghost.row * cellSize - 14);
        const label = ghost.preview.willClearStage
          ? `STAGE CLEAR  +${ghost.preview.estimatedPoints.toLocaleString()}`
          : `+${ghost.preview.estimatedPoints.toLocaleString()}`;

        ctx.save();
        ctx.font = `800 11px system-ui, sans-serif`;
        const tw = ctx.measureText(label).width + 16;
        const px = Math.max(tw / 2 + 6, Math.min(width - tw / 2 - 6, gx));
        roundRectPath(ctx, px - tw / 2, gy - 11, tw, 22, 7);
        ctx.fillStyle = ghost.preview.willClearStage ? 'rgba(245, 184, 24, 0.96)' : 'rgba(10, 14, 24, 0.92)';
        ctx.fill();
        ctx.strokeStyle = ghost.preview.willClearStage ? '#fff7bd' : palette.glowAccent;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = ghost.preview.willClearStage ? '#120d02' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px, gy);
        ctx.restore();
      }
    }

    // 7. Laser Sweep Beams
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      const b = this.laserBeams[i];
      b.life += simDt;
      if (b.life >= b.maxLife) {
        this.laserBeams.splice(i, 1);
        continue;
      }
      const p = b.life / b.maxLife;
      const thick = cellSize * 0.55 * (1 - p);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.fillStyle = '#ffffff';
      if (b.orientation === 'h') {
        ctx.fillRect(pad, b.pos - thick / 2, width - pad * 2, thick);
      } else {
        ctx.fillRect(b.pos - thick / 2, pad, thick, height - pad * 2);
      }
      ctx.restore();
    }

    // 8. Chromatic Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += simDt;
      if (sw.life >= sw.maxLife) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = sw.life / sw.maxLife;
      const r = sw.radius + (sw.maxRadius - sw.radius) * (1 - Math.pow(1 - p, 3));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (sw.chromatic) {
        ctx.globalAlpha = (1 - p) * 0.52;
        ctx.lineWidth = 3.2 * (1 - p) + 1;
        ctx.strokeStyle = '#56e8ff';
        ctx.beginPath();
        ctx.arc(sw.x - 2.5, sw.y, r + 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ff4db2';
        ctx.beginPath();
        ctx.arc(sw.x + 2.5, sw.y, Math.max(2, r - 2), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = (1 - p) * 0.82;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3.8 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Lightning Bolts
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const b = this.lightningBolts[i];
      b.life += simDt;
      if (b.life >= b.maxLife) {
        this.lightningBolts.splice(i, 1);
        continue;
      }
      const alpha = 1 - b.life / b.maxLife;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#70f8ff';
      ctx.shadowColor = '#38f8ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo((b.x1 + b.x2) / 2 + (Math.random() - 0.5) * 24, (b.y1 + b.y2) / 2 + (Math.random() - 0.5) * 24);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Crystal Shards
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += simDt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += 450 * simDt;
      pt.x += pt.vx * simDt;
      pt.y += pt.vy * simDt;
      pt.rotation += pt.vRot * simDt;

      const alpha = 1 - pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotation);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      if (pt.shape === 'tri') {
        ctx.moveTo(0, -pt.size * 0.7);
        ctx.lineTo(pt.size * 0.65, pt.size * 0.55);
        ctx.lineTo(-pt.size * 0.65, pt.size * 0.55);
      } else {
        ctx.moveTo(0, -pt.size * 0.65);
        ctx.lineTo(pt.size * 0.5, 0);
        ctx.lineTo(0, pt.size * 0.65);
        ctx.lineTo(-pt.size * 0.5, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 11. Optical Glow Floating Typography (Zero chunky black stroke!)
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      const p = ft.life / ft.maxLife;
      const y = ft.y - p * 44;
      const scale = p < 0.16 ? 0.68 + (p / 0.16) * 0.42 : 1.06 - p * 0.1;

      ctx.save();
      ctx.globalAlpha = p > 0.65 ? (1 - p) / 0.35 : 1;
      ctx.translate(ft.x, y);
      ctx.scale(scale, scale);
      ctx.font = `900 ${ft.fontSize}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(4, 6, 12, 0.92)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();

    // --- OVERLAY CANVAS (Sleeps completely when idle to save GPU fillrate!) ---
    const drag = interactionState?.drag;
    const needsOverlay = Boolean(
      (drag && drag.piece) ||
        this.snapBackAnims.length > 0 ||
        engine.feverTurns > 0 ||
        engine.combo >= 3
    );

    if (!needsOverlay && !this.overlayHadContent) return;

    const octx = this.overlayCtx;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    octx.save();
    octx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    octx.clearRect(0, 0, vw, vh);

    if (!needsOverlay) {
      this.overlayHadContent = false;
      octx.restore();
      return;
    }
    this.overlayHadContent = true;

    if (engine.feverTurns > 0 || engine.combo >= 3) {
      const pulse = 0.65 + Math.sin(this.time * 6) * 0.35;
      const strength = engine.feverTurns > 0 ? 0.2 * pulse : Math.min(0.16, (engine.combo - 2) * 0.04) * pulse;
      const edgeColor = engine.feverTurns > 0 ? `rgba(255, 198, 66, ${strength})` : `rgba(86, 232, 255, ${strength})`;
      const grad = octx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.36, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, edgeColor);
      octx.fillStyle = grad;
      octx.fillRect(0, 0, vw, vh);
    }

    for (let i = this.snapBackAnims.length - 1; i >= 0; i--) {
      const sb = this.snapBackAnims[i];
      sb.age += dt;
      if (sb.age >= sb.duration) {
        this.snapBackAnims.splice(i, 1);
        continue;
      }
      const p = easeOutBack(Math.min(1, sb.age / sb.duration));
      const x = sb.fromX + (sb.toX - sb.fromX) * p;
      const y = sb.fromY + (sb.toY - sb.fromY) * p;
      const sc = 0.92 - 0.35 * (sb.age / sb.duration);
      this._drawOverlayPiece(octx, sb.piece, x, y, cellSize * sc, 0, palette, 0.85);
    }

    if (drag && drag.piece) {
      const k = 380;
      const damp = 28;
      this.dragSpring.vx += ((drag.x - this.dragSpring.x) * k - this.dragSpring.vx * damp) * dt;
      this.dragSpring.vy += ((drag.y - this.dragSpring.y) * k - this.dragSpring.vy * damp) * dt;
      this.dragSpring.x += this.dragSpring.vx * dt;
      this.dragSpring.y += this.dragSpring.vy * dt;
      this.dragSpring.scale += (1.02 - this.dragSpring.scale) * Math.min(1, dt * 18);

      const targetTilt = Math.max(-0.13, Math.min(0.13, this.dragSpring.vx * 0.00022));
      this.dragSpring.tilt += (targetTilt - this.dragSpring.tilt) * Math.min(1, dt * 16);

      this._drawOverlayPiece(
        octx,
        drag.piece,
        this.dragSpring.x,
        this.dragSpring.y,
        cellSize * this.dragSpring.scale,
        this.dragSpring.tilt,
        palette,
        0.96
      );
    }

    octx.restore();
  }

  _drawOverlayPiece(octx, piece, cx, cy, drawCell, tiltRad, palette, alpha) {
    const totalW = piece.bounds.cols * drawCell;
    const totalH = piece.bounds.rows * drawCell;

    octx.save();
    octx.translate(cx, cy);
    octx.rotate(tiltRad);
    octx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    octx.shadowBlur = 22;
    octx.shadowOffsetY = 14;

    piece.cells.forEach(([r, c], idx) => {
      const special = idx === piece.specialIndex ? piece.specialType : null;
      drawPrismBlock(
        octx,
        -totalW / 2 + c * drawCell,
        -totalH / 2 + r * drawCell,
        drawCell,
        piece.color,
        palette,
        { special, time: this.time, alpha }
      );
    });
    octx.restore();
  }
}
