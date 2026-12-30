/**
 * PRISM ARCADE v7.0 — AAA 2D Soft-Body Diorama Physics Merge Engine
 * Powering MELON DROP (5 Modes) & NEKO MERGE (5 Modes):
 *
 * - Real Inverse-Mass (m = r^2) Zero-Jitter Collision Solver + Baumgarte Slop + Resting Sleep
 * - Rolling Torque (dTheta = vx / r * dt) + Floor Contact Shadows + Living Caustic Vessel
 * - Custom Illustrated Diorama Backdrops & Foregrounds per Game & Mode
 * - HOLD / SWAP Pocket ([C] or tap top-left) + NEXT Frosted Glass Pedestal
 * - Full Keyboard Controls (A/D / Arrows, Shift slow-aim, Space drop, C hold, 1/2 tools, P pause, R restart)
 * - Universal Chain Fever (x2.0 / Catnip x2.5) + Hit-Stop Freeze + Non-Blocking Evolution Cut-In Ribbon
 * - Radial Overflow Countdown Ring on the offending orb + Red Vignette + Accelerating Heartbeat Audio
 * - Anti-Misfire Game-Over Summary Modal + 1-Per-Run Emergency Revive + 9:16 Live-Crate Share Poster
 * - "SAVE MY CRATE!" Serverless Rescue Challenge (?game=suika&rescue=...)
 */

import { createRNG, getTodayDateKey, hashStringToSeed } from '../engine/rng.js';
import { getDifficultyPreset } from '../engine/difficulty.js';
import {
  buildArcadeChallengeUrl,
  buildArcadeShareText,
  encodeRescueCrate,
  exportArcadePosterDataUrl,
  shareOrCopy,
} from '../meta/shareCard.js';

export class PhysicsMergeGameBase {
  constructor(config, deps) {
    this.cfg = config;
    this.sound = deps.sound;
    this.getProfile = deps.getProfile;
    this.getRelayState = deps.getRelayState;
    this.onCoinsEarned = deps.onCoinsEarned;
    this.onSpendCoins = deps.onSpendCoins;
    this.onHighScore = deps.onHighScore;
    this.getModeBest = deps.getModeBest || (() => 0);
    this.onProgress = deps.onProgress;
    this.onSpeciesDiscovered = deps.onSpeciesDiscovered;
    this.onTrophyEvent = deps.onTrophyEvent;
    this.onRelayTrigger = deps.onRelayTrigger;
    this.getGlobalBonus = deps.getGlobalBonus || (() => ({ scoreMult: 1, coinMult: 1 }));
    this.getDifficulty = deps.getDifficulty || (() => 'standard');
    this.onDifficultyClear = deps.onDifficultyClear || null;
    this.onShowToast = deps.onShowToast || (() => {});
    this.onGoHome = deps.onGoHome || (() => {});

    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.dpr = 1;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.time = 0;
    this.initialized = false;
    this.activeModeId = config.modes[0].id;
    this.activeSkinId = config.skins ? config.skins[0].id : null;
    this.pendingModeSwitch = null;
    this.pendingModeTimer = 0;
    this.keys = { left: false, right: false, shift: false };
    this.snapshotCanvas = null;
  }

  getActiveMode() {
    return this.cfg.modes.find((m) => m.id === this.activeModeId) || this.cfg.modes[0];
  }

  _getEffectiveDifficultyId() {
    const mode = this.getActiveMode();
    if (mode.isDaily || this.rescue) return 'standard';
    return this.getDifficulty ? this.getDifficulty() : 'standard';
  }

  _getDifficultyPreset() {
    return getDifficultyPreset(this._getEffectiveDifficultyId());
  }

  setDifficulty() {
    const mode = this.getActiveMode();
    if (mode.isDaily) {
      this.onShowToast('오늘의 시드는 공정성을 위해 STANDARD 고정입니다', 2400);
      return;
    }
    this.resetGame();
  }

  applySkin(skinId) {
    if (!this.cfg.skins) return;
    const skin = this.cfg.skins.find((s) => s.id === skinId);
    if (!skin) return;
    this.activeSkinId = skin.id;
    this.cfg.tiers = skin.tiers;
    this.cfg.drawItem = skin.drawItem;
    this.cfg.drawBackdrop = skin.drawBackdrop;
    this.cfg.drawForeground = skin.drawForeground;
    this.cfg.bgTop = skin.bgTop;
    this.cfg.bgBottom = skin.bgBottom;
    this.cfg.wallColor = skin.wallColor;
    this.cfg.accentColor = skin.accentColor;
    try { localStorage.setItem('prism_merge_skin_v1', skin.id); } catch {}
    if (this.root) {
      this.root.querySelectorAll('[data-skin-id]').forEach((b) => {
        b.classList.toggle('active', b.dataset.skinId === skin.id);
      });
    }
  }

