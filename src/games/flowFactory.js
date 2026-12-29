/**
 * GAME #2 (AAA v5.0): FLOW FACTORY — Optical Conveyor & Color-Flow Dispatch Puzzle
 * - 3D 4-facet crystal-cut pixel tiles + outer exposure glow
 * - Animated scrolling chevron conveyor tracks (>>>) + layer-aware solvable queue
 * - Rotating turret cannons in 5-slot dock with barrel recoil, ammo arc, muzzle flash & flying plasma bolts
 * - 8 handcrafted recognizable 7x7 pixel artworks
 * - FEVER RAINBOW SWEEP (blasts fullest row ignoring outer lock, preserving exact queue solvability!)
 * - DOCK FLUSH (1/stage emergency return to conveyor rear)
 */

import { showMiniGameSummary, clearMiniGameSummary } from '../hub/miniGameSummary.js';
import { getDifficultyPreset } from '../engine/difficulty.js';

const FLOW_COLORS = {
  cyan:    { top: '#a8fbff', main: '#38e8ff', side: '#0fb2e8', dark: '#006299', glow: '56, 232, 255' },
  magenta: { top: '#ffb5e2', main: '#ff48b0', side: '#d92188', dark: '#7d0a4c', glow: '255, 72, 176' },
  amber:   { top: '#fff2a8', main: '#ffc438', side: '#e3960e', dark: '#8c5300', glow: '255, 196, 56' },
  emerald: { top: '#a8ffd8', main: '#2ce898', side: '#0eb872', dark: '#045e38', glow: '44, 232, 152' },
  violet:  { top: '#dfd0ff', main: '#9b6cff', side: '#7244d9', dark: '#3c188f', glow: '155, 108, 255' },
};

const COLOR_KEYS = Object.keys(FLOW_COLORS);

const STAGE_ARTWORKS = [
  {
    name: 'PRISM CORE',
    rows: [
      '..CCC..',
      '.CMMMC.',
      'CMAAAMC',
      'CMAAAMC',
      'CMAAAMC',
      '.CMMMC.',
      '..CCC..',
    ],
  },
  {
    name: 'CRIMSON HEART',
    rows: [
      '.MM.MM.',
      'MAMMAMM',
      'MAAAAAM',
      'MAAAAAM',
      '.MAAAM.',
      '..MAM..',
      '...M...',
    ],
  },
  {
    name: 'ROYAL CROWN',
    rows: [
      'A..A..A',
      'AA.A.AA',
      'AAAAAAA',
      'ACAMACA',
      'AAAAAAA',
      '.VVVVV.',
      '.VVVVV.',
    ],
  },
  {
    name: 'STARFIGHTER',
    rows: [
      '...C...',
      '..CCC..',
      '.CCACC.',
      'CCAAACC',
      'CVCCCV.',
      'V.M.M.V',
      '..M.M..',
    ],
  },
  {
    name: 'NEON CAT',
    rows: [
      'V.....V',
      'VV...VV',
      'VVVVVVV',
      'VAVVVAV',
      'VVVMVVV',
      '.VVVVV.',
      '..CCC..',
    ],
  },
  {
    name: 'EMERALD GEM',
    rows: [
      '..EEE..',
      '.ECCCE.',
      'ECAAACE',
      'ECAMACE',
      '.ECCCE.',
      '..EEE..',
      '...E...',
    ],
  },
  {
    name: 'BUTTERFLY',
    rows: [
      'MM...MM',
      'MAM.MAM',
      'MAACAM.',
      '.MCVCM.',
      'EE.V.EE',
      'E..V..E',
      '...V...',
    ],
  },
  {
    name: 'CYBER SKULL',
    rows: [
      '.CCCCC.',
      'CCCCCCC',
      'CVCCCV.',
      'CCCCCCC',
      '.CCACC.',
      '..C.C..',
      '..C.C..',
    ],
  },
];

const CHAR_TO_COLOR = { C: 'cyan', M: 'magenta', A: 'amber', E: 'emerald', V: 'violet' };

