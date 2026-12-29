/**
 * GAME #4 (AAA v5.0): ORB MERGE — Sacred Geometry Physics Crystal Merge
 * - 10-Tier Sacred Geometry Crystal Cores (zero plain numbers!) + Supernova 12-ray corona
 * - Squash-and-stretch spring bounce physics (sx/sy) on impacts & merges
 * - Raycast landing preview ghost ring + high-velocity optical impact sparks
 * - FEVER MERGE x2 gauge (8s x2 score + rapid drop!)
 * - LASER ZAP tool (vaporizes up to 3 lowest-tier clutter orbs with vertical laser beams)
 * - SHAKE JAR impulse tool + live overflow countdown bar
 */

import { showMiniGameSummary, clearMiniGameSummary } from '../hub/miniGameSummary.js';
import { getDifficultyPreset } from '../engine/difficulty.js';

const ORB_TIERS = [
  { r: 14, color: '#56e8ff', hi: '#d4fdff', dark: '#005d94', pts: 12 },
  { r: 19, color: '#38e298', hi: '#c2ffe3', dark: '#056e40', pts: 28 },
  { r: 24, color: '#a77dff', hi: '#eadcff', dark: '#461ba6', pts: 60 },
  { r: 30, color: '#ff5eb5', hi: '#ffc9e8', dark: '#8f0d56', pts: 120 },
  { r: 36, color: '#ff785a', hi: '#ffd0c4', dark: '#9e1f14', pts: 240 },
  { r: 42, color: '#f5b818', hi: '#fff6c2', dark: '#8f5800', pts: 450 },
  { r: 48, color: '#38bdf8', hi: '#daf4ff', dark: '#064e75', pts: 820 },
  { r: 55, color: '#e879f9', hi: '#fce8ff', dark: '#75157d', pts: 1500 },
  { r: 62, color: '#f43f5e', hi: '#ffe4e8', dark: '#7a0f2e', pts: 2800 },
  { r: 69, color: '#fde047', hi: '#ffffff', dark: '#965a05', pts: 5500 },
];

