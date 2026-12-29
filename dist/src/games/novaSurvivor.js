/**
 * GAME #3 (AAA v5.0): NOVA SURVIVOR — Bullet-Heaven Action Roguelike
 * - 2-layer parallax cosmic depth grid with cyan proximity nodes
 * - Rotating dual-delta starfighter + gradient plasma thruster ribbon
 * - 3-pass glowing Katana Sweep Arcs for orbiting blades
 * - 4 distinct geometric enemies: Swarmer, Dasher (charge telegraph), Armored Tank, Boss (Bullet-Hell rings!)
 * - Active PRISM DASH (Space / Button): invulnerable dash + 5 plasma mines + Overdrive + Bullet GRAZE!
 * - Boss Jackpot Chest (full-map XP vacuum + 35% heal + coins + Double Skill Draft!)
 * - Floating damage numbers + Kill-Streak Neon Banner (10 / 25 / 50 / 100 KILLS!)
 */

import { showMiniGameSummary, clearMiniGameSummary } from '../hub/miniGameSummary.js';
import { getDifficultyPreset } from '../engine/difficulty.js';

const SKILL_POOL = [
  { id: 'bolt_rate',    name: '펄스 연사 진화',   desc: '발사 속도 +22% & 탄환 +1' },
  { id: 'orbit_blade',  name: '카타나 궤도검',    desc: '회전 광학 카타나 아크 +1 추가' },
  { id: 'chain_zap',    name: '체인 라이트닝',    desc: '주변 적에게 연쇄 번개 방전' },
  { id: 'nova_ring',    name: '노바 충격파',      desc: '주기적 광역 넉백 폭발' },
  { id: 'magnet_speed', name: '중력 자석 & 부스터', desc: 'XP 흡수 범위 +45% & 이속 +14%' },
  { id: 'prism_heal',   name: '프리즘 코어 수복', desc: '체력 45 회복 & 최대 체력 +25' },
];

export class NovaSurvivorGame {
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
    this.killTimestamps = [];
    this.clearedDiffNotified = false;
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.dpr = 1;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;