function drawCrystalTile(ctx, x, y, size, col, outer, armor = 0) {
  const pad = 2;
  const bx = x + pad;
  const by = y + pad;
  const bw = size - pad * 2;
  const bh = size - pad * 2;
  const bev = Math.max(3, bw * 0.2);

  ctx.fillStyle = col.main;
  ctx.fillRect(bx, by, bw, bh);

  // Top bright bevel
  ctx.fillStyle = col.top;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw - bev, by + bev);
  ctx.lineTo(bx + bev, by + bev);
  ctx.closePath();
  ctx.fill();

  // Bottom dark bevel
  ctx.fillStyle = col.dark;
  ctx.beginPath();
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx + bev, by + bh - bev);
  ctx.lineTo(bx + bw - bev, by + bh - bev);
  ctx.lineTo(bx + bw, by + bh);
  ctx.closePath();
  ctx.fill();

  // Right shaded bevel
  ctx.fillStyle = col.side;
  ctx.beginPath();
  ctx.moveTo(bx + bw, by);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw - bev, by + bh - bev);
  ctx.lineTo(bx + bw - bev, by + bev);
  ctx.closePath();
  ctx.fill();

  // Inner specular glint
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(bx + bev, by + bev, (bw - bev * 2) * 0.45, 2.5);

  if (armor > 0) {
    // Frozen armored crystal shell (requires 2 hits)
    ctx.fillStyle = 'rgba(186, 245, 255, 0.34)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#d4fdff';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    ctx.beginPath();
    ctx.moveTo(bx + 3, by + bh - 4);
    ctx.lineTo(bx + bw * 0.48, by + bh * 0.46);
    ctx.lineTo(bx + bw - 4, by + 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  if (!outer) {
    ctx.fillStyle = 'rgba(6, 9, 16, 0.42)';
    ctx.fillRect(bx, by, bw, bh);
    // Subtle locked inner diamond pin
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 3);
    ctx.lineTo(cx + 3, cy);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx - 3, cy);
    ctx.closePath();
    ctx.fill();
  } else if (armor <= 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
  }
}

export class FlowFactoryGame {
  constructor({ sound, onCoinsEarned, onHighScore, getModeBest, onProgress, onRelayTrigger, getGlobalBonus, getDifficulty, onDifficultyClear, onGoHome, onShowToast }) {
    this.sound = sound;
    this.onCoinsEarned = onCoinsEarned;
    this.onHighScore = onHighScore;
    this.getModeBest = getModeBest || (() => 0);
    this.onProgress = onProgress;
    this.onRelayTrigger = onRelayTrigger;
    this.getGlobalBonus = getGlobalBonus || (() => ({ scoreMult: 1, coinMult: 1 }));
    this.getDifficulty = getDifficulty || (() => 'standard');
    this.onDifficultyClear = onDifficultyClear;
    this.onGoHome = onGoHome;
    this.onShowToast = onShowToast;

    this.difficultyId = this.getDifficulty();
    this.dockCount = 5;
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.dpr = 1;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.time = 0;

    this.stage = 1;
    this.stageName = 'PRISM CORE';
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.fever = 0;
    this.flushCharges = 1;
    this.grid = [];
    this.dock = [null, null, null, null, null];
    this.lanes = [[], [], []];
    this.projectiles = [];
    this.muzzleFlashes = [];
    this.sweepBeams = [];
    this.particles = [];
    this.floatTexts = [];
    this.fireCooldown = 0;
    this.hitStop = 0;
    this.status = 'playing';
    this.statusTimer = 0;
    this.shake = 0;
  }

  mount(container) {
    this.root = container;
    this.root.innerHTML = `
      <div class="mini-game-shell">
        <div class="mg-hud">
          <div class="mg-stat"><span id="ffArtName">PRISM CORE</span><strong class="num" id="ffStage">ST.1</strong></div>
          <div class="mg-stat center"><span>SCORE</span><strong class="num" id="ffScore">0</strong></div>
          <div class="mg-stat right"><span>COMBO</span><strong class="num" id="ffCombo">x1</strong></div>
        </div>
        <div class="mg-telemetry-strip" id="ffColorStrip"></div>
        <div class="mg-canvas-wrap">
          <canvas id="ffCanvas" class="mg-canvas"></canvas>
        </div>
        <div class="mg-controls-bar">
          <button class="mg-action-btn accent" id="ffSweepBtn" disabled>RAINBOW 0%</button>
          <button class="mg-action-btn" id="ffFlushBtn">도크 비우기 (1)</button>
          <button class="mg-action-btn" id="ffRestartBtn">새 게임</button>
        </div>
      </div>
    `;

    this.canvasWrap = this.root.querySelector('.mg-canvas-wrap');
    this.canvas = this.root.querySelector('#ffCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.elArtName = this.root.querySelector('#ffArtName');
    this.elStage = this.root.querySelector('#ffStage');
    this.elScore = this.root.querySelector('#ffScore');
    this.elCombo = this.root.querySelector('#ffCombo');
    this.elSweepBtn = this.root.querySelector('#ffSweepBtn');
    this.elFlushBtn = this.root.querySelector('#ffFlushBtn');
    this.elColorStrip = this.root.querySelector('#ffColorStrip');

    this.elSweepBtn.addEventListener('click', () => this._triggerRainbowSweep());
    this.elFlushBtn.addEventListener('click', () => this._triggerDockFlush());
    this.root.querySelector('#ffRestartBtn').addEventListener('click', () => {
      this.sound.playClick();
      this.resetGame();
    });

    this._onPointerDown = (e) => this._handlePointer(e);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);

    this._onResize = () => this.resize();
    this._onKeyDown = (e) => {
      if (!this.root || document.querySelector('.modal-backdrop:not(.hidden)')) return;
      if (this.status !== 'playing') return;
      if (e.code === 'Digit1' || e.code === 'ArrowLeft') { e.preventDefault(); this._dispatchFromLane(0); }
      else if (e.code === 'Digit2' || e.code === 'ArrowDown') { e.preventDefault(); this._dispatchFromLane(1); }
      else if (e.code === 'Digit3' || e.code === 'ArrowRight') { e.preventDefault(); this._dispatchFromLane(2); }
      else if (e.code === 'Space') { e.preventDefault(); this._triggerRainbowSweep(); }
      else if (e.code === 'KeyF') { e.preventDefault(); this._triggerDockFlush(); }
    };
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);