  mount(container, options = {}) {
    this.root = container;
    if (options.modeId && this.cfg.modes.some((m) => m.id === options.modeId)) {
      this.activeModeId = options.modeId;
    }
    if (this.cfg.skins) {
      let savedSkin = null;
      try { savedSkin = localStorage.getItem('prism_merge_skin_v1'); } catch {}
      const targetSkin = options.skinId || savedSkin || this.activeSkinId;
      if (targetSkin) this.applySkin(targetSkin);
    }

    const modeButtonsHtml = this.cfg.modes
      .map(
        (m) =>
          `<button class="mg-mode-pill ${m.id === this.activeModeId ? 'active' : ''}" data-submode="${m.id}">${m.label}</button>`
      )
      .join('');

    const skinStripHtml = this.cfg.skins
      ? `<div class="mg-mode-strip" id="pmSkinStrip" style="grid-template-columns:repeat(${this.cfg.skins.length},minmax(0,1fr));margin-bottom:4px;">${this.cfg.skins
          .map(
            (s) =>
              `<button class="mg-mode-pill ${s.id === this.activeSkinId ? 'active' : ''}" data-skin-id="${s.id}" style="--pill-accent:${s.accentColor}">${s.label}</button>`
          )
          .join('')}</div>`
      : '';

    this.root.innerHTML = `
      <div class="mini-game-shell">
        ${skinStripHtml}
        <div class="mg-mode-strip five-col" id="pmModeStrip">${modeButtonsHtml}</div>
        <div class="mg-mode-meta" id="pmModeMeta">
          <span class="mg-mode-tagline" id="pmModeTagline">-</span>
          <span class="mg-mode-best num" id="pmModeBest">BEST 0</span>
        </div>
        <div class="mg-hud">
          <div class="mg-stat"><span id="pmLeftLabel">MAX</span><strong class="num" id="pmLeftVal">-</strong></div>
          <div class="mg-stat center"><span>SCORE</span><strong class="num" id="pmScore">0</strong></div>
          <div class="mg-stat right"><span>CHAIN</span><strong class="num" id="pmChain">x1</strong></div>
        </div>
        <div class="mg-canvas-wrap pm-stage-wrap">
          <canvas id="pmCanvas" class="mg-canvas"></canvas>
          <div class="pm-overlay hidden" id="pmPauseOverlay">
            <div class="pm-card">
              <div class="pm-card-kicker">PAUSED · CONTROLS</div>
              <h3 class="pm-card-title">${this.cfg.title}</h3>
              <p class="pm-card-sub" id="pmPauseRule">-</p>
              <div class="pm-key-grid">
                <div><kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd><span>조준 이동</span></div>
                <div><kbd>Space</kbd> / <kbd>↓</kbd><span>과일·냥이 투하</span></div>
                <div><kbd>C</kbd> / 좌상단 탭<span>HOLD 보관·교체</span></div>
                <div><kbd>1</kbd> / <kbd>2</kbd><span>미니 정리 / 흔들기</span></div>
                <div><kbd>Shift</kbd><span>정밀 저속 조준</span></div>
                <div><kbd>P</kbd> / <kbd>R</kbd><span>일시정지 / 재시작</span></div>
              </div>
              <div class="pm-card-actions">
                <button class="mg-action-btn accent" id="pmResumeBtn">계속 플레이 (P)</button>
                <button class="mg-action-btn" id="pmPauseRestartBtn">새 게임 (R)</button>
              </div>
            </div>
          </div>
          <div class="pm-overlay hidden" id="pmEndOverlay">
            <div class="pm-card pm-end-card" id="pmEndCard"></div>
          </div>
        </div>
        <div class="mg-controls-bar four-col">
          <button class="mg-action-btn" id="pmHoldBtn" title="보관/교체 (C)">보관 [C]</button>
          <button class="mg-action-btn accent" id="pmPopBtn" title="작은 오브 정리 (1)">정리 (1)</button>
          <button class="mg-action-btn" id="pmShakeBtn" title="상자 흔들기 (2)">흔들기 (2)</button>
          <button class="mg-action-btn" id="pmPauseBtn" title="일시정지 및 조작법 (P)">도움/정지</button>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('#pmCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.elModeTagline = this.root.querySelector('#pmModeTagline');
    this.elModeBest = this.root.querySelector('#pmModeBest');
    this.elLeftLabel = this.root.querySelector('#pmLeftLabel');
    this.elLeftVal = this.root.querySelector('#pmLeftVal');
    this.elScore = this.root.querySelector('#pmScore');
    this.elChain = this.root.querySelector('#pmChain');
    this.elHoldBtn = this.root.querySelector('#pmHoldBtn');
    this.elPopBtn = this.root.querySelector('#pmPopBtn');
    this.elShakeBtn = this.root.querySelector('#pmShakeBtn');
    this.elPauseBtn = this.root.querySelector('#pmPauseBtn');
    this.elPauseOverlay = this.root.querySelector('#pmPauseOverlay');
    this.elPauseRule = this.root.querySelector('#pmPauseRule');
    this.elEndOverlay = this.root.querySelector('#pmEndOverlay');
    this.elEndCard = this.root.querySelector('#pmEndCard');

    this.root.querySelectorAll('[data-skin-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetSkin = btn.dataset.skinId;
        if (targetSkin === this.activeSkinId) return;
        this.sound.playClick();
        this.applySkin(targetSkin);
        this.onShowToast(`테마 스킨 변경: ${btn.textContent}`, 1600);
      });
    });

    this.root.querySelectorAll('[data-submode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetMode = btn.dataset.submode;
        if (targetMode === this.activeModeId) return;
        if (this.status === 'playing' && this.score > 0 && this.pendingModeSwitch !== targetMode) {
          this.sound.playClick();
          this.pendingModeSwitch = targetMode;
          this.pendingModeTimer = 2.6;
          this.onShowToast(`진행 중! "${btn.textContent}" 한 번 더 누르면 즉시 전환`, 2200);
          return;
        }
        this.pendingModeSwitch = null;
        this.sound.playClick();
        this.activeModeId = targetMode;
        this._syncModePills();
        this.resetGame();
      });
    });

    this.elHoldBtn.addEventListener('click', () => this._triggerHoldSwap());
    this.elPopBtn.addEventListener('click', () => this._triggerPopSmall());
    this.elShakeBtn.addEventListener('click', () => this._triggerShake());
    this.elPauseBtn.addEventListener('click', () => this.togglePause());
    this.root.querySelector('#pmResumeBtn').addEventListener('click', () => this.togglePause(false));
    this.root.querySelector('#pmPauseRestartBtn').addEventListener('click', () => {
      this.sound.playClick();
      this.togglePause(false);
      this.resetGame();
    });

    this._onPointerDown = (e) => {
      if (this.status !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      // Clicking top-left HOLD pedestal swaps immediately!
      if (px <= 68 && py <= 68) {
        this._triggerHoldSwap();
        return;
      }
      // Tapping the bottom 11-tier Evolution Strip inspects the tier instead of accidentally dropping!
      if (py >= this.h - this.evoStripH - 8) {
        const wallL = this.wallPad;
        const wallR = this.w - this.wallPad;
        const step = (wallR - wallL - 22) / Math.max(1, this.cfg.tiers.length - 1);
        const idx = Math.max(0, Math.min(this.cfg.tiers.length - 1, Math.round((px - (wallL + 11)) / step)));
        const spec = this.cfg.tiers[idx];
        const nextSpec = this.cfg.tiers[idx + 1];
        this.sound.playClick();
        this.evoTooltip = {
          idx,
          x: wallL + 11 + idx * step,
          text: nextSpec
            ? `${idx + 1}. ${spec.name} (+${spec.pts}) → ${nextSpec.name}`
            : `${idx + 1}. 👑 ${spec.name} (+${spec.pts} · 최종!)`,
          color: spec.hi,
          life: 2.1,
        };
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
      this._dropCurrent();
    };
    this._onPointerCancel = () => { this.aiming = false; };
    this._onContextMenu = (e) => {
      e.preventDefault();
      if (this.status === 'playing') this._triggerHoldSwap();
    };
    this._onResize = () => this.resize();
    this._onKeyDown = (e) => this._handleKeyDown(e);
    this._onKeyUp = (e) => this._handleKeyUp(e);

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.resize();
    if (!this.initialized || options.modeId || options.seed || options.rescue) {
      this.resetGame(options);
      this.initialized = true;
    } else {
      this._syncModePills();
      this._syncHud();
    }
    this.start();
  }

  _getEffectiveGameId() {
    if (this.activeSkinId === 'fruit') return 'suika';
    if (this.activeSkinId === 'crystal') return 'merge';
    return this.cfg.gameId;
  }

  applyLaunchOptions(options = {}) {
    if (options.skinId) this.applySkin(options.skinId);
    if (options.modeId && this.cfg.modes.some((m) => m.id === options.modeId)) {
      this.activeModeId = options.modeId;
      this._syncModePills();
    }
    this.resetGame(options);
  }

  unmount() {
    this.stop();
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    }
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

  _syncModePills() {
    if (!this.root) return;
    this.root.querySelectorAll('[data-submode]').forEach((b) => {
      const id = b.dataset.submode;
      const mode = this.cfg.modes.find((m) => m.id === id);
      const mastered = this.getModeBest(this.cfg.gameId, id) >= 1000;
      b.classList.toggle('active', id === this.activeModeId);
      b.classList.toggle('mastered', mastered);
      if (mode) b.textContent = mastered ? `★ ${mode.label}` : mode.label;
    });
  }

  _handleKeyDown(e) {
    if (!this.root || document.querySelector('.modal-backdrop:not(.hidden)')) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { this.keys.left = true; e.preventDefault(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { this.keys.right = true; e.preventDefault(); }
    else if (e.key === 'Shift') { this.keys.shift = true; }
    else if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') && this.status === 'playing') {
      e.preventDefault();
      this._dropCurrent();
    } else if (e.code === 'KeyC' && this.status === 'playing') {
      e.preventDefault();
      this._triggerHoldSwap();
    } else if (e.code === 'Digit1' && this.status === 'playing') {
      this._triggerPopSmall();
    } else if (e.code === 'Digit2' && this.status === 'playing') {
      this._triggerShake();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.status === 'playing' || this.status === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
    } else if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) {
      if (this.status === 'gameover' && performance.now() >= this.endLockoutUntil) {
        this.sound.playClick();
        this.resetGame();
      }
    }
  }

  _handleKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    else if (e.key === 'Shift') this.keys.shift = false;
  }

  togglePause(forceState) {
    if (this.status === 'gameover') return;
    const nextPaused = typeof forceState === 'boolean' ? forceState : this.status !== 'paused';
    this.status = nextPaused ? 'paused' : 'playing';
    this.sound.playClick();
    if (this.elPauseRule) {
      const m = this.getActiveMode();
      this.elPauseRule.textContent = `${m.label} — ${m.tagline}`;
    }
    this.elPauseOverlay?.classList.toggle('hidden', !nextPaused);
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(280, Math.floor(rect.width));
    this.h = Math.max(360, Math.floor(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.dangerY = 78;
    this.evoStripH = 34;
    const diffCfg = this._getDifficultyPreset().suika;
    this.wallPad = 14 + (diffCfg?.narrowPad || 0);
  }

  _initRng(options = {}) {
    const mode = this.getActiveMode();
    if (mode.isDaily) {
      this.seed = hashStringToSeed(`${this.cfg.gameId}:daily:${getTodayDateKey()}`);
    } else if (options.seed !== undefined && options.seed !== null) {
      this.seed = options.seed;
    } else {
      this.seed = Math.floor(100000 + Math.random() * 899999);
    }
    this.rng = createRNG(this.seed);
  }

  _rollDropTier() {
    if (this.rescueQueue && this.rescueQueue.length > 0) {
      return this.rescueQueue.shift();
    }
    const mode = this.getActiveMode();
    if (mode.bombEvery && (this.dropsCount + 1) % mode.bombEvery === 0) {
      return -1;
    }
    const minT = mode.minDropTier || 0;
    const diffCfg = this._getDifficultyPreset().suika;
    const maxT = Math.min(this.cfg.tiers.length - 3, (mode.maxDropTier ?? 4) + (diffCfg?.dropMaxDelta || 0));
    const rnd = this.rng ? this.rng.next() : Math.random();
    return minT + Math.floor(rnd * (maxT - minT + 1));
  }

  resetGame(options = {}) {
    if (options.modeId && this.cfg.modes.some((m) => m.id === options.modeId)) {
      this.activeModeId = options.modeId;
      this._syncModePills();
    }
    const mode = this.getActiveMode();
    this._initRng(options);

    this.status = 'playing';
    this.elPauseOverlay?.classList.add('hidden');
    this.elEndOverlay?.classList.add('hidden');
    this.pendingModeSwitch = null;

    this.score = 0;
    this.maxChain = 1;
    this.chain = 0;
    this.chainTimer = 0;
    this.fever = 0;
    this.feverTimer = 0;
    this.dropsCount = 0;
    this.mergesCount = 0;
    this.coinsEarnedRun = 0;
    this.maxTierReached = mode.minDropTier || 0;
    this.timeLeft = mode.timeLimit || null;

    // Relay overdrive grants +1 free tool at start!
    const relay = this.getRelayState ? this.getRelayState() : null;
    const hasRelayBonus = !!(relay && relay.active && relay.sourceGame !== this.cfg.gameId);
    const diffPreset = this._getDifficultyPreset();
    const diffCfg = diffPreset.suika;
    this.wallPad = 14 + (diffCfg?.narrowPad || 0);
    this.crownAwardedThisRun = false;
    this.windTimer = 0;
    this.windDir = 0;

    this.shakeCharges = Math.max(0, 2 + (diffCfg?.bonusShake || 0) + (hasRelayBonus ? 1 : 0));
    this.popCharges = Math.max(0, 1 + (diffCfg?.bonusPop || 0) + (hasRelayBonus ? 1 : 0));
    if (hasRelayBonus) {
      this.onTrophyEvent?.('relay_chain');
    }

    this.reviveUsed = false;
    this.dangerTimer = 0;
    this.dangerOffender = null;
    this.dropCooldown = 0;
    this.hitStop = 0;
    this.aiming = false;
    this.aimX = (this.w || 340) / 2;
    this.holdTier = null;
    this.holdUsedThisDrop = false;
    this.holdAnim = 0;

    this.rivalScore = options.rivalScore || 0;
    this.rescue = options.rescue || null;
    this.rescueDropsLeft = this.rescue ? 3 : null;
    this.rescueQueue = this.rescue ? [...this.rescue.nextTiers] : null;
    this.rescueWon = false;

    this.items = [];
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.cutInBanner = null;
    this.shake = 0;
    this.endLockoutUntil = 0;
    this.newBestThisRun = false;

    if (this.rescue) {
      this.score = this.rescue.senderScore;
      this.shakeCharges = 1;
      this.popCharges = 0;
      const w = this.w || 340;
      const h = this.h || 420;
      for (const it of this.rescue.items) {
        const tier = Math.max(0, Math.min(this.cfg.tiers.length - 1, it.tier));
        const r = this.cfg.tiers[tier].r;
        this.items.push({
          x: Math.max(this.wallPad + r, Math.min(w - this.wallPad - r, it.nx * w)),
          y: Math.max(this.dangerY + 8, Math.min(h - this.evoStripH - 12 - r, it.ny * h)),
          vx: 0,
          vy: 0,
          rot: 0,
          vrot: 0,
          r,
          tier,
          isBomb: false,
          age: 2,
          merged: false,
          sx: 1,
          sy: 1,
          svx: 0,
          svy: 0,
          mood: 'bump',
          moodTimer: 0.6,
          blinkPhase: Math.random() * 6,
        });
        if (tier > this.maxTierReached) this.maxTierReached = tier;
      }
      this.onShowToast(`🆘 구출 미션! 3드롭 + 흔들기 1회로 ${this.rescue.senderScore.toLocaleString()}점 역전!`, 3400);
    } else if (diffCfg?.prefill > 0) {
      // Hardcore / Eclipse tactical starter clutter on floor
      const w = this.w || 340;
      const h = this.h || 420;
      const floorY = h - (this.evoStripH || 34) - 12;
      for (let i = 0; i < diffCfg.prefill; i++) {
        const tier = i % 3;
        const r = this.cfg.tiers[tier].r;
        const frac = (i + 1) / (diffCfg.prefill + 1);
        this.items.push({
          x: Math.max(this.wallPad + r, Math.min(w - this.wallPad - r, this.wallPad + frac * (w - this.wallPad * 2))),
          y: floorY - r - 2,
          vx: 0,
          vy: 0,
          rot: 0,
          vrot: 0,
          r,
          tier,
          isBomb: false,
          age: 2,
          merged: false,
          sx: 1,
          sy: 1,
          svx: 0,
          svy: 0,
          mood: 'idle',
          moodTimer: 0,
          blinkPhase: Math.random() * 6,
        });
      }
    }

    this.currentTier = this._rollDropTier();
    this.nextTier = this._rollDropTier();
    this._syncHud();
  }

  _syncHud() {
    if (!this.elScore) return;
    const mode = this.getActiveMode();
    const best = this.getModeBest(this.cfg.gameId, this.activeModeId);

    this.elScore.textContent = this.score.toLocaleString();
    this.elChain.textContent = `x${Math.max(1, this.chain)}`;

    if (this.elModeBest) {
      this.elModeBest.textContent = `BEST ${Math.max(best, this.score).toLocaleString()}`;
    }

    if (this.elModeTagline) {
      if (this.rescue) {
        this.elModeTagline.textContent = `🆘 구출 미션 · 남은 드롭 ${this.rescueDropsLeft} · 목표 ${(this.rescue.senderScore + 1).toLocaleString()}점`;
      } else if (mode.bombEvery) {
        const rem = mode.bombEvery - (this.dropsCount % mode.bombEvery);
        this.elModeTagline.textContent = `${mode.tagline} · 다음 폭탄 ${rem}드롭 후`;
      } else if (this.rivalScore > 0) {
        const diff = this.score - this.rivalScore;
        this.elModeTagline.textContent = diff > 0
          ? `라이벌(${this.rivalScore.toLocaleString()}) +${diff.toLocaleString()}점 리드 중!`
          : `라이벌 목표: ${this.rivalScore.toLocaleString()}점`;
      } else if (this.feverTimer > 0) {
        const mult = mode.feverMode ? '×2.5' : '×2.0';
        this.elModeTagline.textContent = `⚡ FEVER OVERDRIVE ${mult} (${this.feverTimer.toFixed(1)}s)`;
      } else if (this.windDir !== 0) {
        this.elModeTagline.textContent = `🌬️ ECLIPSE 횡풍 ${this.windDir > 0 ? '→→→' : '←←←'} · ${mode.tagline}`;
      } else {
        const diffPreset = this._getDifficultyPreset();
        const diffTag = diffPreset.id !== 'standard' ? `[${diffPreset.shortLabel} ×${diffPreset.scoreMult.toFixed(1)}] ` : '';
        this.elModeTagline.textContent = `${diffTag}${mode.tagline}`;
      }
    }

    if (this.timeLeft !== null) {
      this.elLeftLabel.textContent = 'TIME';
      this.elLeftVal.textContent = `${Math.max(0, this.timeLeft).toFixed(1)}s`;
    } else if (this.feverTimer > 0 || mode.feverMode) {
      this.elLeftLabel.textContent = 'FEVER';
      this.elLeftVal.textContent =
        this.feverTimer > 0
          ? `${mode.feverMode ? '×2.5' : '×2.0'} (${this.feverTimer.toFixed(0)}s)`
          : `${Math.floor(this.fever)}%`;
    } else {
      this.elLeftLabel.textContent = 'MAX';
      this.elLeftVal.textContent = this.cfg.tiers[this.maxTierReached]?.name || '-';
    }

    if (this.elHoldBtn) {
      const holdName = this.holdTier === null ? '비어있음' : this.holdTier === -1 ? '폭탄' : this.cfg.tiers[this.holdTier].name;
      this.elHoldBtn.textContent = this.holdTier === null ? '보관 [C]' : `교체:${holdName}`;
      this.elHoldBtn.disabled = this.holdUsedThisDrop || this.status !== 'playing';
    }
    this.elPopBtn.textContent = `정리 (${this.popCharges})`;
    this.elPopBtn.disabled = this.popCharges <= 0 || this.status !== 'playing' || this.items.length === 0;
    this.elShakeBtn.textContent = `흔들기 (${this.shakeCharges})`;
    this.elShakeBtn.disabled = this.shakeCharges <= 0 || this.status !== 'playing';
  }

  _getCurrentRadius(tier) {
    if (tier === -1) return 20;
    return this.cfg.tiers[tier].r;
  }

  _updateAimX(e) {
    const rect = this.canvas.getBoundingClientRect();
    const r = this._getCurrentRadius(this.currentTier);
    const x = e.clientX - rect.left;
    this.aimX = Math.max(this.wallPad + r, Math.min(this.w - this.wallPad - r, x));
  }

  _triggerHoldSwap() {
    if (this.status !== 'playing' || this.holdUsedThisDrop) return;
    this.sound.playVault();
    if (this.holdTier === null) {
      this.holdTier = this.currentTier;
      this.currentTier = this.nextTier;
      this.nextTier = this._rollDropTier();
    } else {
      const tmp = this.currentTier;
      this.currentTier = this.holdTier;
      this.holdTier = tmp;
    }
    this.holdUsedThisDrop = true;
    this.holdAnim = 1;
    const r = this._getCurrentRadius(this.currentTier);
    this.aimX = Math.max(this.wallPad + r, Math.min(this.w - this.wallPad - r, this.aimX));
    this._syncHud();
  }

  _dropCurrent() {
    if (this.dropCooldown > 0 || this.status !== 'playing') return;
    const mode = this.getActiveMode();
    const tier = this.currentTier;
    const r = this._getCurrentRadius(tier);
    this.dropsCount += 1;

    this.items.push({
      x: this.aimX,
      y: 44,
      vx: ((this.rng ? this.rng.next() : Math.random()) - 0.5) * 6,
      vy: mode.gravityScale < 0.5 ? 48 : 30,
      rot: 0,
      vrot: 0,
      r,
      tier,
      isBomb: tier === -1,
      age: 0,
      merged: false,
      sx: 0.88,
      sy: 1.14,
      svx: 0,
      svy: 0,
      mood: 'drop',
      moodTimer: 0.5,
      blinkPhase: Math.random() * 6,
    });

    const pan = (this.aimX / Math.max(1, this.w)) * 2 - 1;
    this.sound.playPlace(tier === -1 ? 4 : tier + 1, pan);

    if (this.rescue && this.rescueDropsLeft !== null) {
      this.rescueDropsLeft = Math.max(0, this.rescueDropsLeft - 1);
    }

    this.currentTier = this.nextTier;
    this.nextTier = this._rollDropTier();
    this.holdUsedThisDrop = false;
    const nextR = this._getCurrentRadius(this.currentTier);
    this.aimX = Math.max(this.wallPad + nextR, Math.min(this.w - this.wallPad - nextR, this.aimX));
    this.dropCooldown = mode.dropCooldown || 0.28;
    this._syncHud();
  }

  _triggerPopSmall() {
    if (this.popCharges <= 0 || this.status !== 'playing' || this.items.length === 0) return;
    this.popCharges -= 1;
    this.sound.playBomb();
    const sorted = [...this.items].sort((a, b) => a.tier - b.tier);
    const targets = sorted.slice(0, Math.min(3, sorted.length));
    for (const t of targets) {
      t.merged = true;
      this._burst(t.x, t.y, t.isBomb ? '#ff4d6d' : this.cfg.tiers[t.tier].color, 18);
      this.rings.push({ x: t.x, y: t.y, r: t.r, maxR: t.r * 2.5, life: 0.36, maxLife: 0.36, color: '#ffffff' });
    }
    this.items = this.items.filter((o) => !o.merged);
    this.shake = Math.max(this.shake, 7);
    this.popups.push({ x: this.w / 2, y: this.h * 0.44, text: '미니 정리!', color: '#7dd3fc', life: 1.0, maxLife: 1.0, big: true });
    this._syncHud();
  }

  _triggerShake() {
    if (this.shakeCharges <= 0 || this.status !== 'playing') return;
    this.shakeCharges -= 1;
    this.sound.playBomb();
    this.shake = 14;
    for (const o of this.items) {
      o.vx += (Math.random() - 0.5) * 320;
      o.vy -= 170 + Math.random() * 140;
      o.mood = 'bump';
      o.moodTimer = 0.7;
    }
    this.popups.push({ x: this.w / 2, y: this.h * 0.44, text: '상자 흔들기!', color: '#fde047', life: 0.95, maxLife: 0.95, big: true });
    this._syncHud();
  }

  _detonateBomb(bomb) {
    if (bomb.merged) return;
    bomb.merged = true;
    this.sound.playBomb();
    this.hitStop = 0.055;
    this.shake = 16;
    const blastR = 112;
    this._burst(bomb.x, bomb.y, '#ff595e', 34);
    this.rings.push({ x: bomb.x, y: bomb.y, r: 16, maxR: blastR * 1.18, life: 0.45, maxLife: 0.45, color: '#ffca3a' });

    let cleared = 0;
    for (const o of this.items) {
      if (o === bomb || o.merged) continue;
      const d = Math.hypot(o.x - bomb.x, o.y - bomb.y);
      if (d <= blastR + o.r && o.tier <= 4) {
        o.merged = true;
        cleared += 1;
        this._burst(o.x, o.y, this.cfg.tiers[o.tier].color, 12);
      } else if (d <= blastR * 1.9) {
        const nx = (o.x - bomb.x) / Math.max(1, d);
        const ny = (o.y - bomb.y) / Math.max(1, d);
        o.vx += nx * 240;
        o.vy += ny * 240 - 90;
        o.mood = 'bump';
        o.moodTimer = 0.65;
      }
    }
    const pts = Math.round((130 + cleared * 70) * this._getScoreMult());
    this.score += pts;
    this.onTrophyEvent?.('bomb_surgeon');
    this.popups.push({ x: bomb.x, y: bomb.y - 12, text: `BOOM! +${pts}`, color: '#ffca3a', life: 1.1, maxLife: 1.1, big: true });
    this._checkHighScore();
  }

  _getScoreMult() {
    const mode = this.getActiveMode();
    const gBonus = this.getGlobalBonus();
    const diffMult = this._getDifficultyPreset().scoreMult || 1;
    const feverMult = this.feverTimer > 0 ? (mode.feverMode ? 2.5 : 2.0) : 1;
    const relay = this.getRelayState ? this.getRelayState() : null;
    const relayMult = relay && relay.active && relay.sourceGame !== this.cfg.gameId ? 1.5 : 1;
    return (gBonus.scoreMult || 1) * diffMult * feverMult * relayMult;
  }

  _getCoinMult() {
    const gBonus = this.getGlobalBonus();
    const diffMult = this._getDifficultyPreset().coinMult || 1;
    const relay = this.getRelayState ? this.getRelayState() : null;
    const relayMult = relay && relay.active && relay.sourceGame !== this.cfg.gameId ? 2.0 : 1;
    return (gBonus.coinMult || 1) * diffMult * relayMult;
  }

  _checkHighScore() {
    const isNew = this.onHighScore?.(this.cfg.gameId, this.score, this.activeModeId);
    if (isNew) {
      this.newBestThisRun = true;
      this._syncModePills();
    }
    const mode = this.getActiveMode();
    if (this.score >= 2500) this.onTrophyEvent?.('merge_score2500');
    if (mode.gravityScale < 0.5 && this.score >= 1000) this.onTrophyEvent?.('lowg_juggler');

    if (!this.rescue && !this.crownAwardedThisRun && (this.score >= 1500 || this.maxTierReached >= 8)) {
      this.crownAwardedThisRun = true;
      this.onDifficultyClear?.(this.cfg.gameId, this._getEffectiveDifficultyId());
    }

    if (this.rescue && !this.rescueWon && this.score > this.rescue.senderScore) {
      this.rescueWon = true;
      this.sound.playEvolutionFanfare(10);
      this.onTrophyEvent?.('rescue_hero');
      const bonus = Math.round(45 * this._getCoinMult());
      this.coinsEarnedRun += bonus;
      this.onCoinsEarned?.(bonus, `🎉 기적의 구출 성공! +${bonus} 코인`);
      this.cutInBanner = {
        kicker: 'MIRACLE RESCUE!',
        title: `${this.rescue.senderScore.toLocaleString()}점 역전 구출 성공!`,
        color: '#fde047',
        life: 2.2,
        maxLife: 2.2,
      };
    }
  }

  _burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 36,
        r: 2 + Math.random() * 4.2,
        color,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        spark: Math.random() < 0.35,
      });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      if (document.hidden) {
        this.lastTime = now;
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.032, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  _triggerGameOver(reason = 'overflow') {
    if (this.status === 'gameover') return;
    this.status = 'gameover';
    this.endReason = reason;
    this.endLockoutUntil = performance.now() + 650;
    this.sound.playGameOver();

    // Capture crisp live crate snapshot for 9:16 Share Poster!
    this.draw();
    try {
      const snap = document.createElement('canvas');
      snap.width = this.canvas.width;
      snap.height = this.canvas.height;
      snap.getContext('2d').drawImage(this.canvas, 0, 0);
      this.snapshotCanvas = snap;
    } catch {
      this.snapshotCanvas = null;
    }

    this._checkHighScore();
    this._syncHud();
    this._renderEndOverlay();
  }

  _triggerEmergencyRevive() {
    if (this.reviveUsed || this.endReason === 'time') return;
    const cost = 35;
    const ok = this.onSpendCoins ? this.onSpendCoins(cost) : false;
    if (!ok) {
      this.sound.playInvalid();
      this.onShowToast(`코인이 부족합니다! (필요: ${cost} 코인)`, 2000);
      return;
    }
    this.reviveUsed = true;
    this.status = 'playing';
    this.dangerTimer = 0;
    this.dangerOffender = null;
    this.elEndOverlay?.classList.add('hidden');
    this.sound.playEvolutionFanfare(9);

    // Pop top 4 highest items near overflow line!
    const highest = [...this.items].sort((a, b) => a.y - b.y).slice(0, 4);
    for (const t of highest) {
      t.merged = true;
      this._burst(t.x, t.y, t.isBomb ? '#ff4d6d' : this.cfg.tiers[t.tier].color, 22);
      this.rings.push({ x: t.x, y: t.y, r: t.r, maxR: t.r * 2.8, life: 0.45, maxLife: 0.45, color: '#fde047' });
    }
    this.items = this.items.filter((o) => !o.merged);
    this.shake = 12;
    this.popups.push({ x: this.w / 2, y: this.h * 0.4, text: '긴급 부활! 위기 4개 소거', color: '#fde047', life: 1.4, maxLife: 1.4, big: true });
    this._syncHud();
  }

  _renderEndOverlay() {
    if (!this.elEndOverlay || !this.elEndCard) return;
    const mode = this.getActiveMode();
    const best = Math.max(this.score, this.getModeBest(this.cfg.gameId, this.activeModeId));
    const maxTier = this.cfg.tiers[this.maxTierReached];
    const nextTier = this.cfg.tiers[this.maxTierReached + 1];
    const rankGrade =
      this.maxTierReached >= 10 || this.score >= 5000 ? 'MYTHIC'
      : this.score >= 3000 ? 'SS'
      : this.score >= 1800 ? 'S'
      : this.score >= 900 ? 'A'
      : this.score >= 400 ? 'B' : 'C';

    const nearMissText =
      this.maxTierReached >= this.cfg.tiers.length - 1
        ? `👑 최종 단계 [${maxTier.name}] 정복 달성!`
        : nextTier
        ? `${maxTier.name} 도달! 다음 [${nextTier.name}]까지 딱 1단계!`
        : `${maxTier.name} 도달!`;

    const allowRevive = this._getDifficultyPreset().suika?.allowRevive !== false;
    const canRevive = allowRevive && !this.reviveUsed && this.endReason === 'overflow';
    const profileCoins = this.getProfile ? this.getProfile().coins : 0;

    // Suggest next mode
    const idx = this.cfg.modes.findIndex((m) => m.id === this.activeModeId);
    const nextMode = this.cfg.modes[(idx + 1) % this.cfg.modes.length];

    this.elEndCard.innerHTML = `
      <div class="pm-end-head">
        <span class="pm-rank-chip">${rankGrade}</span>
        <div>
          <div class="pm-card-kicker">${this.cfg.title} · ${mode.label}</div>
          <h3 class="pm-end-score num">${this.score.toLocaleString()}</h3>
        </div>
      </div>
      ${this.newBestThisRun ? '<div class="pm-new-best">★ NEW MODE BEST! 최고 기록 경신 ★</div>' : `<div class="pm-delta-line">모드 최고 기록: ${best.toLocaleString()}점</div>`}
      <div class="pm-near-miss">${nearMissText}</div>

      <div class="pm-end-stats">
        <div><span>최고 진화</span><strong>${maxTier.name}</strong></div>
        <div><span>최대 연쇄</span><strong class="num">x${this.maxChain}</strong></div>
        <div><span>획득 코인</span><strong class="num">+${this.coinsEarnedRun}</strong></div>
      </div>

      ${canRevive ? `<button class="pm-revive-btn" id="pmEndRevive">⚡ 긴급 부활 — 상단 4개 제거 (35 코인 · 보유 ${profileCoins})</button>` : ''}

      <div class="pm-end-actions">
        <button class="mg-action-btn accent" id="pmEndRetry">다시 도전 (R)</button>
        <button class="mg-action-btn" id="pmEndNextMode">${nextMode.label} 도전</button>
      </div>
      <div class="pm-end-share-row">
        <button class="pm-share-btn" id="pmEndPoster">📸 9:16 포스터 저장</button>
        <button class="pm-share-btn rescue" id="pmEndRescue">🆘 구출 도전장 복사</button>
      </div>
    `;

    this.elEndOverlay.classList.remove('hidden');

    const safeTap = (fn) => () => {
      if (performance.now() < this.endLockoutUntil) return;
      fn();
    };

    this.elEndCard.querySelector('#pmEndRevive')?.addEventListener('click', safeTap(() => this._triggerEmergencyRevive()));
    this.elEndCard.querySelector('#pmEndRetry')?.addEventListener('click', safeTap(() => {
      this.sound.playClick();
      this.resetGame();
    }));
    this.elEndCard.querySelector('#pmEndNextMode')?.addEventListener('click', safeTap(() => {
      this.sound.playClick();
      this.activeModeId = nextMode.id;
      this._syncModePills();
      this.resetGame();
    }));
    this.elEndCard.querySelector('#pmEndPoster')?.addEventListener('click', safeTap(() => {
      this.sound.playCoin();
      const dataUrl = exportArcadePosterDataUrl({
        title: this.cfg.title,
        modeLabel: mode.label,
        score: this.score,
        bestScore: best,
        maxTierName: maxTier.name,
        chain: this.maxChain,
        accentColor: this.cfg.accentColor,
        bgTop: this.cfg.bgTop,
        bgBottom: this.cfg.bgBottom,
        rankGrade,
        isNewBest: this.newBestThisRun,
        snapshotCanvas: this.snapshotCanvas,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${this.cfg.gameId}-${this.activeModeId}-${this.score}.png`;
      a.click();
      this.onShowToast('9:16 라이브 상자 포스터 저장 완료!', 2400);
    }));
    this.elEndCard.querySelector('#pmEndRescue')?.addEventListener('click', safeTap(async () => {
      this.sound.playCoin();
      const rescueCode = encodeRescueCrate({
        items: this.items,
        nextTiers: [this.currentTier, this.nextTier, this._rollDropTier(), this._rollDropTier()],
        score: this.score,
        modeId: this.activeModeId,
        w: this.w,
        h: this.h,
      });
      const url = buildArcadeChallengeUrl({
        gameId: this.cfg.gameId,
        modeId: this.activeModeId,
        rescue: rescueCode,
      });
      const text = buildArcadeShareText({
        title: this.cfg.title,
        modeLabel: mode.label,
        score: this.score,
        maxTierName: maxTier.name,
        chain: this.maxChain,
        url,
        isRescue: true,
      });
      const res = await shareOrCopy({
        title: `${this.cfg.title} 구출 도전장`,
        text,
        url,
      });
      if (res.method === 'share') {
        this.onShowToast('🆘 구출 도전장 공유 완료!', 2600);
      } else if (res.method === 'clipboard') {
        this.onShowToast('🆘 구출 도전장 링크 복사 완료! 친구에게 보내보세요!', 2800);
      } else if (res.method !== 'cancelled') {
        this.onShowToast('구출 도전장 생성 완료! 주소창에서 공유해 보세요.', 2400);
      }
    }));
  }

  update(dt) {
    this.time += dt;
    if (this.pendingModeTimer > 0) {
      this.pendingModeTimer -= dt;
      if (this.pendingModeTimer <= 0) this.pendingModeSwitch = null;
    }
    if (this.holdAnim > 0) this.holdAnim = Math.max(0, this.holdAnim - dt * 4);
    if (this.cutInBanner) {
      this.cutInBanner.life -= dt;
      if (this.cutInBanner.life <= 0) this.cutInBanner = null;
    }
    if (this.evoTooltip) {
      this.evoTooltip.life -= dt;
      if (this.evoTooltip.life <= 0) this.evoTooltip = null;
    }

    if (this.status !== 'playing') return;

    // Keyboard smooth aim movement
    if (this.keys.left || this.keys.right) {
      const spd = this.keys.shift ? 130 : 320;
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const r = this._getCurrentRadius(this.currentTier);
      this.aimX = Math.max(this.wallPad + r, Math.min(this.w - this.wallPad - r, this.aimX + dir * spd * dt));
    }

    // Hit-stop freeze frame for juicy big merges!
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.shake = Math.max(0, this.shake - dt * 18);
      return;
    }

    const mode = this.getActiveMode();
    if (this.dropCooldown > 0) this.dropCooldown -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);

    if (this.chainTimer > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) {
        this.chain = 0;
        this._syncHud();
      }
    }

    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      this._syncHud();
    }

    if (this.timeLeft !== null) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this._triggerGameOver('time');
        return;
      }
      this._syncHud();
    }

    const wallL = this.wallPad;
    const wallR = this.w - this.wallPad;
    const floorY = this.h - this.evoStripH - 12;
    const diffCfg = this._getDifficultyPreset().suika;
    const grav = 660 * (mode.gravityScale || 1.0) * (diffCfg?.gravMult || 1.0);
    const bounce = mode.restitution ?? 0.24;
    if (diffCfg?.wind) {
      const cycle = this.time % 7.5;
      const prevWind = this.windDir;
      this.windDir = cycle >= 5.3 ? (Math.floor(this.time / 7.5) % 2 === 0 ? 1 : -1) : 0;
      if (this.windDir !== prevWind) this._syncHud();
    } else {
      this.windDir = 0;
    }
    const windAccel = this.windDir * 115;
    const substeps = 4;
    const sdt = dt / substeps;
    const mergesToSpawn = [];
    const bombsToTrigger = [];

    for (let s = 0; s < substeps; s++) {
      for (const o of this.items) {
        if (o.merged) continue;
        o.age += sdt;
        if (windAccel !== 0) o.vx += windAccel * sdt;
        o.vy += grav * sdt;
        o.x += o.vx * sdt;
        o.y += o.vy * sdt;
        // Realistic rolling angular rotation: dTheta = (vx / r) * dt + dt-normalized damping (60Hz/120Hz parity!)
        o.rot += (o.vx / Math.max(12, o.r)) * sdt;
        const dragStep = sdt * 240;
        o.vx *= Math.pow(0.996, dragStep);
        o.vy *= Math.pow(0.999, dragStep);

        // Resting sleep micro-damping so stacks feel plush & calm
        if (Math.abs(o.vx) < 6 && Math.abs(o.vy) < 8 && o.y + o.r >= floorY - 1.5) {
          o.vx *= Math.pow(0.85, dragStep);
          o.vy = 0;
        }

        // Squash-and-stretch spring
        const k = 180;
        const damp = 14;
        o.svx += ((1 - o.sx) * k - o.svx * damp) * sdt;
        o.svy += ((1 - o.sy) * k - o.svy * damp) * sdt;
        o.sx += o.svx * sdt;
        o.sy += o.svy * sdt;

        if (o.moodTimer > 0) {
          o.moodTimer -= sdt;
          if (o.moodTimer <= 0) o.mood = 'idle';
        }

        // Walls & Floor with resting bounce cutoff
        if (o.x - o.r < wallL) {
          o.x = wallL + o.r;
          o.vx = Math.abs(o.vx) < 24 ? 0 : Math.abs(o.vx) * bounce;
        }
        if (o.x + o.r > wallR) {
          o.x = wallR - o.r;
          o.vx = Math.abs(o.vx) < 24 ? 0 : -Math.abs(o.vx) * bounce;
        }
        if (o.y + o.r > floorY) {
          if (o.vy > 85) {
            o.sx = 1.16;
            o.sy = 0.85;
            o.mood = 'bump';
            o.moodTimer = 0.25;
            if (s === 0) this.sound.playBump(o.vy, (o.x / Math.max(1, this.w)) * 2 - 1);
          }
          o.y = floorY - o.r;
          // Resting bounce cutoff: eliminate micro-popcorn jitter!
          o.vy = Math.abs(o.vy) < 34 ? 0 : -Math.abs(o.vy) * bounce;
          o.vx *= 0.92;
          if (o.isBomb && o.age > 0.14) bombsToTrigger.push(o);
        }
      }

      // Pairwise real inverse-mass (m = r^2) collision + merge detection
      for (let i = 0; i < this.items.length; i++) {
        const a = this.items[i];
        if (a.merged) continue;
        for (let j = i + 1; j < this.items.length; j++) {
          const b = this.items[j];
          if (b.merged) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (dist < minD) {
            if (a.isBomb || b.isBomb) {
              if (a.isBomb) bombsToTrigger.push(a);
              if (b.isBomb) bombsToTrigger.push(b);
              continue;
            }
            if (a.tier === b.tier && a.tier < this.cfg.tiers.length - 1) {
              a.merged = true;
              b.merged = true;
              mergesToSpawn.push({
                x: (a.x + b.x) * 0.5,
                y: (a.y + b.y) * 0.5,
                tier: a.tier + 1,
                vx: (a.vx + b.vx) * 0.3,
                vy: Math.min(-42, (a.vy + b.vy) * 0.3),
              });
              continue;
            }

            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            const overlap = minD - dist;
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
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const effRest = Math.abs(vn) < 30 ? 0 : bounce;
              const jImp = (-(1 + effRest) * vn) / invSum;
              a.vx -= jImp * nx * invA;
              a.vy -= jImp * ny * invA;
              b.vx += jImp * nx * invB;
              b.vy += jImp * ny * invB;

              // Tangential friction so stacks settle cleanly
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              const jt = (-vt * 0.14) / invSum;
              a.vx -= jt * tx * invA;
              a.vy -= jt * ty * invA;
              b.vx += jt * tx * invB;
              b.vy += jt * ty * invB;

              if (vn < -95) {
                a.sx = 1.1; a.sy = 0.91;
                b.sx = 1.1; b.sy = 0.91;
                a.mood = 'bump'; a.moodTimer = 0.22;
                b.mood = 'bump'; b.moodTimer = 0.22;
                if (s === 0) this.sound.playBump(-vn, ((a.x + b.x) * 0.5 / Math.max(1, this.w)) * 2 - 1);
              }
            }
          }
        }
      }

      // Post-separation hard clamp so large items NEVER clip through walls/floor
      for (const o of this.items) {
        if (o.merged) continue;
        if (o.x - o.r < wallL) o.x = wallL + o.r;
        if (o.x + o.r > wallR) o.x = wallR - o.r;
        if (o.y + o.r > floorY) o.y = floorY - o.r;
      }
    }

    for (const bomb of bombsToTrigger) this._detonateBomb(bomb);

    // Process merges with Hit-Stop, Evolution Cut-In, Universal Fever, Trophies & Codex!
    if (mergesToSpawn.length > 0) {
      this.items = this.items.filter((o) => !o.merged);
      for (const m of mergesToSpawn) {
        const spec = this.cfg.tiers[m.tier];
        this.mergesCount += 1;
        this.chain = Math.min(10, this.chain + 1);
        this.maxChain = Math.max(this.maxChain, this.chain);
        this.chainTimer = 1.75;

        // Universal Chain Fever + Catnip Fever gauge
        const feverGain = mode.feverMode ? 18 + m.tier * 4 : 9 + m.tier * 2.5 + (this.chain >= 2 ? 14 : 0);
        if (this.feverTimer <= 0) {
          this.fever = Math.min(100, this.fever + feverGain);
          if (this.fever >= 100 || this.chain >= 3) {
            this.fever = 0;
            this.feverTimer = mode.feverMode ? 9.5 : 7.0;
            this.sound.playFever();
            this.onTrophyEvent?.('merge_fever');
            this.cutInBanner = {
              kicker: 'FEVER OVERDRIVE!',
              title: mode.feverMode ? '캣닢 피버 ×2.5 폭발!' : '체인 피버 ×2.0 발동!',
              color: '#fde047',
              life: 1.6,
              maxLife: 1.6,
            };
          }
        }

        // Speed mode rewards time bonuses on big merges!
        if (this.timeLeft !== null && m.tier >= 3) {
          this.timeLeft += m.tier >= 6 ? 2.5 : 1.0;
        }

        const chainMult = 1 + (this.chain - 1) * 0.45;
        const pts = Math.round(spec.pts * chainMult * this._getScoreMult());
        this.score += pts;

        const isNewRunBestTier = m.tier > this.maxTierReached;
        if (isNewRunBestTier) {
          this.maxTierReached = m.tier;
        }

        // Permanent 11-tier Species Codex Discovery (skin-aware so Cat/Fruit/Crystal all progress!)
        const effId = this._getEffectiveGameId();
        const disc = this.onSpeciesDiscovered?.(effId, m.tier, spec.name);
        if (disc && disc.isNew) {
          const bonus = Math.round(15 * this._getCoinMult());
          this.coinsEarnedRun += bonus;
          this.onCoinsEarned?.(bonus, `📖 새 도감 등록: ${spec.name}! (+${bonus} 코인)`);
        }

        // Hit-stop + Evolution Cut-In + Trophies!
        if (m.tier >= 10) {
          this.hitStop = 0.095;
          this.shake = 18;
          this.sound.playEvolutionFanfare(10);
          this.onTrophyEvent?.(effId === 'suika' ? 'suika_king' : 'neko_cosmic');
          this.onRelayTrigger?.(effId, `${spec.name} 완성!`);
          this.cutInBanner = {
            kicker: 'LEGENDARY EVOLUTION!',
            title: `👑 ${spec.name} 탄생!!`,
            color: '#fde047',
            life: 2.3,
            maxLife: 2.3,
          };
        } else if (isNewRunBestTier && m.tier >= 5) {
          this.hitStop = 0.05;
          this.sound.playEvolutionFanfare(m.tier);
          this.cutInBanner = {
            kicker: `TIER ${m.tier + 1} EVOLUTION`,
            title: `${this.cfg.tiers[m.tier - 1].name} → ${spec.name}!`,
            color: spec.hi,
            life: 1.35,
            maxLife: 1.35,
          };
        } else if (this.chain >= 2 || m.tier >= 6) {
          this.hitStop = 0.038;
        }

        if (m.tier === 5) this.onTrophyEvent?.(effId === 'suika' ? 'suika_apple' : 'neko_tabby');
        if (m.tier === 9) this.onTrophyEvent?.(effId === 'suika' ? 'suika_melon' : 'neko_lion');
        if (this.chain >= 4) this.onTrophyEvent?.('merge_chain4');
        if (m.tier >= 7) this.onRelayTrigger?.(effId, `${spec.name} 진화!`);

        // Route progress to active skin's gameId so Cat/Fruit/Crystal bounties are all completable!
        if (m.tier >= 4) {
          this.onProgress?.(effId, 'tier5', 1);
          const coinGain = Math.round((m.tier >= 8 ? 14 : m.tier >= 6 ? 7 : 3) * this._getCoinMult());
          this.coinsEarnedRun += coinGain;
          this.onCoinsEarned?.(coinGain, m.tier >= 7 ? `${spec.name} 완성! +${coinGain} 코인` : null);
        }

        this.items.push({
          x: Math.max(wallL + spec.r, Math.min(wallR - spec.r, m.x)),
          y: Math.min(floorY - spec.r, m.y),
          vx: m.vx,
          vy: m.vy,
          rot: 0,
          vrot: 0,
          r: spec.r,
          tier: m.tier,
          isBomb: false,
          age: 0.4,
          merged: false,
          sx: 1.34,
          sy: 0.72,
          svx: 0,
          svy: 0,
          mood: 'happy',
          moodTimer: 1.15,
          blinkPhase: Math.random() * 6,
        });

        const pan = (m.x / Math.max(1, this.w)) * 2 - 1;
        this.sound.playMergePop(m.tier, this.chain, pan);
        this.sound.updateAmbience?.({ combo: this.chain, feverTurns: this.feverTimer > 0 ? 2 : 0, isBoss: false });
        this._burst(m.x, m.y, spec.color, 16 + m.tier * 3);
        this.rings.push({ x: m.x, y: m.y, r: spec.r * 0.55, maxR: spec.r * 2.55, life: 0.42, maxLife: 0.42, color: spec.hi });
        this.shake = Math.max(this.shake, Math.min(13, 3 + m.tier * 1.1));
        this.popups.push({
          x: m.x,
          y: m.y - spec.r * 0.5,
          text: this.chain >= 2 ? `CHAIN x${this.chain}  +${pts}` : `${spec.name} +${pts}`,
          color: this.chain >= 2 ? '#fde047' : spec.hi,
          life: 1.15,
          maxLife: 1.15,
          big: this.chain >= 2 || m.tier >= 5,
        });
      }
      this._checkHighScore();
      this._syncHud();
    } else if (bombsToTrigger.length > 0) {
      this.items = this.items.filter((o) => !o.merged);
      this._syncHud();
    }

    // Overflow danger detection (track the highest offending orb for radial ring!)
    let offender = null;
    for (const o of this.items) {
      if (o.age > 1.25 && o.y - o.r < this.dangerY) {
        if (!offender || o.y - o.r < offender.y - offender.r) offender = o;
      }
    }
    this.dangerOffender = offender;

    const overflowLimit = this._getDifficultyPreset().suika?.overflowSec || 2.3;
    if (offender) {
      this.dangerTimer += dt;
      const pct = Math.min(1, this.dangerTimer / overflowLimit);
      this.sound.playDangerTick(pct);
      if (this.dangerTimer >= overflowLimit) {
        this._triggerGameOver('overflow');
      }
    } else {
      this.dangerTimer = Math.max(0, this.dangerTimer - dt * 2.2);
    }

    // Rescue drop exhaustion check (after dust settles)
    if (this.rescue && this.rescueDropsLeft === 0 && !this.rescueWon && this.dropCooldown <= 0) {
      const settled = this.items.every((o) => o.age > 1.0 && Math.hypot(o.vx, o.vy) < 28);
      if (settled) {
        this._triggerGameOver('rescue_end');
      }
    }

    // Particles, rings, popups
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const pop of this.popups) {
      pop.y -= 36 * dt;
      pop.life -= dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  _drawBombOrb(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    const pulse = 1 + Math.sin(this.time * 16) * 0.08;
    ctx.scale(pulse, pulse);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    g.addColorStop(0, '#5a6278');
    g.addColorStop(0.6, '#1f2433');
    g.addColorStop(1, '#0b0d14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff595e';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.4, -r * 1.4, r * 0.65, -r * 1.15);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(r * 0.65, -r * 1.15, 4.5 + Math.sin(this.time * 30) * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff595e';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOMB', 0, 1);
    ctx.restore();
  }

  _drawGlassPedestal(ctx, cx, cy, radius, label, tier, dimmed = false) {
    ctx.save();
    ctx.globalAlpha = dimmed ? 0.48 : 1;
    // Frosted glass circular pedestal
    const bg = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, radius);
    bg.addColorStop(0, 'rgba(255,255,255,0.14)');
    bg.addColorStop(1, 'rgba(8,11,20,0.68)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    if (tier !== null && tier !== undefined) {
      if (tier === -1) this._drawBombOrb(ctx, cx, cy - 2, 11);
      else this.cfg.drawItem(ctx, cx, cy - 2, Math.min(13, this.cfg.tiers[tier].r * 0.68), tier, { rot: 0, sx: 1, sy: 1, mood: 'idle', blink: false, mini: true });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EMPTY', cx, cy - 1);
    }

    // Label pill beneath
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + radius + 9);
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const mode = this.getActiveMode();
    const floorY = this.h - this.evoStripH - 12;
    const wallL = this.wallPad;
    const wallR = this.w - this.wallPad;
    const metrics = { w: this.w, h: this.h, wallL, wallR, dangerY: this.dangerY, floorY, evoStripH: this.evoStripH };

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // 1) Custom Illustrated Diorama Backdrop!
    if (this.cfg.drawBackdrop) {
      this.cfg.drawBackdrop(ctx, metrics, mode, this.time, this.feverTimer > 0);
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, this.h);
      bg.addColorStop(0, this.cfg.bgTop);
      bg.addColorStop(1, this.cfg.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    // 2) Living Caustic Vessel — largest fruits/cats cast colored light spill onto the glass walls!
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const o of this.items) {
      if (o.isBomb || o.tier < 4) continue;
      const col = this.cfg.tiers[o.tier].color;
      const distFloor = floorY - (o.y + o.r);
      if (distFloor < 34) {
        const g = ctx.createRadialGradient(o.x, floorY, 2, o.x, floorY, o.r * 1.7);
        g.addColorStop(0, `${col}40`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(wallL, floorY - o.r * 1.4, wallR - wallL, o.r * 1.45);
      }
      if (o.x - o.r - wallL < 24) {
        const g = ctx.createRadialGradient(wallL, o.y, 2, wallL, o.y, o.r * 1.6);
        g.addColorStop(0, `${col}35`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(wallL, o.y - o.r * 1.5, o.r * 1.6, o.r * 3);
      }
      if (wallR - (o.x + o.r) < 24) {
        const g = ctx.createRadialGradient(wallR, o.y, 2, wallR, o.y, o.r * 1.6);
        g.addColorStop(0, `${col}35`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(wallR - o.r * 1.6, o.y - o.r * 1.5, o.r * 1.6, o.r * 3);
      }
    }
    ctx.restore();

    // 3) Danger line (animated dashed laser)
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -this.time * 18;
    ctx.strokeStyle = this.dangerTimer > 0
      ? `rgba(255, 72, 108, ${0.55 + Math.sin(this.time * 18) * 0.4})`
      : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = this.dangerTimer > 0 ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(wallL + 3, this.dangerY);
    ctx.lineTo(wallR - 3, this.dangerY);
    ctx.stroke();
    ctx.restore();

    // 4) Frosted Glass HOLD (top-left) & NEXT (top-right) Pedestals
    this._drawGlassPedestal(ctx, 36, 30, 21, 'HOLD [C]', this.holdTier, this.holdUsedThisDrop);
    this._drawGlassPedestal(ctx, this.w - 36, 30, 21, 'NEXT', this.nextTier, false);

    // 5) Raycast Landing Guide + Instant Merge-Target Halo + Aiming Orb
    let mergeTargetOrb = null;
    if (this.status === 'playing' && this.dropCooldown <= 0) {
      const r = this._getCurrentRadius(this.currentTier);
      let landY = floorY - r;
      let hitOrb = null;
      for (const o of this.items) {
        const dx = Math.abs(o.x - this.aimX);
        const sumR = r + o.r;
        if (dx < sumR) {
          const hitY = o.y - Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
          if (hitY < landY && hitY > 44) {
            landY = hitY;
            hitOrb = o;
          }
        }
      }
      const isDirectMerge =
        Boolean(hitOrb && !hitOrb.isBomb && this.currentTier >= 0 && hitOrb.tier === this.currentTier);
      if (isDirectMerge) mergeTargetOrb = hitOrb;

      ctx.save();
      ctx.strokeStyle = isDirectMerge
        ? 'rgba(253, 224, 71, 0.78)'
        : this.feverTimer > 0
        ? 'rgba(253,224,71,0.42)'
        : 'rgba(255,255,255,0.28)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = isDirectMerge ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(this.aimX, 46);
      ctx.lineTo(this.aimX, landY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = isDirectMerge
        ? 'rgba(253, 224, 71, 0.85)'
        : this.feverTimer > 0
        ? 'rgba(253,224,71,0.45)'
        : 'rgba(255,255,255,0.24)';
      ctx.lineWidth = isDirectMerge ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(this.aimX, landY, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const dropBounce = this.holdAnim > 0 ? 1 + this.holdAnim * 0.16 : 1;
      if (this.currentTier === -1) {
        this._drawBombOrb(ctx, this.aimX, 42, r);
      } else {
        this.cfg.drawItem(ctx, this.aimX, 42, r, this.currentTier, {
          rot: 0, sx: dropBounce, sy: dropBounce, mood: isDirectMerge ? 'happy' : 'idle', blink: false, mini: false,
        });
      }
    }

    // 6) Floor Contact Shadows for tactile weight
    for (const o of this.items) {
      const gap = floorY - (o.y + o.r);
      if (gap < 28) {
        const alpha = Math.max(0, 0.36 * (1 - gap / 28));
        ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(o.x, floorY - 1, o.r * 0.78, Math.max(2.5, o.r * 0.14), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7) Render All Physics Items (+ Pulsing Merge-Target Golden Halo!)
    for (const o of this.items) {
      if (o.isBomb) {
        this._drawBombOrb(ctx, o.x, o.y, o.r);
      } else {
        const blink = Math.sin(this.time * 1.8 + o.blinkPhase) > 0.965;
        this.cfg.drawItem(ctx, o.x, o.y, o.r, o.tier, {
          rot: o.rot,
          sx: o.sx,
          sy: o.sy,
          mood: o === mergeTargetOrb ? 'happy' : o.mood,
          blink,
          mini: false,
        });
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
    }

    // 8) Foreground Glass Reflections & Crate Rim
    if (this.cfg.drawForeground) {
      this.cfg.drawForeground(ctx, metrics, mode, this.time, this.feverTimer > 0);
    }

    // 9) Radial Countdown Ring on the offending overflowing orb + Red Vignette!
    if (this.dangerTimer > 0 && this.dangerOffender) {
      const overflowLimit = this._getDifficultyPreset().suika?.overflowSec || 2.3;
      const pct = Math.min(1, this.dangerTimer / overflowLimit);
      const o = this.dangerOffender;

      // Subtle red edge vignette
      const vig = ctx.createRadialGradient(this.w / 2, this.h / 2, this.w * 0.28, this.w / 2, this.h / 2, this.w * 0.78);
      vig.addColorStop(0, 'rgba(255,40,70,0)');
      vig.addColorStop(1, `rgba(255,40,70,${0.12 + pct * 0.34})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.w, this.h);

      // Pulsing radial countdown ring directly around the offending orb!
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r + 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ff3b6b';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r + 7, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.max(0.1, overflowLimit - this.dangerTimer).toFixed(1)}s`, o.x, o.y - o.r - 12);
      ctx.restore();
    }

    // 10) Shockwave Rings & Particles
    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      const rad = r.r + (r.maxR - r.r) * t;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3.2 * (1 - t) + 0.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.spark ? '#ffffff' : p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11) Floating Callouts
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      const alpha = Math.min(1, pop.life / pop.maxLife * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pop.big ? '900 16px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 12) Non-Blocking Evolution Cut-In Ribbon
    if (this.cutInBanner) {
      const b = this.cutInBanner;
      const prog = 1 - b.life / b.maxLife;
      const alpha = prog < 0.14 ? prog / 0.14 : prog > 0.82 ? (1 - prog) / 0.18 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const bw = Math.min(this.w - 40, 260);
      const bx = (this.w - bw) / 2;
      const by = this.dangerY + 14;
      ctx.fillStyle = 'rgba(9, 13, 24, 0.86)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 46, 12);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.font = '800 9.5px system-ui, sans-serif';
      ctx.fillText(b.kicker, this.w / 2, by + 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 14.5px system-ui, sans-serif';
      ctx.fillText(b.title, this.w / 2, by + 35);
      ctx.restore();
    }

    // 13) Recessed Bottom 11-Tier Evolution Capsule Rail
    const stripY = this.h - this.evoStripH / 2 - 4;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.roundRect(wallL, this.h - this.evoStripH - 5, wallR - wallL, this.evoStripH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const step = (wallR - wallL - 22) / (this.cfg.tiers.length - 1);
    for (let i = 0; i < this.cfg.tiers.length; i++) {
      const sx = wallL + 11 + i * step;
      const unlocked = i <= this.maxTierReached;
      const isPeak = i === this.maxTierReached;
      if (i < this.cfg.tiers.length - 1) {
        ctx.fillStyle = unlocked ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.1)';
        ctx.font = '700 8px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('›', sx + step * 0.5, stripY + 3);
      }
      if (isPeak) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, stripY, 10.5 + Math.sin(this.time * 6) * 1.1, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = unlocked ? 1 : 0.24;
      this.cfg.drawItem(ctx, sx, stripY, 8.8, i, { rot: 0, sx: 1, sy: 1, mood: 'idle', blink: false, mini: true });
      ctx.restore();
    }

    // Interactive Evolution Tier Tooltip (when tapping bottom evolution strip)
    if (this.evoTooltip) {
      const tip = this.evoTooltip;
      ctx.save();
      ctx.globalAlpha = Math.min(1, tip.life * 2);
      ctx.font = '800 10.5px system-ui, sans-serif';
      const tw = Math.min(this.w - 28, ctx.measureText(tip.text).width + 20);
      const tx = Math.max(wallL + tw / 2, Math.min(wallR - tw / 2, tip.x));
      const ty = this.h - this.evoStripH - 34;
      ctx.fillStyle = 'rgba(9, 13, 24, 0.92)';
      ctx.beginPath();
      ctx.roundRect(tx - tw / 2, ty, tw, 24, 8);
      ctx.fill();
      ctx.strokeStyle = tip.color || '#fde047';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tip.text, tx, ty + 12);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }
}