    this.keys = new Set();
    this.stick = { active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 };
    this.initialized = false;
  }

  mount(container) {
    this.root = container;
    this.root.innerHTML = `
      <div class="mini-game-shell">
        <div class="mg-hud">
          <div class="mg-stat"><span>WAVE</span><strong class="num" id="nsWave">1</strong></div>
          <div class="mg-stat center"><span>SCORE</span><strong class="num" id="nsScore">0</strong></div>
          <div class="mg-stat right"><span>LV</span><strong class="num" id="nsLevel">1</strong></div>
        </div>
        <div class="mg-telemetry-strip" id="nsBuildStrip"></div>
        <div class="mg-canvas-wrap" style="position:relative;">
          <canvas id="nsCanvas" class="mg-canvas"></canvas>
          <div class="mg-overlay-draft hidden" id="nsDraft">
            <div class="mg-draft-title">LEVEL UP — 스킬 진화 선택</div>
            <div class="mg-draft-list" id="nsDraftList"></div>
          </div>
        </div>
        <div class="mg-controls-bar">
          <button class="mg-action-btn accent" id="nsDashBtn">PRISM DASH (Space)</button>
          <div class="mg-hint">드래그/WASD 회피 · 탄막 관통 GRAZE!</div>
          <button class="mg-action-btn" id="nsRestartBtn">새 게임</button>
        </div>
      </div>
    `;

    this.canvasWrap = this.root.querySelector('.mg-canvas-wrap');
    this.canvas = this.root.querySelector('#nsCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.elWave = this.root.querySelector('#nsWave');
    this.elScore = this.root.querySelector('#nsScore');
    this.elLevel = this.root.querySelector('#nsLevel');
    this.elDraft = this.root.querySelector('#nsDraft');
    this.elDraftList = this.root.querySelector('#nsDraftList');
    this.elDashBtn = this.root.querySelector('#nsDashBtn');
    this.elBuildStrip = this.root.querySelector('#nsBuildStrip');

    this.elDashBtn.addEventListener('click', () => this._triggerPrismDash());
    this.root.querySelector('#nsRestartBtn').addEventListener('click', () => {
      this.sound.playClick();
      this.resetGame();
    });

    this._onPointerDown = (e) => {
      if (this.status !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      this.stick = {
        active: true,
        pointerId: e.pointerId,
        originX: e.clientX - rect.left,
        originY: e.clientY - rect.top,
        dx: 0,
        dy: 0,
      };
    };

    this._onPointerMove = (e) => {
      if (!this.stick.active || e.pointerId !== this.stick.pointerId) return;
      const rect = this.canvas.getBoundingClientRect();
      const vx = e.clientX - rect.left - this.stick.originX;
      const vy = e.clientY - rect.top - this.stick.originY;
      const dist = Math.hypot(vx, vy);
      if (dist > 4) {
        this.stick.dx = (vx / dist) * Math.min(1, dist / 46);
        this.stick.dy = (vy / dist) * Math.min(1, dist / 46);
      } else {
        this.stick.dx = 0;
        this.stick.dy = 0;
      }
    };

    this._onPointerUp = (e) => {
      if (this.stick.pointerId === e.pointerId) {
        this.stick.active = false;
        this.stick.dx = 0;
        this.stick.dy = 0;
      }
    };

    this._onBlur = () => {
      this.stick.active = false;
      this.stick.dx = 0;
      this.stick.dy = 0;
      this.keys.clear();
    };

    this._onKeyDown = (e) => {
      if (!this.root || document.querySelector('.modal-backdrop:not(.hidden)')) return;
      const k = e.key.toLowerCase();
      if ((k === 'p' || k === 'escape') && (this.status === 'playing' || this.status === 'paused')) {
        e.preventDefault();
        this.status = this.status === 'paused' ? 'playing' : 'paused';
        this.keys.clear();
        this.stick.active = false;
        this.sound.playClick();
        return;
      }
      this.keys.add(k);
      if (k === ' ' && this.status === 'playing') {
        e.preventDefault();
        this._triggerPrismDash();
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    this._onResize = () => this.resize();

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('resize', this._onResize);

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
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('resize', this._onResize);
    this.keys.clear();
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(280, Math.floor(rect.width));
    this.h = Math.max(360, Math.floor(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    if (this.player) {
      this.player.x = Math.max(16, Math.min(this.w - 16, this.player.x));
      this.player.y = Math.max(16, Math.min(this.h - 16, this.player.y));
    }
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
    const cfg = this._getPreset().survivor;
    this.status = 'playing';
    this.elapsed = 0;
    this.wave = 1;
    this.score = 0;
    this.kills = 0;
    this.killTimestamps = [];
    this.clearedDiffNotified = false;
    this.pendingLevelUps = 0;
    this.stick = { active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 };
    this.keys.clear();

    this.player = {
      x: (this.w || 340) / 2,
      y: (this.h || 420) / 2,
      angle: -Math.PI / 2,
      hp: 100,
      maxHp: 100,
      speed: 152,
      xp: 0,
      nextXp: 35,
      level: 1,
      magnet: 82,
      invuln: 0,
      dashTimer: 0,
      dashCd: 0,
      dashDx: 0,
      dashDy: -1,
      overdriveTimer: 0,
    };
    this.skills = {
      boltCount: 1,
      boltInterval: 0.4,
      orbitBlades: 1,
      chainLevel: 0,
      novaLevel: 0,
    };
    this.timers = { bolt: 0, spawn: 0.35, chain: 1.4, nova: 2.8, boss: Math.max(12, cfg.bossInterval - 4) };
    this.orbitAngle = 0;
    this.stars = Array.from({ length: 34 }, () => ({
      x: Math.random() * 500,
      y: Math.random() * 600,
      z: 0.2 + Math.random() * 0.6,
      s: 1 + Math.random() * 1.5,
    }));
    this.trail = [];
    this.enemies = [];
    this.enemyBullets = [];
    this.mines = [];
    this.chests = [];
    this.bullets = [];
    this.gems = [];
    this.particles = [];
    this.boltsFx = [];
    this.rings = [];
    this.dmgPopups = [];
    this.banner = null;
    this.shake = 0;
    this.elDraft?.classList.add('hidden');
    this._syncHud();
  }

  _syncHud() {
    if (!this.elWave) return;
    this.elWave.textContent = String(this.wave);
    this.elScore.textContent = this.score.toLocaleString();
    this.elLevel.textContent = String(this.player.level);
    if (this.elDashBtn) {
      const cd = this.player.dashCd;
      this.elDashBtn.disabled = cd > 0 || this.status !== 'playing';
      this.elDashBtn.textContent = cd > 0 ? `DASH ${cd.toFixed(1)}s` : 'PRISM DASH';
    }
    this._syncBuildStrip();
  }

  _syncBuildStrip() {
    if (!this.elBuildStrip || !this.skills) return;
    const preset = this._getPreset();
    const kps = (this.killTimestamps.length / 5).toFixed(1);
    const noHeal = !preset.survivor.allowHeal ? '<span class="tel-pill warn">NO-HEAL</span>' : '';
    this.elBuildStrip.innerHTML =
      `<span class="tel-pill" style="color:${preset.color}">${preset.shortLabel}</span>` +
      `<span class="tel-pill">BOLT <b class="num">×${this.skills.boltCount}</b></span>` +
      `<span class="tel-pill">검 <b class="num">Lv.${this.skills.orbitBlades}</b></span>` +
      `<span class="tel-pill">번개 <b class="num">Lv.${this.skills.chainLevel}</b></span>` +
      `<span class="tel-pill">노바 <b class="num">Lv.${this.skills.novaLevel}</b></span>` +
      `<span class="tel-pill accent"><b class="num">${kps}</b> K/s</span>${noHeal}`;
  }

  _showBanner(text, color = '#56e8ff') {
    this.banner = { text, color, life: 0, maxLife: 1.65 };
  }

  _triggerPrismDash() {
    if (this.status !== 'playing' || this.player.dashCd > 0) return;
    let dx = Math.cos(this.player.angle);
    let dy = Math.sin(this.player.angle);
    const len = Math.hypot(dx, dy) || 1;
    this.player.dashDx = dx / len;
    this.player.dashDy = dy / len;
    this.player.dashTimer = 0.28;
    this.player.invuln = Math.max(this.player.invuln, 0.36);
    this.player.overdriveTimer = 2.0;
    this.player.dashCd = this._getPreset().survivor.dashCd;
    this.shake = 5;
    this.sound.playFever();
    this._syncHud();
  }

  _openSkillDraft() {
    this.status = 'drafting';
    this.stick.active = false;
    this.stick.dx = 0;
    this.stick.dy = 0;
    this.keys.clear();
    this.sound.playFever();
    const cfg = this._getPreset().survivor;
    const pool = cfg.allowHeal ? SKILL_POOL : SKILL_POOL.filter((s) => s.id !== 'prism_heal');
    const shuffled = pool.slice().sort(() => Math.random() - 0.5).slice(0, cfg.draftCards);
    this.elDraftList.innerHTML = '';
    for (const sk of shuffled) {
      const btn = document.createElement('button');
      btn.className = 'mg-draft-card';
      const titleEl = document.createElement('strong');
      titleEl.textContent = sk.name;
      const descEl = document.createElement('span');
      descEl.textContent = sk.desc;
      btn.append(titleEl, descEl);
      btn.addEventListener('click', () => {
        this.sound.playStageClear();
        if (sk.id === 'bolt_rate') {
          this.skills.boltInterval = Math.max(0.13, this.skills.boltInterval * 0.8);
          this.skills.boltCount = Math.min(5, this.skills.boltCount + 1);
        } else if (sk.id === 'orbit_blade') {
          this.skills.orbitBlades = Math.min(6, this.skills.orbitBlades + 1);
        } else if (sk.id === 'chain_zap') {
          this.skills.chainLevel += 1;
        } else if (sk.id === 'nova_ring') {
          this.skills.novaLevel += 1;
        } else if (sk.id === 'magnet_speed') {
          this.player.magnet += 38;
          this.player.speed += 18;
        } else if (sk.id === 'prism_heal') {
          this.player.maxHp += 25;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 48);
        }
        if (this.pendingLevelUps > 0) {
          this.pendingLevelUps -= 1;
          this._openSkillDraft();
        } else {
          this.elDraft.classList.add('hidden');
          clearMiniGameSummary(this.canvasWrap);
          this.status = 'playing';
          this._syncHud();
        }
      });
      this.elDraftList.appendChild(btn);
    }
    this.elDraft.classList.remove('hidden');
  }

  _spawnEnemy(isBoss = false) {
    const side = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = Math.random() * this.w; y = -20; }
    else if (side === 1) { x = this.w + 20; y = Math.random() * this.h; }
    else if (side === 2) { x = Math.random() * this.w; y = this.h + 20; }
    else { x = -20; y = Math.random() * this.h; }

    const cfg = this._getPreset().survivor;
    let type = 'swarmer';
    if (isBoss) {
      type = 'boss';
      this._showBanner(`WARNING: WAVE ${this.wave} BOSS`, '#ff48b0');
    } else {
      const roll = Math.random();
      if (this.wave >= 2 && roll < cfg.dasherRate) type = 'dasher';
      else if (this.wave >= 2 && roll < cfg.dasherRate + 0.2) type = 'tank';
    }

    const baseStats = {
      swarmer: { r: 9.5, hp: 16 + this.wave * 7, speed: 62 + this.wave * 5, color: '#ff5c66' },
      dasher:  { r: 10,  hp: 20 + this.wave * 8, speed: 78 + this.wave * 5, color: '#ffc438' },
      tank:    { r: 14,  hp: 46 + this.wave * 18, speed: 40 + this.wave * 3, color: '#a77dff' },
      boss:    { r: 21,  hp: 210 + this.wave * 110, speed: 46 + this.wave * 3, color: '#ff48b0' },
    }[type];
    const scaledHp = Math.round(baseStats.hp * cfg.enemyHpMult);

    this.enemies.push({
      type,
      x, y,
      r: baseStats.r,
      hp: scaledHp,
      maxHp: scaledHp,
      speed: baseStats.speed,
      color: baseStats.color,
      isBoss,
      hitFlash: 0,
      angle: 0,
      telegraph: 0,
      bulletCd: 2.6,
      chargeTimer: type === 'dasher' ? 1.5 + Math.random() * 1.4 : 0,
      dashTimer: 0,
      dashDx: 0,
      dashDy: 0,
    });
  }

  _damageEnemy(e, dmg, isCrit = false) {
    if (e.hp <= 0) return false;
    e.hp -= dmg;
    e.hitFlash = 0.08;

    if (dmg >= 6 && this.dmgPopups.length < 36) {
      this.dmgPopups.push({
        x: e.x + (Math.random() - 0.5) * 14,
        y: e.y - e.r - 4,
        text: `${Math.round(dmg)}`,
        color: isCrit ? '#fde047' : '#ffffff',
        life: 0,
        maxLife: 0.46,
      });
    }

    if (e.hp <= 0) {
      this.kills++;
      this.killTimestamps.push(this.elapsed);
      this.onProgress?.('survivor', 'kill', 1);

      if ([10, 25, 50, 100].includes(this.kills)) {
        const labels = { 10: '10 KILLS!', 25: 'RAMPAGE ×25!', 50: 'UNSTOPPABLE ×50!', 100: 'GODLIKE ×100!' };
        this._showBanner(labels[this.kills], '#fde047');
        this.sound.playFever();
      }

      const preset = this._getPreset();
      const { scoreMult, coinMult } = this.getGlobalBonus();
      const pts = Math.round((e.isBoss ? 550 : e.type === 'tank' ? 50 : 25) * scoreMult * preset.scoreMult);
      this.score += pts;
      this.onHighScore?.('survivor', this.score);

      if (e.isBoss) {
        this.chests.push({ x: e.x, y: e.y, pulse: 0 });
        this.sound.playBomb();
        this.shake = 11;
        const cReward = Math.round((25 + this.wave * 4) * coinMult * preset.coinMult);
        this.onCoinsEarned?.(cReward, `BOSS 격파! 황금 상자를 획득하세요 (+${cReward} 코인)`);
        this.onProgress?.('survivor', 'boss', 1);
      } else {
        this.gems.push({ x: e.x, y: e.y, val: e.type === 'tank' ? 16 : 8, color: e.type === 'tank' ? '#fde047' : '#56e8ff', magnetized: false });
      }

      for (let i = 0; i < (e.isBoss ? 20 : 6); i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 155;
        this.particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 3.5, color: e.color, life: 0, maxLife: 0.32 });
      }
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
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 25);
    if (this.banner) {
      this.banner.life += dt;
      if (this.banner.life >= this.banner.maxLife) this.banner = null;
    }
    if (this.status !== 'playing') return;

    this.elapsed += dt;
    while (this.killTimestamps.length > 0 && this.elapsed - this.killTimestamps[0] > 5) {
      this.killTimestamps.shift();
    }
    const preset = this._getPreset();
    const cfg = preset.survivor;
    const newWave = 1 + Math.floor(this.elapsed / 18);
    if (newWave > this.wave) {
      this.wave = newWave;
      const c = Math.round(8 * this.getGlobalBonus().coinMult * preset.coinMult);
      this.onCoinsEarned?.(c, `WAVE ${this.wave} 돌파! +${c} 코인`);
      this.onProgress?.('survivor', 'wave', 1);
      if (this.wave >= 5 && !this.clearedDiffNotified) {
        this.clearedDiffNotified = true;
        this.onDifficultyClear?.('survivor', this.difficultyId);
      }
      this._syncHud();
    }
    if (Math.floor((this.elapsed - dt) * 3) !== Math.floor(this.elapsed * 3)) {
      this._syncBuildStrip();
    }

    if (this.player.dashCd > 0) {
      this.player.dashCd = Math.max(0, this.player.dashCd - dt);
      if (this.elDashBtn) {
        this.elDashBtn.disabled = this.player.dashCd > 0;
        this.elDashBtn.textContent = this.player.dashCd > 0 ? `DASH ${this.player.dashCd.toFixed(1)}s` : 'PRISM DASH';
      }
    }
    if (this.player.overdriveTimer > 0) this.player.overdriveTimer = Math.max(0, this.player.overdriveTimer - dt);
    if (this.player.invuln > 0) this.player.invuln -= dt;

    // Movement or active Prism Dash!
    let vx = 0;
    let vy = 0;
    if (this.player.dashTimer > 0) {
      this.player.dashTimer -= dt;
      vx = this.player.dashDx * this.player.speed * 3.4;
      vy = this.player.dashDy * this.player.speed * 3.4;
      // Drop plasma mines along dash path!
      if (Math.random() < 0.55 && this.mines.length < 10) {
        this.mines.push({ x: this.player.x, y: this.player.y, timer: 0.72, r: 34 });
      }
    } else {
      let mx = this.stick.active ? this.stick.dx : 0;
      let my = this.stick.active ? this.stick.dy : 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
      const mLen = Math.hypot(mx, my);
      if (mLen > 1) { mx /= mLen; my /= mLen; }
      if (mLen > 0.08) this.player.angle = Math.atan2(my, mx);
      vx = mx * this.player.speed;
      vy = my * this.player.speed;
    }

    this.player.x = Math.max(16, Math.min(this.w - 16, this.player.x + vx * dt));
    this.player.y = Math.max(16, Math.min(this.h - 16, this.player.y + vy * dt));

    if (Math.hypot(vx, vy) > 25) {
      this.trail.push({ x: this.player.x, y: this.player.y, life: 0, maxLife: 0.24, dash: this.player.dashTimer > 0 });
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life += dt;
      if (this.trail[i].life >= this.trail[i].maxLife) this.trail.splice(i, 1);
    }

    // Plasma mines detonation
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        this.rings.push({ x: m.x, y: m.y, r: 6, maxR: m.r + 12, life: 0, maxLife: 0.25, color: '#ff48b0' });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - m.x, e.y - m.y) <= m.r + e.r) {
            this._damageEnemy(e, 45 + this.player.level * 12, true);
          }
        }
        this.enemies = this.enemies.filter((e) => e.hp > 0);
        this.sound.playClear(1, 5);
        this.mines.splice(i, 1);
      }
    }

    // Spawning
    this.timers.spawn -= dt;
    if (this.timers.spawn <= 0 && this.enemies.length < 52) {
      this._spawnEnemy(false);
      this.timers.spawn = Math.max(0.24, 0.9 - this.wave * 0.075);
    }
    this.timers.boss -= dt;
    if (this.timers.boss <= 0) {
      this._spawnEnemy(true);
      this.timers.boss = cfg.bossInterval;
    }

    // Auto-fire Pulse Bolts (boosted during Overdrive!)
    const fireRateMult = this.player.overdriveTimer > 0 ? 0.65 : 1;
    this.timers.bolt -= dt;
    if (this.timers.bolt <= 0 && this.enemies.length > 0) {
      let nearest = null;
      let bestD = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest) {
        const baseA = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
        const count = this.skills.boltCount;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 0.16;
          this.bullets.push({
            x: this.player.x, y: this.player.y,
            vx: Math.cos(baseA + spread) * 355,
            vy: Math.sin(baseA + spread) * 355,
            dmg: 15 + this.player.level * 2.5,
            life: 1.35,
          });
        }
        this.sound.playClick();
      }
      this.timers.bolt = this.skills.boltInterval * fireRateMult;
    }

    // Chain Lightning
    if (this.skills.chainLevel > 0) {
      this.timers.chain -= dt;
      if (this.timers.chain <= 0 && this.enemies.length > 0) {
        const targets = this.enemies
          .slice()
          .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))
          .slice(0, 2 + this.skills.chainLevel);
        let lx = this.player.x;
        let ly = this.player.y;
        for (const t of targets) {
          this.boltsFx.push({ x1: lx, y1: ly, x2: t.x, y2: t.y, life: 0, maxLife: 0.22 });
          this._damageEnemy(t, 24 + this.skills.chainLevel * 14, true);
          lx = t.x; ly = t.y;
        }
        this.enemies = this.enemies.filter((e) => e.hp > 0);
        this.timers.chain = Math.max(0.85, 2.0 - this.skills.chainLevel * 0.2);
      }
    }

    // Nova Shockwave
    if (this.skills.novaLevel > 0) {
      this.timers.nova -= dt;
      if (this.timers.nova <= 0) {
        const maxR = 88 + this.skills.novaLevel * 22;
        this.rings.push({ x: this.player.x, y: this.player.y, r: 10, maxR, life: 0, maxLife: 0.34, color: '#56e8ff' });
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d <= maxR) {
            this._damageEnemy(e, 28 + this.skills.novaLevel * 14);
            if (d > 1) {
              e.x += ((e.x - this.player.x) / d) * 30;
              e.y += ((e.y - this.player.y) / d) * 30;
            }
          }
        }
        this.enemies = this.enemies.filter((e) => e.hp > 0);
        this.sound.playClear(1, 3);
        this.timers.nova = Math.max(1.8, 3.6 - this.skills.novaLevel * 0.35);
      }
    }

    // Orbiting Katana Blades
    this.orbitAngle += dt * 3.8;
    const orbitR = 48;
    for (let b = 0; b < this.skills.orbitBlades; b++) {
      const a = this.orbitAngle + (b * Math.PI * 2) / this.skills.orbitBlades;
      const bx = this.player.x + Math.cos(a) * orbitR;
      const by = this.player.y + Math.sin(a) * orbitR;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - bx, e.y - by) < e.r + 11) {
          this._damageEnemy(e, 56 * dt);
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // Player Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let hit = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) {
          if (this._damageEnemy(e, b.dmg)) this.enemies.splice(j, 1);
          hit = true;
          break;
        }
      }
      if (hit || b.life <= 0) this.bullets.splice(i, 1);
    }

    // Enemies + Dasher Red-Laser Lunge + Boss Bullet-Hell Telegraph!
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const d = Math.hypot(dx, dy) || 1;

      if (e.type === 'dasher') {
        if (e.dashTimer > 0) {
          e.dashTimer -= dt;
          e.x += e.dashDx * e.speed * 3.1 * dt;
          e.y += e.dashDy * e.speed * 3.1 * dt;
        } else {
          e.chargeTimer -= dt;
          e.angle = Math.atan2(dy, dx);
          if (e.chargeTimer <= 0) {
            e.dashDx = dx / d;
            e.dashDy = dy / d;
            e.dashTimer = 0.36;
            e.chargeTimer = 2.4 + Math.random() * 1.1;
          } else if (e.chargeTimer > 0.55) {
            e.x += (dx / d) * e.speed * dt;
            e.y += (dy / d) * e.speed * dt;
          } else {
            // Telegraph pause before lunge
            e.dashDx = dx / d;
            e.dashDy = dy / d;
          }
        }
      } else {
        e.angle = Math.atan2(dy, dx);
        e.x += (dx / d) * e.speed * dt;
        e.y += (dy / d) * e.speed * dt;
      }

      if (e.isBoss) {
        e.bulletCd -= dt;
        if (e.bulletCd <= 0.75 && e.bulletCd > 0) {
          e.telegraph = 1 - e.bulletCd / 0.75;
        } else if (e.bulletCd <= 0) {
          e.telegraph = 0;
          e.bulletCd = Math.max(2.0, 3.2 - (preset.rank - 2) * 0.35);
          const count = 8 + Math.min(6, this.wave);
          const bSpeed = cfg.bulletSpeed;
          for (let k = 0; k < count; k++) {
            const ang = (k * Math.PI * 2) / count + this.elapsed;
            this.enemyBullets.push({
              x: e.x, y: e.y,
              vx: Math.cos(ang) * bSpeed,
              vy: Math.sin(ang) * bSpeed,
              life: 3.4,
              grazed: false,
            });
          }
          if (cfg.dualRing) {
            const halfStep = Math.PI / count;
            for (let k = 0; k < count; k++) {
              const ang = (k * Math.PI * 2) / count + this.elapsed + halfStep;
              this.enemyBullets.push({
                x: e.x, y: e.y,
                vx: Math.cos(ang) * bSpeed * 0.74,
                vy: Math.sin(ang) * bSpeed * 0.74,
                life: 3.8,
                grazed: false,
              });
            }
          }
          this.sound.playClear(1, 2);
        }
      }

      if (d < e.r + 11 && this.player.invuln <= 0) {
        this._hurtPlayer(e.isBoss ? 20 : 12);
      }
    }

    // Boss Enemy Bullets + Dash GRAZE mechanic!
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      const d = Math.hypot(eb.x - this.player.x, eb.y - this.player.y);
      if (d < 16) {
        if (this.player.dashTimer > 0 && !eb.grazed) {
          eb.grazed = true;
          this.score += 150;
          this.player.dashCd = Math.max(0, this.player.dashCd - 0.8);
          this.dmgPopups.push({ x: this.player.x, y: this.player.y - 20, text: 'GRAZE +150!', color: '#56e8ff', life: 0, maxLife: 0.7 });
          this.sound.playCoin();
          this._syncHud();
        } else if (d < 11 && this.player.invuln <= 0) {
          this._hurtPlayer(14);
          this.enemyBullets.splice(i, 1);
          continue;
        }
      }
      if (eb.life <= 0) this.enemyBullets.splice(i, 1);
    }

    // Boss Jackpot Chests!
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const ch = this.chests[i];
      ch.pulse += dt * 5;
      if (Math.hypot(ch.x - this.player.x, ch.y - this.player.y) < 28) {
        this.chests.splice(i, 1);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.35));
        for (const g of this.gems) g.magnetized = true;
        this._showBanner('JACKPOT CHEST! 2x SKILL EVOLUTION', '#fde047');
        this.pendingLevelUps += 1;
        this._openSkillDraft();
      }
    }

    // XP Gems
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.player.x - g.x;
      const dy = this.player.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < this.player.magnet || g.magnetized) {
        g.magnetized = true;
        g.x += (dx / d) * 320 * dt;
        g.y += (dy / d) * 320 * dt;
      }
      if (d < 16) {
        this.player.xp += g.val;
        this.gems.splice(i, 1);
        if (this.player.xp >= this.player.nextXp) {
          this.player.xp -= this.player.nextXp;
          this.player.level += 1;
          this.player.nextXp = Math.round(this.player.nextXp * 1.36 + 14);
          this._syncHud();
          if (this.status === 'drafting') this.pendingLevelUps += 1;
          else this._openSkillDraft();
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (let i = this.boltsFx.length - 1; i >= 0; i--) {
      this.boltsFx[i].life += dt;
      if (this.boltsFx[i].life >= this.boltsFx[i].maxLife) this.boltsFx.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life += dt;
      if (this.rings[i].life >= this.rings[i].maxLife) this.rings.splice(i, 1);
    }
    for (let i = this.dmgPopups.length - 1; i >= 0; i--) {
      const dp = this.dmgPopups[i];
      dp.life += dt; dp.y -= 28 * dt;
      if (dp.life >= dp.maxLife) this.dmgPopups.splice(i, 1);
    }
  }

  _hurtPlayer(dmg) {
    this.player.hp -= dmg;
    this.player.invuln = 0.48;
    this.shake = 8;
    this.sound.playInvalid();
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.status = 'gameover';
      this.sound.playGameOver();
      const preset = this._getPreset();
      const coinBonus = Math.max(5, Math.round((this.score / 120) * this.getGlobalBonus().coinMult * preset.coinMult));
      this.onCoinsEarned?.(coinBonus, `NOVA SURVIVOR 종료! +${coinBonus} 코인`);
      if (this.wave >= 3) this.onRelayTrigger?.('survivor', `WAVE ${this.wave} 돌파!`);
      this._syncHud();
      this.render();
      showMiniGameSummary({
        hostWrap: this.canvasWrap,
        sound: this.sound,
        gameId: 'survivor',
        title: 'NOVA SURVIVOR',
        modeLabel: `${preset.label} · WAVE ${this.wave} · LV.${this.player.level}`,
        score: this.score,
        bestScore: this.getModeBest('survivor'),
        highlightLabel: `WAVE ${this.wave} · 처치 ${this.kills}마리`,
        chain: this.wave,
        accentColor: '#fb7185',
        canvas: this.canvas,
        onRetry: () => this.resetGame(),
        onGoHome: this.onGoHome,
        onShowToast: this.onShowToast,
      });
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Deep cosmic darkroom gradient
    const bg = ctx.createRadialGradient(this.player.x, this.player.y, 16, this.w / 2, this.h / 2, this.h * 0.8);
    bg.addColorStop(0, '#101a30');
    bg.addColorStop(1, '#060911');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // Parallax cosmic dust
    for (const st of this.stars) {
      const sx = ((st.x - this.player.x * st.z * 0.25) % this.w + this.w) % this.w;
      const sy = ((st.y - this.player.y * st.z * 0.25) % this.h + this.h) % this.h;
      ctx.fillStyle = `rgba(160, 210, 255, ${0.18 + st.z * 0.25})`;
      ctx.fillRect(sx, sy, st.s, st.s);
    }

    // Reactive proximity cross-node grid
    const gxOff = (-this.player.x * 0.35) % 42;
    const gyOff = (-this.player.y * 0.35) % 42;
    for (let x = gxOff; x < this.w; x += 42) {
      for (let y = gyOff; y < this.h; y += 42) {
        const d = Math.hypot(x - this.player.x, y - this.player.y);
        const a = d < 150 ? 0.08 + (1 - d / 150) * 0.28 : 0.05;
        ctx.strokeStyle = `rgba(86, 232, 255, ${a})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y);
        ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3);
        ctx.stroke();
      }
    }

    // Subtle magnet field ring
    ctx.strokeStyle = 'rgba(86, 232, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.magnet, 0, Math.PI * 2);
    ctx.stroke();

    // Plasma Mines
    for (const m of this.mines) {
      const p = 1 - m.timer / 0.72;
      ctx.strokeStyle = `rgba(255, 72, 176, ${0.4 + p * 0.5})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 6 + p * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff9fd6';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jackpot Chests with vertical golden beacon
    for (const ch of this.chests) {
      const g = ctx.createLinearGradient(ch.x, ch.y - 60, ch.x, ch.y + 10);
      g.addColorStop(0, 'rgba(253, 224, 71, 0)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(ch.x - 14, ch.y - 60, 28, 70);

      ctx.fillStyle = '#f5b818';
      ctx.fillRect(ch.x - 11, ch.y - 9, 22, 18);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ch.x - 11, ch.y - 9, 22, 18);
    }

    // XP Gems
    for (const g of this.gems) {
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - 5);
      ctx.lineTo(g.x + 4, g.y);
      ctx.lineTo(g.x, g.y + 5);
      ctx.lineTo(g.x - 4, g.y);
      ctx.closePath();
      ctx.fill();
    }

    // Shockwave rings
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const p = r.life / r.maxLife;
      ctx.strokeStyle = r.color || '#56e8ff';
      ctx.globalAlpha = 1 - p;
      ctx.lineWidth = 3.5 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * p, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3-Pass Glowing Katana Sweep Arcs!
    const orbitR = 48;
    for (let b = 0; b < this.skills.orbitBlades; b++) {
      const a = this.orbitAngle + (b * Math.PI * 2) / this.skills.orbitBlades;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(245, 184, 24, 0.32)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, orbitR, a - 0.92, a);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, orbitR, a - 0.68, a);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, orbitR, a - 0.35, a);
      ctx.stroke();
    }

    // Thruster ribbon trail
    for (let i = 1; i < this.trail.length; i++) {
      const t0 = this.trail[i - 1];
      const t1 = this.trail[i];
      const a = 1 - t1.life / t1.maxLife;
      ctx.strokeStyle = t1.dash ? `rgba(255, 72, 176, ${a * 0.85})` : `rgba(86, 232, 255, ${a * 0.5})`;
      ctx.lineWidth = t1.dash ? 8 * a : 4 * a;
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.stroke();
    }
    ctx.restore();

    // 4 Distinct Geometric Enemy Silhouettes (+ Dasher Red Laser Sightline!)
    for (const e of this.enemies) {
      if (e.type === 'dasher' && e.dashTimer <= 0 && e.chargeTimer <= 0.55) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 72, 96, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + e.dashDx * 140, e.y + e.dashDy * 140);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.isBoss && e.telegraph > 0) {
        ctx.strokeStyle = `rgba(255, 72, 110, ${0.3 + e.telegraph * 0.7})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 16 * (1 - e.telegraph) + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(e.isBoss ? this.elapsed * 1.4 : e.angle);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;

      ctx.beginPath();
      if (e.type === 'swarmer') {
        ctx.moveTo(e.r + 3, 0);
        ctx.lineTo(-e.r, -e.r * 0.85);
        ctx.lineTo(-e.r * 0.45, 0);
        ctx.lineTo(-e.r, e.r * 0.85);
      } else if (e.type === 'dasher') {
        ctx.moveTo(e.r + 5, 0);
        ctx.lineTo(0, -e.r * 0.65);
        ctx.lineTo(-e.r - 2, 0);
        ctx.lineTo(0, e.r * 0.65);
      } else if (e.type === 'tank') {
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3;
          const px = Math.cos(ang) * e.r;
          const py = Math.sin(ang) * e.r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      } else {
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI) / 4;
          const rad = k % 2 === 0 ? e.r : e.r * 0.72;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      ctx.fill();
      if (e.type === 'tank' || e.isBoss) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      if (e.isBoss) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(e.x - 24, e.y - e.r - 11, 48, 5);
        ctx.fillStyle = '#ff48b0';
        ctx.fillRect(e.x - 24, e.y - e.r - 11, 48 * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    // Boss Bullet-Hell Projectiles
    for (const eb of this.enemyBullets) {
      ctx.fillStyle = '#ff48b0';
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Bullets with directional neon streak
    ctx.strokeStyle = '#a8fbff';
    ctx.lineWidth = 3;
    for (const b of this.bullets) {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025);
      ctx.stroke();
    }

    // Chain Lightning
    for (const b of this.boltsFx) {
      ctx.strokeStyle = `rgba(86, 232, 255, ${1 - b.life / b.maxLife})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }

    // Rotating Dual-Delta Prism Starfighter
    ctx.save();
    ctx.translate(this.player.x, this.player.y);
    ctx.rotate(this.player.angle);
    ctx.fillStyle = this.player.dashTimer > 0 ? '#fde047' : this.player.invuln > 0 ? '#ff9aa0' : '#56e8ff';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Player HP bar + Top XP hairline
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(this.player.x - 18, this.player.y + 18, 36, 4);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(this.player.x - 18, this.player.y + 18, 36 * Math.max(0, this.player.hp / this.player.maxHp), 4);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 0, this.w, 4);
    ctx.fillStyle = '#56e8ff';
    ctx.fillRect(0, 0, this.w * Math.min(1, this.player.xp / this.player.nextXp), 4);

    // Particles & Floating Damage Numbers
    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const dp of this.dmgPopups) {
      ctx.globalAlpha = 1 - dp.life / dp.maxLife;
      ctx.fillStyle = dp.color;
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dp.text, dp.x, dp.y);
    }
    ctx.globalAlpha = 1;

    // Kill-Streak / Boss Warning Banner
    if (this.banner) {
      const a = this.banner.life > 1.2 ? (this.banner.maxLife - this.banner.life) / 0.45 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = 'rgba(8, 12, 24, 0.85)';
      ctx.fillRect(this.w * 0.12, 18, this.w * 0.76, 30);
      ctx.strokeStyle = this.banner.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(this.w * 0.12, 18, this.w * 0.76, 30);
      ctx.fillStyle = this.banner.color;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.banner.text, this.w / 2, 33);
      ctx.restore();
    }

    // Virtual joystick
    if (this.stick.active) {
      ctx.strokeStyle = 'rgba(86, 232, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.stick.originX, this.stick.originY, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(86, 232, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(this.stick.originX + this.stick.dx * 28, this.stick.originY + this.stick.dy * 28, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.status === 'paused') {
      ctx.fillStyle = 'rgba(6, 9, 16, 0.72)';
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.fillStyle = '#56e8ff';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', this.w / 2, this.h * 0.45);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText('P 또는 ESC 키를 눌러 계속 플레이', this.w / 2, this.h * 0.52);
    }

    ctx.restore();
  }
}