    if (this.grid.length === 0) this.resetGame();
    else this._syncHud();
    this.resize();
    this.start();
  }

  unmount() {
    this.stop();
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(280, Math.floor(rect.width));
    this.h = Math.max(360, Math.floor(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  setDifficulty(diffId) {
    this.difficultyId = diffId || 'standard';
    if (this.root) this.resetGame();
  }

  _getPreset() {
    return getDifficultyPreset(this.difficultyId);
  }

  resetGame() {
    clearMiniGameSummary(this.canvasWrap);
    this.difficultyId = this.getDifficulty();
    this.stage = 1;
    this.score = 0;
    this.combo = 0;
    this.fever = 0;
    this._setupStage(1);
    this._syncHud();
  }

  _setupStage(stageNum) {
    const preset = this._getPreset();
    const cfg = preset.flow;
    this.stage = stageNum;
    this.status = 'playing';
    this.dockCount = cfg.dockSlots;
    this.flushCharges = cfg.flushCharges;
    this.dock = Array(this.dockCount).fill(null);
    this.projectiles = [];
    this.muzzleFlashes = [];
    this.sweepBeams = [];
    this.particles = [];
    this.floatTexts = [];
    this.fireCooldown = 0;

    const art = STAGE_ARTWORKS[(stageNum - 1) % STAGE_ARTWORKS.length];
    this.stageName = art.name;
    const size = 7;
    const colorCounts = {};
    this.grid = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => {
        const ch = art.rows[r]?.[c] || '.';
        if (ch === '.') return null;
        const baseColor = CHAR_TO_COLOR[ch] || 'cyan';
        const idx =
          (COLOR_KEYS.indexOf(baseColor) + Math.floor((stageNum - 1) / STAGE_ARTWORKS.length)) %
          COLOR_KEYS.length;
        const color = COLOR_KEYS[idx];
        const armor = cfg.armorRate > 0 && Math.random() < cfg.armorRate ? 1 : 0;
        colorCounts[color] = (colorCounts[color] || 0) + 1 + armor;
        return { color, locked: false, armor };
      })
    );

    const shooters = [];
    for (const [color, total] of Object.entries(colorCounts)) {
      let rem = total;
      while (rem > 0) {
        const chunk = rem >= 5 ? (Math.random() < 0.5 ? 4 : 3) : rem;
        shooters.push({ color, ammo: chunk, maxAmmo: chunk });
        rem -= chunk;
      }
    }

    const outerColors = new Set();
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.grid[r][c] && this._isOuterCell(r, c)) {
          outerColors.add(this.grid[r][c].color);
        }
      }
    }

    const outerShooters = [];
    const innerShooters = [];
    for (const s of shooters) {
      if (outerColors.has(s.color)) outerShooters.push(s);
      else innerShooters.push(s);
    }
    const shuffleArr = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    };
    shuffleArr(outerShooters);
    shuffleArr(innerShooters);

    const frontPack = outerShooters.splice(0, 3);
    const rest = outerShooters.concat(innerShooters);
    shuffleArr(rest);
    const ordered = frontPack.concat(rest);

    this.lanes = [[], [], []];
    ordered.forEach((s, idx) => this.lanes[idx % 3].push(s));
    this._syncHud();
  }

  _syncHud() {
    if (!this.elStage) return;
    this.elArtName.textContent = this.stageName;
    this.elStage.textContent = `ST.${this.stage}`;
    this.elScore.textContent = this.score.toLocaleString();
    this.elCombo.textContent = `x${Math.max(1, this.combo)}`;

    const ready = this.fever >= 100 && this.status === 'playing';
    this.elSweepBtn.disabled = !ready;
    this.elSweepBtn.textContent = ready ? 'RAINBOW SWEEP!' : `FEVER ${Math.floor(this.fever)}%`;
    this.elFlushBtn.disabled = this.flushCharges <= 0 || this.status !== 'playing' || this.dock.every((s) => !s);
    this.elFlushBtn.textContent = `도크 비우기 (${this.flushCharges})`;

    if (this.elColorStrip) {
      const preset = this._getPreset();
      const counts = { cyan: 0, magenta: 0, amber: 0, emerald: 0, violet: 0 };
      const exposed = new Set();
      let armoredLeft = 0;
      for (let r = 0; r < this.grid.length; r++) {
        for (let c = 0; c < this.grid[r].length; c++) {
          const cell = this.grid[r][c];
          if (!cell) continue;
          counts[cell.color] += 1 + (cell.armor || 0);
          if (cell.armor > 0) armoredLeft++;
          if (this._isOuterCell(r, c)) exposed.add(cell.color);
        }
      }
      const chips = COLOR_KEYS.map((key) => {
        const col = FLOW_COLORS[key];
        const n = counts[key];
        const cls = n === 0 ? 'ff-col-chip zero' : exposed.has(key) ? 'ff-col-chip exposed' : 'ff-col-chip';
        return `<span class="${cls}"><i style="background:${col.main}"></i><b class="num">${n}</b></span>`;
      }).join('');
      const armorTag = armoredLeft > 0 ? `<span class="tel-pill" style="color:#a8fbff">ICE ${armoredLeft}</span>` : '';
      this.elColorStrip.innerHTML = `<span class="tel-pill" style="color:${preset.color}">${preset.shortLabel}·D${this.dockCount}</span>${chips}${armorTag}`;
    }
  }

  _isOuterCell(r, c) {
    const n = this.grid.length;
    if (!this.grid[r][c]) return false;
    if (r === 0 || r === n - 1 || c === 0 || c === n - 1) return true;
    return !this.grid[r - 1][c] || !this.grid[r + 1][c] || !this.grid[r][c - 1] || !this.grid[r][c + 1];
  }

  _findTargetForColor(color) {
    const n = this.grid.length;
    for (let r = n - 1; r >= 0; r--) {
      for (let c = 0; c < n; c++) {
        if (this.grid[r][c]?.color === color && this._isOuterCell(r, c)) {
          return { r, c };
        }
      }
    }
    return null;
  }

  _deductMatchingAmmo(color) {
    // Keep puzzle 100% solvable when Rainbow Sweep destroys a cell: deduct 1 ammo from rear lane or dock
    for (let l = 0; l < 3; l++) {
      const lane = this.lanes[l];
      for (let i = lane.length - 1; i >= 0; i--) {
        if (lane[i].color === color) {
          lane[i].ammo -= 1;
          if (lane[i].ammo <= 0) lane.splice(i, 1);
          return;
        }
      }
    }
    for (let i = 0; i < this.dock.length; i++) {
      if (this.dock[i]?.color === color) {
        this.dock[i].ammo -= 1;
        if (this.dock[i].ammo <= 0) this.dock[i] = null;
        return;
      }
    }
  }

  _triggerRainbowSweep() {
    if (this.fever < 100 || this.status !== 'playing') return;
    // Find row with most remaining blocks
    let bestRow = -1;
    let bestCount = 0;
    for (let r = 0; r < 7; r++) {
      const cnt = this.grid[r].filter(Boolean).length;
      if (cnt > bestCount) { bestCount = cnt; bestRow = r; }
    }
    if (bestRow === -1) return;

    this.fever = 0;
    this.hitStop = 0.09;
    this.shake = 10;
    this.sound.playFever();
    this.sound.playBomb();

    const L = this._getLayout();
    const rowY = L.gridY + (bestRow + 0.5) * L.cellSize;
    this.sweepBeams.push({ y: rowY, life: 0, maxLife: 0.35 });

    let destroyed = 0;
    for (let c = 0; c < 7; c++) {
      const cell = this.grid[bestRow][c];
      if (!cell) continue;
      destroyed++;
      const col = FLOW_COLORS[cell.color];
      const tx = L.gridX + (c + 0.5) * L.cellSize;
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 190;
        this.particles.push({
          x: tx, y: rowY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
          size: 4 + Math.random() * 4, color: k % 2 ? col.top : '#ffffff', life: 0, maxLife: 0.42,
        });
      }
      this.grid[bestRow][c] = null;
      const hitsNeeded = 1 + (cell.armor || 0);
      for (let h = 0; h < hitsNeeded; h++) this._deductMatchingAmmo(cell.color);
    }

    const preset = this._getPreset();
    const bonus = Math.round(destroyed * 65 * this.stage * this.getGlobalBonus().scoreMult * preset.scoreMult);
    this.score += bonus;
    this.onHighScore?.('flow', this.score);
    this.floatTexts.push({ x: this.w / 2, y: rowY - 12, text: `RAINBOW SWEEP +${bonus}`, color: '#fde047', life: 0, maxLife: 1.0 });
    this._checkStageClear();
    this._syncHud();
  }

  _triggerDockFlush() {
    if (this.flushCharges <= 0 || this.status !== 'playing') return;
    let moved = 0;
    for (let i = 0; i < this.dock.length; i++) {
      if (this.dock[i]) {
        const s = this.dock[i];
        this.dock[i] = null;
        this.lanes[moved % 3].push({ color: s.color, ammo: s.ammo, maxAmmo: s.maxAmmo });
        moved++;
      }
    }
    if (moved === 0) return;
    this.flushCharges -= 1;
    this.sound.playVault();
    this.floatTexts.push({ x: this.w / 2, y: this.h * 0.56, text: 'DOCK FLUSHED!', color: '#56e8ff', life: 0, maxLife: 0.85 });
    this._syncHud();
  }

  _getLayout() {
    const padX = 16;
    const gridAreaSize = Math.min(this.w - padX * 2, this.h * 0.45);
    const cellSize = gridAreaSize / 7;
    const gridX = (this.w - gridAreaSize) / 2;
    const gridY = 14;

    const feverY = gridY + gridAreaSize + 10;
    const dockY = feverY + 14;
    const dockCount = this.dockCount || 5;
    const dockSlotW = Math.min(54, (this.w - 44 - (dockCount - 1) * 5) / dockCount);
    const dockGap = dockCount >= 6 ? 5 : 6;
    const dockTotalW = dockSlotW * dockCount + dockGap * (dockCount - 1);
    const dockX = (this.w - dockTotalW) / 2;

    const laneY = dockY + dockSlotW + 18;
    const laneW = Math.min(92, (this.w - 40) / 3);
    const laneGap = 10;
    const laneStartX = (this.w - (laneW * 3 + laneGap * 2)) / 2;

    return { gridX, gridY, gridAreaSize, cellSize, feverY, dockX, dockY, dockSlotW, dockGap, dockTotalW, dockCount, laneStartX, laneY, laneW, laneGap };
  }

  _handlePointer(e) {
    if (this.status !== 'playing') return;

    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const L = this._getLayout();

    if (y >= L.laneY - 10) {
      for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
        const lx = L.laneStartX + laneIdx * (L.laneW + L.laneGap);
        if (x >= lx - 6 && x <= lx + L.laneW + 6) {
          this._dispatchFromLane(laneIdx);
          return;
        }
      }
    }
  }

  _dispatchFromLane(laneIdx) {
    const lane = this.lanes[laneIdx];
    if (!lane || lane.length === 0) return;
    const emptyDock = this.dock.findIndex((s) => s === null);
    if (emptyDock === -1) {
      this.sound.playInvalid();
      this.shake = 6;
      return;
    }

    const shooter = lane.shift();
    this.dock[emptyDock] = { ...shooter, recoil: 0, angle: -Math.PI / 2 };
    this.sound.playPickup();
    this._syncHud();
  }

  _checkStageClear() {
    let remaining = 0;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) if (this.grid[r][c]) remaining++;
    }
    if (remaining === 0) {
      const preset = this._getPreset();
      const { scoreMult, coinMult } = this.getGlobalBonus();
      const reward = Math.round((18 + this.stage * 5) * coinMult * preset.coinMult);
      this.score += Math.round(320 * this.stage * scoreMult * preset.scoreMult);
      this.onHighScore?.('flow', this.score);
      this.onCoinsEarned?.(reward, `FLOW [${this.stageName}] CLEAR! +${reward} 코인`);
      this.onProgress?.('flow', 'stage', 1);
      if (this.stage >= 3) this.onDifficultyClear?.('flow', this.difficultyId);
      this.sound.playStageClear();
      this.status = 'stageclear';
      this.statusTimer = 1.3;
      this._syncHud();
      return true;
    }
    return false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const step = (now) => {
      if (!this.running) return;
      if (document.hidden) {
        this.lastTime = now;
        this.rafId = requestAnimationFrame(step);
        return;
      }
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this._syncHud();
      }
    }

    for (const s of this.dock) {
      if (s && s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 11);
    }

    // Update flying plasma bolts
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.p += dt * 11.5;
      if (pr.p >= 1) {
        for (let k = 0; k < 7; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 55 + Math.random() * 155;
          this.particles.push({
            x: pr.tx, y: pr.ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 35,
            size: 3 + Math.random() * 4, color: k % 2 ? pr.hi : pr.color, life: 0, maxLife: 0.34,
          });
        }
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      this.muzzleFlashes[i].life += dt;
      if (this.muzzleFlashes[i].life >= this.muzzleFlashes[i].maxLife) this.muzzleFlashes.splice(i, 1);
    }
    for (let i = this.sweepBeams.length - 1; i >= 0; i--) {
      this.sweepBeams[i].life += dt;
      if (this.sweepBeams[i].life >= this.sweepBeams[i].maxLife) this.sweepBeams.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      this.floatTexts[i].life += dt;
      this.floatTexts[i].y -= 36 * dt;
      if (this.floatTexts[i].life >= this.floatTexts[i].maxLife) this.floatTexts.splice(i, 1);
    }

    if (this.status === 'stageclear') {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) this._setupStage(this.stage + 1);
      return;
    }
    if (this.status !== 'playing') return;

    this.fireCooldown -= dt;
    if (this.fireCooldown <= 0) {
      const L = this._getLayout();
      let fired = false;

      for (let i = 0; i < this.dock.length; i++) {
        const s = this.dock[i];
        if (!s) continue;

        const target = this._findTargetForColor(s.color);
        if (target) {
          const preset = this._getPreset();
          const targetCell = this.grid[target.r][target.c];
          const crackedArmor = (targetCell.armor || 0) > 0;
          if (crackedArmor) {
            targetCell.armor -= 1;
          } else {
            this.grid[target.r][target.c] = null;
          }
          s.ammo -= 1;
          s.recoil = 1;
          fired = true;

          this.combo += 1;
          this.comboTimer = 1.65;
          this.fever = Math.min(100, this.fever + (5 + Math.min(7, Math.floor(this.combo / 2))) * preset.flow.feverMult);

          const { scoreMult } = this.getGlobalBonus();
          const pts = Math.round((25 + Math.min(90, this.combo * 5)) * scoreMult * preset.scoreMult);
          this.score += pts;
          this.onHighScore?.('flow', this.score);

          const sx = L.dockX + i * (L.dockSlotW + L.dockGap) + L.dockSlotW / 2;
          const sy = L.dockY + L.dockSlotW / 2;
          const tx = L.gridX + (target.c + 0.5) * L.cellSize;
          const ty = L.gridY + (target.r + 0.5) * L.cellSize;
          s.angle = Math.atan2(ty - sy, tx - sx);
          if (crackedArmor) {
            this.floatTexts.push({ x: tx, y: ty - 6, text: 'CRACK!', color: '#a8fbff', life: 0, maxLife: 0.55 });
          }

          const col = FLOW_COLORS[s.color];
          this.projectiles.push({ sx, sy, tx, ty, p: 0, color: col.main, hi: col.top });
          this.muzzleFlashes.push({
            x: sx + Math.cos(s.angle) * 18,
            y: sy + Math.sin(s.angle) * 18,
            color: col.top,
            life: 0,
            maxLife: 0.08,
          });

          this.sound.playClear(1, Math.min(10, 1 + Math.floor(this.combo / 3)), (target.c - 3) / 3);
          this.shake = Math.min(5, this.shake + 1.4);

          if (s.ammo <= 0) {
            this.dock[i] = null;
            this.floatTexts.push({ x: sx, y: sy - 12, text: 'EMPTY', color: '#86efac', life: 0, maxLife: 0.6 });
          }

          this._syncHud();
          break;
        }
      }

      this.fireCooldown = fired ? 0.1 : 0.08;

      if (this._checkStageClear()) return;

      if (!fired && this.dock.every((s) => s !== null)) {
        const anyCanShoot = this.dock.some((s) => Boolean(this._findTargetForColor(s.color)));
        if (!anyCanShoot && this.flushCharges <= 0 && this.fever < 100) {
          this.status = 'gameover';
          this.sound.playGameOver();
          if (this.stage >= 2) this.onRelayTrigger?.('flow', `STAGE ${this.stage} 돌파!`);
          this._syncHud();
          this.render();
          showMiniGameSummary({
            hostWrap: this.canvasWrap,
            sound: this.sound,
            gameId: 'flow',
            title: 'FLOW FACTORY',
            modeLabel: `${this._getPreset().label} · ST.${this.stage} · ${this.stageName}`,
            score: this.score,
            bestScore: this.getModeBest('flow'),
            highlightLabel: `STAGE ${this.stage} (${this.stageName}) 도달`,
            chain: Math.max(1, this.combo),
            accentColor: '#fbbf24',
            canvas: this.canvas,
            onRetry: () => this.resetGame(),
            onGoHome: this.onGoHome,
            onShowToast: this.onShowToast,
          });
        }
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const L = this._getLayout();

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const bg = ctx.createRadialGradient(this.w / 2, L.gridY + L.gridAreaSize / 2, 20, this.w / 2, this.h / 2, this.h * 0.78);
    bg.addColorStop(0, '#10182b');
    bg.addColorStop(1, '#070a12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // Optical matrix chassis
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(L.gridX - 6, L.gridY - 6, L.gridAreaSize + 12, L.gridAreaSize + 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.strokeRect(L.gridX - 6, L.gridY - 6, L.gridAreaSize + 12, L.gridAreaSize + 12);

    // 7x7 3D Crystal Pixel Matrix
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const x = L.gridX + c * L.cellSize;
        const y = L.gridY + r * L.cellSize;
        ctx.fillStyle = '#111829';
        ctx.fillRect(x + 2, y + 2, L.cellSize - 4, L.cellSize - 4);

        const cell = this.grid[r][c];
        if (!cell) continue;
        drawCrystalTile(ctx, x, y, L.cellSize, FLOW_COLORS[cell.color], this._isOuterCell(r, c), cell.armor || 0);
      }
    }

    // Fever Gauge Rail above Dock
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(L.dockX, L.feverY, L.dockTotalW, 5);
    const feverGrad = ctx.createLinearGradient(L.dockX, L.feverY, L.dockX + L.dockTotalW, L.feverY);
    feverGrad.addColorStop(0, '#38e8ff');
    feverGrad.addColorStop(0.5, '#ff48b0');
    feverGrad.addColorStop(1, '#fde047');
    ctx.fillStyle = feverGrad;
    ctx.fillRect(L.dockX, L.feverY, L.dockTotalW * (this.fever / 100), 5);

    // Dynamic 4/5/6-Slot Turret Orbit Dock
    for (let i = 0; i < L.dockCount; i++) {
      const dx = L.dockX + i * (L.dockSlotW + L.dockGap);
      const dy = L.dockY;
      const cx = dx + L.dockSlotW / 2;
      const cy = dy + L.dockSlotW / 2;

      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(dx, dy, L.dockSlotW, L.dockSlotW);
      ctx.strokeStyle = 'rgba(86,232,255,0.22)';
      ctx.strokeRect(dx, dy, L.dockSlotW, L.dockSlotW);

      const s = this.dock[i];
      if (s) {
        const col = FLOW_COLORS[s.color];
        const ang = s.angle ?? -Math.PI / 2;
        const recoil = (s.recoil || 0) * 5;

        // Ammo radial arc
        ctx.strokeStyle = col.top;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, L.dockSlotW * 0.39, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (s.ammo / s.maxAmmo));
        ctx.stroke();

        // Rotating turret barrel
        ctx.save();
        ctx.translate(cx - Math.cos(ang) * recoil, cy - Math.sin(ang) * recoil);
        ctx.rotate(ang);
        ctx.fillStyle = col.top;
        ctx.fillRect(4, -4, 15, 8);
        ctx.fillStyle = col.main;
        ctx.beginPath();
        ctx.arc(0, 0, L.dockSlotW * 0.27, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#070a12';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(s.ammo), cx, cy + 0.5);
      }
    }

    // 3 Animated Chevron Conveyor Lanes
    const beltOffset = (this.time * 46) % 18;
    for (let l = 0; l < 3; l++) {
      const lx = L.laneStartX + l * (L.laneW + L.laneGap);
      const lh = this.h - L.laneY - 8;
      const lane = this.lanes[l];

      ctx.save();
      ctx.beginPath();
      ctx.rect(lx, L.laneY, L.laneW, lh);
      ctx.clip();

      ctx.fillStyle = 'rgba(12, 17, 30, 0.88)';
      ctx.fillRect(lx, L.laneY, L.laneW, lh);

      // Scrolling conveyor chevrons (moving upward toward dispatch gate!)
      ctx.strokeStyle = 'rgba(86, 232, 255, 0.1)';
      ctx.lineWidth = 1.5;
      for (let cy = L.laneY + lh + 18 - beltOffset; cy > L.laneY - 18; cy -= 18) {
        ctx.beginPath();
        ctx.moveTo(lx + 12, cy + 6);
        ctx.lineTo(lx + L.laneW / 2, cy - 2);
        ctx.lineTo(lx + L.laneW - 12, cy + 6);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeRect(lx, L.laneY, L.laneW, lh);

      // Top dispatch gate pulse line
      ctx.fillStyle = 'rgba(86, 232, 255, 0.35)';
      ctx.fillRect(lx + 4, L.laneY, L.laneW - 8, 2);

      const visible = lane.slice(0, 3);
      visible.forEach((s, idx) => {
        const sy = L.laneY + 8 + idx * 45;
        const sh = idx === 0 ? 39 : 33;
        const pad = idx === 0 ? 6 : 12;
        const col = FLOW_COLORS[s.color];

        ctx.globalAlpha = idx === 0 ? 1 : 0.45;
        drawCrystalTile(ctx, lx + pad - 2, sy - 2, sh + 4, col, true);
        // Stretch fill cleanly across lane width
        ctx.fillStyle = col.main;
        ctx.fillRect(lx + pad, sy, L.laneW - pad * 2, sh);
        ctx.fillStyle = col.top;
        ctx.fillRect(lx + pad, sy, L.laneW - pad * 2, 4);
        ctx.fillStyle = col.dark;
        ctx.fillRect(lx + pad, sy + sh - 4, L.laneW - pad * 2, 4);

        if (idx === 0) {
          const canFire = Boolean(this._findTargetForColor(s.color));
          const pulse = 0.65 + Math.sin(this.time * 8) * 0.35;
          ctx.strokeStyle = canFire ? `rgba(255,255,255,${pulse})` : 'rgba(255,255,255,0.22)';
          ctx.lineWidth = canFire ? 2.2 : 1;
          ctx.strokeRect(lx + pad, sy, L.laneW - pad * 2, sh);
          ctx.lineWidth = 1;
        }

        ctx.fillStyle = '#070a12';
        ctx.font = `900 ${idx === 0 ? 15 : 12}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(s.ammo), lx + L.laneW / 2, sy + sh / 2);
        ctx.globalAlpha = 1;
      });
    }

    // Rainbow Sweep Beams
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const sb of this.sweepBeams) {
      const a = 1 - sb.life / sb.maxLife;
      const g = ctx.createLinearGradient(L.gridX, sb.y, L.gridX + L.gridAreaSize, sb.y);
      g.addColorStop(0, '#38e8ff');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(1, '#fde047');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.fillRect(L.gridX, sb.y - L.cellSize * 0.45 * a, L.gridAreaSize, L.cellSize * 0.9 * a);
    }

    // Flying plasma bolts with glowing neon trails
    for (const pr of this.projectiles) {
      const p = Math.min(1, pr.p);
      const prevP = Math.max(0, p - 0.32);
      const x = pr.sx + (pr.tx - pr.sx) * p;
      const y = pr.sy + (pr.ty - pr.sy) * p;
      const px = pr.sx + (pr.tx - pr.sx) * prevP;
      const py = pr.sy + (pr.ty - pr.sy) * prevP;

      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Muzzle flashes
    for (const mf of this.muzzleFlashes) {
      const a = 1 - mf.life / mf.maxLife;
      ctx.fillStyle = mf.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(mf.x, mf.y, 11 * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Particles & Floating Texts
    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const ft of this.floatTexts) {
      ctx.globalAlpha = 1 - ft.life / ft.maxLife;
      ctx.fillStyle = ft.color;
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    if (this.status === 'stageclear') {
      ctx.fillStyle = 'rgba(6, 9, 16, 0.72)';
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.fillStyle = '#86efac';
      ctx.font = '900 25px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${this.stageName} CLEAR!`, this.w / 2, this.h * 0.44);
      ctx.fillStyle = '#f3f6fc';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText('다음 픽셀 아트워크 로딩 중...', this.w / 2, this.h * 0.52);
    }

    ctx.restore();
  }
}