function drawSacredGeometry(ctx, r, tier, time) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = Math.max(1.1, r * 0.045);

  const g = r * 0.56;
  ctx.save();
  if (tier === 0) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (tier === 1) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const px = Math.cos(a) * g;
      const py = Math.sin(a) * g;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (tier === 2) {
    ctx.beginPath();
    ctx.moveTo(0, -g); ctx.lineTo(g * 0.78, 0); ctx.lineTo(0, g); ctx.lineTo(-g * 0.78, 0);
    ctx.closePath();
    ctx.stroke();
  } else if (tier === 3) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? g : g * 0.38;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (tier === 4) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? g : g * 0.44;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (tier === 5) {
    for (const scale of [1, 0.55]) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * g * scale;
        const py = Math.sin(a) * g * scale;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else if (tier === 6) {
    // Hexagram (2 interlaced triangles)
    for (const rot of [-Math.PI / 2, Math.PI / 2]) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + rot;
        const px = Math.cos(a) * g;
        const py = Math.sin(a) * g;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else if (tier === 7) {
    ctx.rotate(time * 0.4);
    for (const rot of [0, Math.PI / 4]) {
      ctx.strokeRect(-g * 0.65, -g * 0.65, g * 1.3, g * 1.3);
      ctx.rotate(rot);
    }
  } else if (tier === 8) {
    ctx.rotate(time * 0.9);
    ctx.beginPath();
    ctx.ellipse(0, 0, g, g * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, g, g * 0.42, Math.PI / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Supernova Core Sun
    ctx.rotate(time * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const rad = i % 2 === 0 ? g * 1.1 : g * 0.52;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export class OrbMergeGame {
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
    this.maxReachedTier = 0;
    this.clearedDiffNotified = false;
    this.windTimer = 5;
    this.windActive = 0;
    this.windDir = 1;
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.dpr = 1;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.time = 0;
    this.initialized = false;
    this.keys = { left: false, right: false, shift: false };
    this.dangerOffender = null;
  }

  mount(container) {
    this.root = container;
    this.root.innerHTML = `
      <div class="mini-game-shell">
        <div class="mg-hud">
          <div class="mg-stat"><span>FEVER</span><strong class="num" id="omFever">0%</strong></div>
          <div class="mg-stat center"><span>SCORE</span><strong class="num" id="omScore">0</strong></div>
          <div class="mg-stat right"><span>CHAIN</span><strong class="num" id="omChain">x1</strong></div>
        </div>
        <div class="mg-canvas-wrap">
          <canvas id="omCanvas" class="mg-canvas"></canvas>
        </div>
        <div class="mg-telemetry-strip om-evo-strip" id="omEvoStrip"></div>
        <div class="mg-controls-bar">
          <button class="mg-action-btn accent" id="omZapBtn">레이저 잽 (1)</button>
          <button class="mg-action-btn" id="omShakeBtn">흔들기 (2)</button>
          <button class="mg-action-btn" id="omRestartBtn">새 게임</button>
        </div>
      </div>
    `;

    this.canvasWrap = this.root.querySelector('.mg-canvas-wrap');
    this.canvas = this.root.querySelector('#omCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.elFever = this.root.querySelector('#omFever');
    this.elScore = this.root.querySelector('#omScore');
    this.elChain = this.root.querySelector('#omChain');
    this.elZapBtn = this.root.querySelector('#omZapBtn');
    this.elShakeBtn = this.root.querySelector('#omShakeBtn');
    this.elEvoStrip = this.root.querySelector('#omEvoStrip');

    this.elZapBtn.addEventListener('click', () => this._triggerLaserZap());
    this.elShakeBtn.addEventListener('click', () => this._triggerJarShake());
    this.root.querySelector('#omRestartBtn').addEventListener('click', () => {
      this.sound.playClick();
      this.resetGame();
    });

    this._onPointerDown = (e) => {
      if (this.status !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      if (e.clientX - rect.left <= 64 && e.clientY - rect.top <= 64) {
        this._triggerHoldSwap();
        return;
      }
      this.aiming = true;
      this._updateAimX(e);
    };
    this._onPointerMove = (e) => {
      if (this.status !== 'playing') return;
      this._updateAimX(e);
    };
    this._onPointerUp = (e) => {
      if (!this.aiming || this.status !== 'playing') return;
      this.aiming = false;
      this._updateAimX(e);
      this._dropCurrentOrb();
    };
    this._onPointerCancel = () => { this.aiming = false; };
    this._onResize = () => this.resize();
    this._onKeyDown = (e) => {
      if (!this.root || document.querySelector('.modal-backdrop:not(.hidden)')) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { this.keys.left = true; e.preventDefault(); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { this.keys.right = true; e.preventDefault(); }
      else if (e.key === 'Shift') { this.keys.shift = true; }
      else if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') && this.status === 'playing') {
        e.preventDefault();
        this._dropCurrentOrb();
      } else if (e.code === 'KeyC' && this.status === 'playing') {
        e.preventDefault();
        this._triggerHoldSwap();
      } else if (e.code === 'Digit1' && this.status === 'playing') {
        this._triggerLaserZap();
      } else if (e.code === 'Digit2' && this.status === 'playing') {
        this._triggerJarShake();
      }
    };
    this._onKeyUp = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      else if (e.key === 'Shift') this.keys.shift = false;
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.resize();
    if (!this.initialized) {
      this.resetGame();
      this.initialized = true;
    } else {
      this._syncHud();
    }
    this.start();
  }

  unmount() {
    this.stop();
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.keys.left = false;
    this.keys.right = false;
    this.keys.shift = false;
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(280, Math.floor(rect.width));
    this.h = Math.max(360, Math.floor(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.dangerY = 76;
  }

  setDifficulty(diffId) {
    this.difficultyId = diffId || 'standard';
    if (this.root) this.resetGame();
  }

  _getPreset() {
    return getDifficultyPreset(this.difficultyId);
  }

  _getChamberBounds() {
    const pad = 12 + (this._getPreset().merge.narrowPad || 0);
    return { padL: pad, padR: (this.w || 340) - pad, floorY: (this.h || 420) - 12 };
  }

  resetGame() {
    clearMiniGameSummary(this.canvasWrap);
    this.difficultyId = this.getDifficulty();
    const cfg = this._getPreset().merge;
    this.status = 'playing';
    this.score = 0;
    this.chain = 0;
    this.chainTimer = 0;
    this.fever = 0;
    this.feverTimer = 0;
    this.feverScoreAcc = 0;
    this.mergesCount = 0;
    this.shakeCharges = cfg.shakeStart;
    this.zapCharges = cfg.zapStart;
    this.maxReachedTier = 0;
    this.clearedDiffNotified = false;
    this.windTimer = 5.5;
    this.windActive = 0;
    this.windDir = 1;
    this.dangerTimer = 0;
    this.dropCooldown = 0;
    this.aiming = false;
    this.aimX = (this.w || 340) / 2;
    this.holdTier = null;
    this.holdUsedThisDrop = false;
    this.currentTier = Math.floor(Math.random() * Math.min(3, cfg.dropMaxTier));
    this.nextTier = Math.floor(Math.random() * cfg.dropMaxTier);
    this.orbs = [];
    if (cfg.prefill > 0) {
      const { padL, padR, floorY } = this._getChamberBounds();
      const span = Math.max(80, padR - padL - 56);
      for (let i = 0; i < cfg.prefill; i++) {
        const tier = i % 3;
        const spec = ORB_TIERS[tier];
        const x = padL + 28 + (span * (i + 0.5)) / cfg.prefill;
        this.orbs.push({
          x, y: floorY - spec.r, vx: 0, vy: 0,
          r: spec.r, tier, age: 1.2, merged: false, sx: 1, sy: 1, svx: 0, svy: 0,
        });
        this.maxReachedTier = Math.max(this.maxReachedTier, tier);
      }
    }
    this.particles = [];
    this.sparks = [];
    this.zapBeams = [];
    this.rings = [];
    this.shake = 0;
    this._syncHud();
  }

  _syncHud() {
    if (!this.elScore) return;
    this.elScore.textContent = this.score.toLocaleString();
    this.elChain.textContent = `x${Math.max(1, this.chain)}`;
    this.elFever.textContent =
      this.feverTimer > 0 ? `×2 (${this.feverTimer.toFixed(1)}s)` : `${Math.floor(this.fever)}%`;
    this.elZapBtn.textContent = `레이저 잽 (${this.zapCharges})`;
    this.elZapBtn.disabled = this.zapCharges <= 0 || this.status !== 'playing' || this.orbs.length === 0;
    this.elShakeBtn.textContent = `흔들기 (${this.shakeCharges})`;
    this.elShakeBtn.disabled = this.shakeCharges <= 0 || this.status !== 'playing';
    if (this.elEvoStrip) {
      const preset = this._getPreset();
      const nodes = ORB_TIERS.map((t, idx) => {
        const reached = idx <= this.maxReachedTier;
        const active = idx === this.currentTier;
        const cls = `om-evo-dot${reached ? ' reached' : ''}${active ? ' current' : ''}`;
        return `<span class="${cls}" style="--orb-c:${t.color}" title="Tier ${idx + 1}"></span>`;
      }).join('');
      const windTag = preset.merge.wind ? `<span class="tel-pill warn">WIND</span>` : '';
      this.elEvoStrip.innerHTML = `<span class="tel-pill" style="color:${preset.color}">${preset.shortLabel}</span><span class="om-evo-track">${nodes}</span>${windTag}`;
    }
  }

  _updateAimX(e) {
    const rect = this.canvas.getBoundingClientRect();
    const r = ORB_TIERS[this.currentTier].r;
    const { padL, padR } = this._getChamberBounds();
    const x = e.clientX - rect.left;
    this.aimX = Math.max(padL + r + 2, Math.min(padR - r - 2, x));
  }

  _triggerHoldSwap() {
    if (this.status !== 'playing' || this.holdUsedThisDrop) return;
    const cfg = this._getPreset().merge;
    this.sound.playVault?.();
    if (this.holdTier === null) {
      this.holdTier = this.currentTier;
      this.currentTier = this.nextTier;
      this.nextTier = Math.floor(Math.random() * cfg.dropMaxTier);
    } else {
      const tmp = this.currentTier;
      this.currentTier = this.holdTier;
      this.holdTier = tmp;
    }
    this.holdUsedThisDrop = true;
    const r = ORB_TIERS[this.currentTier].r;
    const { padL, padR } = this._getChamberBounds();
    this.aimX = Math.max(padL + r + 2, Math.min(padR - r - 2, this.aimX));
    this._syncHud();
  }

  _dropCurrentOrb() {
    if (this.dropCooldown > 0) return;
    const cfg = this._getPreset().merge;
    const tier = this.currentTier;
    const r = ORB_TIERS[tier].r;
    this.orbs.push({
      x: this.aimX,
      y: 44,
      vx: (Math.random() - 0.5) * 6,
      vy: 30,
      r,
      tier,
      age: 0,
      merged: false,
      sx: 0.88,
      sy: 1.14,
      svx: 0,
      svy: 0,
    });
    this.maxReachedTier = Math.max(this.maxReachedTier, tier);
    this.sound.playPlace(tier + 1, (this.aimX - this.w / 2) / (this.w / 2));
    this.currentTier = this.nextTier;
    this.nextTier = Math.floor(Math.random() * cfg.dropMaxTier);
    this.holdUsedThisDrop = false;
    this.dropCooldown = this.feverTimer > 0 ? 0.18 : 0.32;
    this._syncHud();
  }

  _triggerLaserZap() {
    if (this.zapCharges <= 0 || this.status !== 'playing' || this.orbs.length === 0) return;
    const candidates = this.orbs
      .slice()
      .sort((a, b) => a.tier - b.tier)
      .slice(0, 3);
    if (candidates.length === 0) return;

    this.zapCharges -= 1;
    const victimSet = new Set(candidates);
    for (const v of candidates) {
      this.zapBeams.push({ x: v.x, y: v.y, color: ORB_TIERS[v.tier].hi, life: 0, maxLife: 0.28 });
      this.rings.push({ x: v.x, y: v.y, r: v.r * 0.4, maxR: v.r * 2.2, color: '#56e8ff', life: 0, maxLife: 0.28 });
      this.score += 35;
    }
    this.orbs = this.orbs.filter((o) => !victimSet.has(o));
    this.sound.playClear(2, 6);
    this.shake = 6;
    this._syncHud();
  }

  _triggerJarShake() {
    if (this.shakeCharges <= 0 || this.status !== 'playing') return;
    this.shakeCharges -= 1;
    this.shake = 12;
    this.sound.playBomb();
    for (const o of this.orbs) {
      o.vx += (Math.random() - 0.5) * 240;
      o.vy -= 145 + Math.random() * 110;
      o.sx = 1.18;
      o.sy = 0.84;
    }
    this._syncHud();
  }

  _computeRaycastLandingY() {
    const r = ORB_TIERS[this.currentTier].r;
    let landY = this.h - 12 - r;
    for (const o of this.orbs) {
      const dx = Math.abs(this.aimX - o.x);
      const sumR = r + o.r;
      if (dx < sumR) {
        const dy = Math.sqrt(sumR * sumR - dx * dx);
        const candY = o.y - dy;
        if (candY < landY && candY > 44) {
          landY = candY;
        }
      }
    }
    return landY;
  }

  _spawnImpactSparks(x, y, nx, ny, color) {
    for (let i = 0; i < 5; i++) {
      const spread = (Math.random() - 0.5) * 1.4;
      const baseA = Math.atan2(ny, nx) + spread;
      const sp = 75 + Math.random() * 140;
      this.sparks.push({ x, y, vx: Math.cos(baseA) * sp, vy: Math.sin(baseA) * sp, color, life: 0, maxLife: 0.18 });
    }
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
      const dt = Math.min(0.04, (now - this.lastTime) / 1000);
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
    if (this.dropCooldown > 0) this.dropCooldown -= dt;

    if (this.feverTimer > 0) {
      this.feverTimer -= dt;
      if (this.feverTimer <= 0) {
        this.feverTimer = 0;
        const cBonus = Math.min(25, Math.max(5, Math.round((this.feverScoreAcc / 220) * this.getGlobalBonus().coinMult)));
        this.feverScoreAcc = 0;
        this.onCoinsEarned?.(cBonus, `FEVER MERGE 보너스! +${cBonus} 코인`);
      }
      this._syncHud();
    } else if (this.fever > 0 && this.chainTimer <= 0) {
      this.fever = Math.max(0, this.fever - dt * 6);
    }

    if (this.chainTimer > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) {
        this.chain = 0;
        this._syncHud();
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life >= s.maxLife) this.sparks.splice(i, 1);
    }
    for (let i = this.zapBeams.length - 1; i >= 0; i--) {
      this.zapBeams[i].life += dt;
      if (this.zapBeams[i].life >= this.zapBeams[i].maxLife) this.zapBeams.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life += dt;
      if (this.rings[i].life >= this.rings[i].maxLife) this.rings.splice(i, 1);
    }

    if (this.status !== 'playing') return;

    const preset = this._getPreset();
    const cfg = preset.merge;
    const { padL, padR, floorY } = this._getChamberBounds();

    // Smooth keyboard aim (Shift for precision slow-aim)
    if (this.keys.left || this.keys.right) {
      const spd = this.keys.shift ? 130 : 320;
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const r = ORB_TIERS[this.currentTier].r;
      this.aimX = Math.max(padL + r + 2, Math.min(padR - r - 2, this.aimX + dir * spd * dt));
    }

    // Eclipse Crosswind gust cycle (2.5s gust every 7s)
    if (cfg.wind) {
      if (this.windActive > 0) {
        this.windActive = Math.max(0, this.windActive - dt);
      } else {
        this.windTimer -= dt;
        if (this.windTimer <= 0) {
          this.windTimer = 7.0;
          this.windActive = 2.5;
          this.windDir = Math.random() < 0.5 ? -1 : 1;
        }
      }
    } else {
      this.windActive = 0;
    }

    // Squash & stretch spring update
    for (const o of this.orbs) {
      o.svx += ((1 - o.sx) * 180 - o.svx * 14) * dt;
      o.svy += ((1 - o.sy) * 180 - o.svy * 14) * dt;
      o.sx += o.svx * dt;
      o.sy += o.svy * dt;
    }

    const subSteps = 4;
    const sdt = dt / subSteps;
    const toSpawn = [];

    for (let step = 0; step < subSteps; step++) {
      for (const o of this.orbs) {
        if (o.merged) continue;
        o.age += sdt;
        o.vy += cfg.gravity * sdt;
        if (this.windActive > 0) {
          o.vx += this.windDir * 110 * sdt;
        }
        o.vx *= 0.996;
        o.x += o.vx * sdt;
        o.y += o.vy * sdt;

        if (Math.abs(o.vx) < 6 && Math.abs(o.vy) < 8 && o.y + o.r >= floorY - 1.5) {
          o.vx *= 0.85;
          o.vy = 0;
        }

        if (o.x - o.r < padL) { o.x = padL + o.r; o.vx = Math.abs(o.vx) < 24 ? 0 : Math.abs(o.vx) * 0.28; }
        if (o.x + o.r > padR) { o.x = padR - o.r; o.vx = Math.abs(o.vx) < 24 ? 0 : -Math.abs(o.vx) * 0.28; }
        if (o.y + o.r > floorY) {
          if (o.vy > 110) {
            o.sx = 1.2; o.sy = 0.82;
            if (step === 0) {
              this._spawnImpactSparks(o.x, floorY, 0, -1, ORB_TIERS[o.tier].hi);
              this.sound.playBump?.(o.vy, (o.x / Math.max(1, this.w)) * 2 - 1);
            }
          }
          o.y = floorY - o.r;
          o.vy = Math.abs(o.vy) < 34 ? 0 : -Math.abs(o.vy) * 0.22;
          o.vx *= 0.92;
        }
      }

      for (let i = 0; i < this.orbs.length; i++) {
        const a = this.orbs[i];
        if (a.merged) continue;
        for (let j = i + 1; j < this.orbs.length; j++) {
          const b = this.orbs[j];
          if (b.merged) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const minDist = a.r + b.r;

          if (dist < minDist) {
            if (a.tier === b.tier) {
              a.merged = true;
              b.merged = true;
              toSpawn.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, tier: a.tier + 1 });
              break;
            }

            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const slop = 0.4;
            const invA = 1 / Math.max(100, a.r * a.r);
            const invB = 1 / Math.max(100, b.r * b.r);
            const invSum = invA + invB;

            if (overlap > slop) {
              const corr = (overlap - slop) * 0.85;
              a.x -= nx * corr * (invA / invSum);
              a.y -= ny * corr * (invA / invSum);
              b.x += nx * corr * (invB / invSum);
              b.y += ny * corr * (invB / invSum);
            }

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const rest = Math.abs(velAlongNormal) < 30 ? 0 : 0.22;
              const jImp = (-(1 + rest) * velAlongNormal) / invSum;
              a.vx -= jImp * nx * invA; a.vy -= jImp * ny * invA;
              b.vx += jImp * nx * invB; b.vy += jImp * ny * invB;

              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              const jt = (-vt * 0.14) / invSum;
              a.vx -= jt * tx * invA; a.vy -= jt * ty * invA;
              b.vx += jt * tx * invB; b.vy += jt * ty * invB;

              if (velAlongNormal < -130 && step === 0) {
                a.sx = 1.13; a.sy = 0.89; b.sx = 1.13; b.sy = 0.89;
                this._spawnImpactSparks(a.x + nx * a.r, a.y + ny * a.r, nx, ny, '#ffffff');
                this.sound.playBump?.(-velAlongNormal, ((a.x + b.x) * 0.5 / Math.max(1, this.w)) * 2 - 1);
              }
            }
          }
        }
      }

      for (const o of this.orbs) {
        if (o.merged) continue;
        if (o.x - o.r < padL) o.x = padL + o.r;
        if (o.x + o.r > padR) o.x = padR - o.r;
        if (o.y + o.r > floorY) o.y = floorY - o.r;
      }
    }

    if (toSpawn.length > 0) {
      this.orbs = this.orbs.filter((o) => !o.merged);
      const { scoreMult, coinMult } = this.getGlobalBonus();

      for (const m of toSpawn) {
        this.chain += 1;
        this.chainTimer = 1.5;
        this.mergesCount += 1;
        if (this.mergesCount % 10 === 0) this.shakeCharges = Math.min(3, this.shakeCharges + 1);
        if (this.mergesCount % 14 === 0) this.zapCharges = Math.min(2, this.zapCharges + 1);

        if (this.feverTimer <= 0) {
          this.fever = Math.min(100, this.fever + 12 + m.tier * 4 + this.chain * 5);
          if (this.fever >= 100) {
            this.fever = 0;
            this.feverTimer = 8.0;
            this.feverScoreAcc = 0;
            this.sound.playFever();
          }
        }

        if (m.tier < ORB_TIERS.length) {
          const spec = ORB_TIERS[m.tier];
          this.orbs.push({
            x: Math.max(padL + spec.r, Math.min(padR - spec.r, m.x)),
            y: Math.min(floorY - spec.r, m.y),
            vx: (Math.random() - 0.5) * 30,
            vy: -70,
            r: spec.r,
            tier: m.tier,
            age: 0.4,
            merged: false,
            sx: 1.3,
            sy: 0.74,
            svx: 0,
            svy: 0,
          });
          const fMult = this.feverTimer > 0 ? 2.0 : 1;
          const pts = Math.round(spec.pts * (1 + (this.chain - 1) * 0.35) * fMult * scoreMult * preset.scoreMult);
          this.score += pts;
          if (this.feverTimer > 0) this.feverScoreAcc += pts;
          this.maxReachedTier = Math.max(this.maxReachedTier, m.tier);
          this.onHighScore?.('merge', this.score);

          if (m.tier >= 4) this.onProgress?.('merge', 'tier5', 1);
          if (!this.clearedDiffNotified && (this.score >= 2000 || this.maxReachedTier >= 6)) {
            this.clearedDiffNotified = true;
            this.onDifficultyClear?.('merge', this.difficultyId);
          }

          this.rings.push({ x: m.x, y: m.y, r: spec.r * 0.5, maxR: spec.r * 2.3, color: spec.color, life: 0, maxLife: 0.34 });
          for (let k = 0; k < 12; k++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 65 + Math.random() * 175;
            this.particles.push({ x: m.x, y: m.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 35, size: 4, color: k % 2 ? spec.hi : spec.color, life: 0, maxLife: 0.38 });
          }
          const pan = (m.x / Math.max(1, this.w)) * 2 - 1;
          if (this.sound.playMergePop) this.sound.playMergePop(m.tier, this.chain, pan);
          else this.sound.playClear(m.tier >= 5 ? 2 : 1, Math.min(10, m.tier + this.chain));
          if (m.tier >= 6) {
            const cReward = Math.round((m.tier === ORB_TIERS.length - 1 ? 40 : 10) * coinMult * preset.coinMult);
            this.onCoinsEarned?.(cReward, `TIER ${m.tier + 1} 크리스털 합성! +${cReward} 코인`);
          }
        } else {
          this.score += Math.round(8000 * scoreMult * preset.scoreMult);
          this.onHighScore?.('merge', this.score);
          this.sound.playBomb();
          this.shake = 14;
          const cReward = Math.round(50 * coinMult * preset.coinMult);
          this.onCoinsEarned?.(cReward, `SUPERNOVA DOUBLE MERGE! +${cReward} 코인`);
        }
      }
      this._syncHud();
    }

    let offender = null;
    for (const o of this.orbs) {
      if (o.age > 0.95 && o.y - o.r < this.dangerY) {
        if (!offender || o.y - o.r < offender.y - offender.r) offender = o;
      }
    }
    this.dangerOffender = offender;
    const overflowLimit = cfg.overflowSec || 1.9;
    if (offender) {
      this.dangerTimer += dt;
      this.sound.playDangerTick?.(Math.min(1, this.dangerTimer / overflowLimit));
      if (this.dangerTimer >= overflowLimit) {
        this.status = 'gameover';
        this.sound.playGameOver();
        const coinBonus = Math.max(4, Math.round((this.score / 250) * this.getGlobalBonus().coinMult * preset.coinMult));
        this.onCoinsEarned?.(coinBonus, `ORB MERGE 종료! +${coinBonus} 코인`);
        if (this.score >= 1200) this.onRelayTrigger?.('merge', `${this.score.toLocaleString()}점 돌파!`);
        this._syncHud();
        this.render();
        showMiniGameSummary({
          hostWrap: this.canvasWrap,
          sound: this.sound,
          gameId: 'merge',
          title: 'ORB MERGE',
          modeLabel: `${preset.label} · MAX TIER ${this.maxReachedTier + 1}`,
          score: this.score,
          bestScore: this.getModeBest('merge'),
          highlightLabel: `최대 연쇄 x${Math.max(1, this.chain)}`,
          chain: Math.max(1, this.chain),
          accentColor: '#a78bfa',
          canvas: this.canvas,
          onRetry: () => this.resetGame(),
          onGoHome: this.onGoHome,
          onShowToast: this.onShowToast,
        });
      }
    } else {
      this.dangerTimer = Math.max(0, this.dangerTimer - dt * 2);
    }
  }

  _drawCrystalOrb(ctx, x, y, r, tier, sx = 1, sy = 1) {
    const spec = ORB_TIERS[tier];
    ctx.save();
    ctx.translate(x, y);

    // Supernova corona rays for T8~T9!
    if (tier >= 8) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(this.time * (tier === 9 ? 0.9 : -0.5));
      const rays = tier === 9 ? 12 : 8;
      for (let i = 0; i < rays; i++) {
        ctx.rotate((Math.PI * 2) / rays);
        const rayGrad = ctx.createLinearGradient(0, 0, r * 1.42, 0);
        rayGrad.addColorStop(0, tier === 9 ? 'rgba(253, 224, 71, 0.42)' : 'rgba(244, 63, 94, 0.28)');
        rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.14);
        ctx.lineTo(r * 1.42, 0);
        ctx.lineTo(0, r * 0.14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.scale(sx, sy);

    const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
    grad.addColorStop(0, spec.hi);
    grad.addColorStop(0.55, spec.color);
    grad.addColorStop(1, spec.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Rim light
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Crescent top-left glass reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.3, r * 0.16, -0.65, 0, Math.PI * 2);
    ctx.fill();

    drawSacredGeometry(ctx, r, tier, this.time);
    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const bg = ctx.createRadialGradient(this.w / 2, this.h * 0.65, 30, this.w / 2, this.h / 2, this.h * 0.8);
    bg.addColorStop(0, this.feverTimer > 0 ? '#1c1530' : '#0f1628');
    bg.addColorStop(1, '#06080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    const preset = this._getPreset();
    const cfg = preset.merge;
    const { padL, padR } = this._getChamberBounds();
    const overflowLimit = cfg.overflowSec || 1.9;

    // Eclipse narrow wall hatches
    if (cfg.narrowPad > 0) {
      ctx.fillStyle = 'rgba(255, 72, 176, 0.08)';
      ctx.fillRect(11, this.dangerY, padL - 11, this.h - this.dangerY - 11);
      ctx.fillRect(padR, this.dangerY, this.w - 11 - padR, this.h - this.dangerY - 11);
    }

    // Chamber walls (glow gold during Fever!)
    ctx.strokeStyle = this.feverTimer > 0 ? 'rgba(253, 224, 71, 0.65)' : cfg.narrowPad > 0 ? 'rgba(255, 72, 176, 0.48)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(padL - 1, this.dangerY, padR - padL + 2, this.h - this.dangerY - 11);

    // Eclipse Crosswind Indicator & Streaks
    if (this.windActive > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 72, 176, 0.2)';
      ctx.fillRect(this.w / 2 - 58, 4, 116, 18);
      ctx.fillStyle = '#ff9fd6';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.windDir > 0 ? 'CROSSWIND >>>' : '<<< CROSSWIND', this.w / 2, 16);
      ctx.strokeStyle = 'rgba(255, 159, 214, 0.25)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const wy = this.dangerY + 30 + i * 44;
        const wx = ((this.time * 240 * this.windDir + i * 73) % (padR - padL) + (padR - padL)) % (padR - padL) + padL;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + this.windDir * 28, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Danger line + Countdown Bar
    ctx.strokeStyle = this.dangerTimer > 0.1 ? 'rgba(255, 92, 102, 0.92)' : 'rgba(255, 92, 102, 0.25)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(padL, this.dangerY);
    ctx.lineTo(padR, this.dangerY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.dangerTimer > 0.1 && this.status === 'playing') {
      const pct = Math.min(1, this.dangerTimer / overflowLimit);
      ctx.fillStyle = 'rgba(255, 92, 102, 0.22)';
      ctx.fillRect(padL + 2, this.dangerY - 14, padR - padL - 4, 10);
      ctx.fillStyle = '#ff5c66';
      ctx.fillRect(padL + 2, this.dangerY - 14, (padR - padL - 4) * pct, 10);
    }

    // HOLD [C] Crystal Badge (top-left)
    ctx.save();
    ctx.globalAlpha = this.holdUsedThisDrop ? 0.48 : 1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath(); ctx.arc(32, 28, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (this.holdTier !== null) {
      const holdSpec = ORB_TIERS[this.holdTier];
      this._drawCrystalOrb(ctx, 32, 28, Math.min(13, holdSpec.r * 0.65), this.holdTier);
    }
    ctx.fillStyle = 'rgba(167, 139, 250, 0.82)';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD [C]', 32, 54);
    ctx.restore();

    // NEXT Crystal Badge (top-right)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath(); ctx.arc(this.w - 32, 28, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(86, 232, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const nextSpec = ORB_TIERS[this.nextTier];
    this._drawCrystalOrb(ctx, this.w - 32, 28, Math.min(13, nextSpec.r * 0.65), this.nextTier);
    ctx.fillStyle = 'rgba(134, 148, 178, 0.85)';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEXT', this.w - 32, 54);
    ctx.restore();

    // Aim Raycast Trajectory + Instant Merge-Target Halo + Ghost Landing Ring
    let mergeTargetOrb = null;
    if (this.status === 'playing' && this.dropCooldown <= 0) {
      const spec = ORB_TIERS[this.currentTier];
      let landY = this.h - 12 - spec.r;
      let hitOrb = null;
      for (const o of this.orbs) {
        const dx = Math.abs(o.x - this.aimX);
        const sumR = spec.r + o.r;
        if (dx < sumR) {
          const hitY = o.y - Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
          if (hitY < landY && hitY > 44) {
            landY = hitY;
            hitOrb = o;
          }
        }
      }
      const isDirectMerge = Boolean(hitOrb && hitOrb.tier === this.currentTier);
      if (isDirectMerge) mergeTargetOrb = hitOrb;

      ctx.strokeStyle = isDirectMerge ? 'rgba(253, 224, 71, 0.82)' : 'rgba(86, 232, 255, 0.28)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = isDirectMerge ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(this.aimX, 44 + spec.r);
      ctx.lineTo(this.aimX, landY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = isDirectMerge ? 'rgba(253, 224, 71, 0.88)' : 'rgba(86, 232, 255, 0.35)';
      ctx.lineWidth = isDirectMerge ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(this.aimX, landY, spec.r, 0, Math.PI * 2);
      ctx.stroke();

      this._drawCrystalOrb(ctx, this.aimX, 44, spec.r, this.currentTier);
    }

    // All Physics Orbs (+ Merge-Target Golden Halo!)
    for (const o of this.orbs) {
      this._drawCrystalOrb(ctx, o.x, o.y, o.r, o.tier, o.sx, o.sy);
      if (o === mergeTargetOrb) {
        const pulse = 3 + Math.sin(this.time * 10) * 1.8;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Laser Zap Beams + Shockwaves + Sparks
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const zb of this.zapBeams) {
      const a = 1 - zb.life / zb.maxLife;
      ctx.strokeStyle = zb.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 8 * a + 1;
      ctx.beginPath();
      ctx.moveTo(zb.x, 0);
      ctx.lineTo(zb.x, zb.y);
      ctx.stroke();
    }
    for (const r of this.rings) {
      const p = r.life / r.maxLife;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - p;
      ctx.lineWidth = 3 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * p, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const s of this.sparks) {
      const a = 1 - s.life / s.maxLife;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
      ctx.stroke();
    }
    ctx.restore();

    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Radial Danger Countdown Ring on overflowing crystal + subtle red vignette
    if (this.dangerTimer > 0 && this.dangerOffender && this.status === 'playing') {
      const pct = Math.min(1, this.dangerTimer / overflowLimit);
      const o = this.dangerOffender;
      const vig = ctx.createRadialGradient(this.w / 2, this.h / 2, this.w * 0.28, this.w / 2, this.h / 2, this.w * 0.78);
      vig.addColorStop(0, 'rgba(255,40,70,0)');
      vig.addColorStop(1, `rgba(255,40,70,${0.12 + pct * 0.34})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.w, this.h);

      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ff3b6b';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 7, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
