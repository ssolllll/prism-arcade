/**
 * GAME #5 (AAA v5.0): PRISM FORGE — Optical Idle Mini-RPG & Crystal Tycoon
 * - 2-layer parallax dungeon pillars + glowing runes + rising ember sparks
 * - 4 distinct animated Hero Classes (Lancer, Prism Mage, Railgunner, Aegis)
 * - Boss Hex Shield Phase (shatters in 24 crystal shards + 1.5s Stun at 1.5x dmg!)
 * - 5F Elite Boss with 25s Enrage Timer & Treasure Relic Chest drops (vertical golden beam!)
 * - 3 Active RPG Ultimate Skills (Orbital Beam / Hyper Haste / Golden Nova)
 * - Cached upgrade DOM (zero swallowed clicks) + Offline Earnings + Prestige + Coin Cashout
 */

import { exportArcadePosterDataUrl } from '../meta/shareCard.js';
import { getDifficultyPreset } from '../engine/difficulty.js';

const FORGE_SAVE_KEY = 'prism_forge_idle_v1';

const BOSS_NAMES = [
  'OBSIDIAN SENTINEL',
  'FROST ARCHON',
  'SOLAR GOLEM',
  'VOID MONOLITH',
  'PRISM LEVIATHAN',
];

const HERO_CLASSES = [
  { name: 'LANCER',     color: '#56e8ff' },
  { name: 'PRISM MAGE', color: '#a77dff' },
  { name: 'RAILGUNNER', color: '#ff48b0' },
  { name: 'AEGIS',      color: '#f5b818' },
];

function createDefaultForgeState() {
  return {
    stage: 1,
    shards: 0,
    prestigeCount: 0,
    cashouts: 0,
    upgrades: { squad: 1, tap: 1, speed: 1, greed: 1 },
    lastSavedAt: Date.now(),
  };
}

export class PrismForgeGame {
  constructor({ sound, onCoinsEarned, onHighScore, onProgress, onRelayTrigger, getGlobalBonus, getDifficulty, onDifficultyClear, onShowToast }) {
    this.sound = sound;
    this.onCoinsEarned = onCoinsEarned;
    this.onHighScore = onHighScore;
    this.onProgress = onProgress;
    this.onRelayTrigger = onRelayTrigger;
    this.getGlobalBonus = getGlobalBonus || (() => ({ scoreMult: 1, coinMult: 1 }));
    this.getDifficulty = getDifficulty || (() => 'standard');
    this.onDifficultyClear = onDifficultyClear;
    this.onShowToast = onShowToast;

    this.difficultyId = this.getDifficulty();
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.dpr = 1;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.time = 0;

    this.state = this._loadState();
    this.offlineEarned = this._applyOfflineProgress();
    this._spawnBoss();

    // 3 Active RPG Ultimate Skills
    this.skills = {
      orbital: { cd: 0, maxCd: 18 },
      haste:   { cd: 0, maxCd: 24, active: 0 },
      nova:    { cd: 0, maxCd: 32, active: 0 },
    };

    this.attackTimer = 0;
    this.heroAnim = [0, 0, 0, 0];
    this.beams = [];
    this.popups = [];
    this.particles = [];
    this.rings = [];
    this.chest = null;
    this.embers = Array.from({ length: 18 }, () => ({
      x: Math.random() * 400,
      y: Math.random() * 240,
      vy: 14 + Math.random() * 22,
      s: 1.5 + Math.random() * 2,
    }));
    this.bossHitFlash = 0;
    this.shake = 0;
    this.saveCooldown = 3;
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(FORGE_SAVE_KEY);
      if (!raw) return createDefaultForgeState();
      const p = JSON.parse(raw);
      const def = createDefaultForgeState();
      return { ...def, ...p, upgrades: { ...def.upgrades, ...(p.upgrades || {}) } };
    } catch {
      return createDefaultForgeState();
    }
  }

  _saveState() {
    this.state.lastSavedAt = Date.now();
    try {
      localStorage.setItem(FORGE_SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore
    }
  }

  getPrestigeMult() {
    return Math.pow(1.6, this.state.prestigeCount || 0);
  }

  getSquadDps() {
    const rate = 1 + (this.state.upgrades.speed - 1) * 0.22;
    const hasteMult = this.skills?.haste?.active > 0 ? 3.0 : 1;
    return Math.round(
      this.state.upgrades.squad * 12 * rate * this.getPrestigeMult() * hasteMult * this.getGlobalBonus().scoreMult
    );
  }

  getTapDmg() {
    return Math.round((16 + this.state.upgrades.tap * 19) * this.getPrestigeMult() * this.getGlobalBonus().scoreMult);
  }

  setDifficulty(diffId) {
    this.difficultyId = diffId || 'standard';
    this._spawnBoss();
    this._renderUi();
  }

  _getPreset() {
    return getDifficultyPreset(this.difficultyId);
  }

  getShardMult() {
    const novaMult = this.skills?.nova?.active > 0 ? 2.5 : 1;
    const lootMult = this._getPreset().forge.lootMult || 1;
    return (1 + (this.state.upgrades.greed - 1) * 0.35) * this.getPrestigeMult() * novaMult * lootMult;
  }

  _applyOfflineProgress() {
    const now = Date.now();
    const elapsedSec = Math.min(3600 * 6, Math.max(0, Math.floor((now - (this.state.lastSavedAt || now)) / 1000)));
    if (elapsedSec < 25) return 0;
    const earned = Math.round(elapsedSec * (2 + this.state.stage * 1.4) * this.getShardMult() * 0.5);
    this.state.shards += earned;
    this._saveState();
    return earned;
  }

  _spawnBoss() {
    const cfg = this._getPreset().forge;
    const s = this.state.stage;
    const isElite = s % 5 === 0;
    const baseHp = Math.round(92 * Math.pow(1.36, s - 1) * cfg.hpMult);
    const maxHp = isElite ? Math.round(baseHp * 2.0) : baseHp;
    const hasShield = s % cfg.shieldEvery === 0 || isElite;
    const shieldMax = hasShield ? Math.round(maxHp * 0.32) : 0;

    this.boss = {
      name: isElite ? `ELITE ${BOSS_NAMES[(s - 1) % BOSS_NAMES.length]}` : BOSS_NAMES[(s - 1) % BOSS_NAMES.length],
      isElite,
      hp: maxHp,
      maxHp,
      shield: shieldMax,
      maxShield: shieldMax,
      stunTimer: 0,
      vulnTimer: 0,
      enrageTimer: isElite ? cfg.enrageSec : null,
      color: ['#56e8ff', '#ff48b0', '#f5b818', '#a77dff', '#34d399'][(s - 1) % 5],
    };
  }

  _getUpgradeCost(key) {
    const lvl = this.state.upgrades[key];
    const base = { squad: 20, tap: 18, speed: 35, greed: 40 }[key];
    return Math.round(base * Math.pow(1.52, lvl - 1));
  }

  _getCashoutCost() {
    return Math.round(150 * Math.pow(1.4, this.state.cashouts || 0));
  }

  mount(container) {
    this.root = container;
    this.root.innerHTML = `
      <div class="mini-game-shell">
        <div class="mg-hud">
          <div class="mg-stat"><span>FLOOR</span><strong class="num" id="pfStage">1F</strong></div>
          <div class="mg-stat center"><span>SHARDS</span><strong class="num" id="pfShards">0</strong></div>
          <div class="mg-stat right"><span>DPS</span><strong class="num" id="pfDps">12</strong></div>
        </div>
        <div class="mg-canvas-wrap" style="flex: 0.62;">
          <canvas id="pfCanvas" class="mg-canvas"></canvas>
        </div>
        <div class="pf-hero-strip" id="pfHeroStrip"></div>
        <div class="mg-telemetry-strip pf-weakpoint-strip" id="pfWeakpointStrip"></div>
        <div class="pf-skills-bar">
          <button class="pf-skill-btn" id="pfSkOrbital"><span>궤도 폭격</span><em class="num" id="pfCdOrbital">READY</em></button>
          <button class="pf-skill-btn" id="pfSkHaste"><span>하이퍼 가속</span><em class="num" id="pfCdHaste">READY</em></button>
          <button class="pf-skill-btn" id="pfSkNova"><span>골든 노바</span><em class="num" id="pfCdNova">READY</em></button>
        </div>
        <div class="pf-panel">
          <div class="pf-upgrades" id="pfUpgrades"></div>
          <div class="pf-footer">
            <button class="mg-action-btn accent" id="pfPrestigeBtn">환생 (10F 해금)</button>
            <button class="mg-action-btn" id="pfCashoutBtn">코인 교환</button>
            <button class="mg-action-btn" id="pfPosterBtn" title="9:16 던전 기록 포스터 저장">포스터</button>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('#pfCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.elStage = this.root.querySelector('#pfStage');
    this.elShards = this.root.querySelector('#pfShards');
    this.elDps = this.root.querySelector('#pfDps');
    this.elUpgrades = this.root.querySelector('#pfUpgrades');
    this.elHeroStrip = this.root.querySelector('#pfHeroStrip');
    this.elWeakpointStrip = this.root.querySelector('#pfWeakpointStrip');
    this.elPrestigeBtn = this.root.querySelector('#pfPrestigeBtn');
    this.elCashoutBtn = this.root.querySelector('#pfCashoutBtn');

    this.elSkOrbital = this.root.querySelector('#pfSkOrbital');
    this.elSkHaste = this.root.querySelector('#pfSkHaste');
    this.elSkNova = this.root.querySelector('#pfSkNova');
    this.elCdOrbital = this.root.querySelector('#pfCdOrbital');
    this.elCdHaste = this.root.querySelector('#pfCdHaste');
    this.elCdNova = this.root.querySelector('#pfCdNova');

    this.elSkOrbital.addEventListener('click', () => this._castUltimate('orbital'));
    this.elSkHaste.addEventListener('click', () => this._castUltimate('haste'));
    this.elSkNova.addEventListener('click', () => this._castUltimate('nova'));

    // Cache 4 upgrade buttons once
    const defs = [
      { key: 'squad', name: '자동 화력' },
      { key: 'tap',   name: '탭 크리티컬' },
      { key: 'speed', name: '공격 속도' },
      { key: 'greed', name: '샤드 채굴' },
    ];
    this.upgradeButtons = {};
    for (const d of defs) {
      const btn = document.createElement('button');
      btn.className = 'pf-up-btn';
      const strongEl = document.createElement('strong');
      strongEl.textContent = d.name;
      const subEl = document.createElement('span');
      subEl.className = 'pf-sub';
      const costEl = document.createElement('em');
      costEl.className = 'num pf-cost';
      btn.append(strongEl, subEl, costEl);
      btn.addEventListener('click', () => {
        const cost = this._getUpgradeCost(d.key);
        if (this.state.shards < cost) return;
        this.state.shards -= cost;
        this.state.upgrades[d.key] += 1;
        this.sound.playCoin();
        this._saveState();
        this._renderUi();
      });
      this.elUpgrades.appendChild(btn);
      this.upgradeButtons[d.key] = {
        btn,
        sub: btn.querySelector('.pf-sub'),
        cost: btn.querySelector('.pf-cost'),
      };
    }

    this._onTapArena = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Check if tapping a dropped Treasure Chest first!
      if (this.chest && Math.hypot(x - this.chest.x, y - this.chest.y) < 38) {
        this._openTreasureChest();
        return;
      }
      this._dealDamage(this.getTapDmg(), true, x, y);
    };
    this.canvas.addEventListener('pointerdown', this._onTapArena);

    this.elPrestigeBtn.addEventListener('click', () => {
      if (this.state.stage < 10) return;
      const coinBonus = Math.round((30 + this.state.stage * 3) * this.getGlobalBonus().coinMult);
      this.state.prestigeCount += 1;
      this.state.stage = 1;
      this.state.shards = 0;
      this.state.upgrades = { squad: 1, tap: 1, speed: 1, greed: 1 };
      this._spawnBoss();
      this._saveState();
      this.sound.playStageClear();
      this.onCoinsEarned?.(coinBonus, `프리즘 환생 완료 (×${this.getPrestigeMult().toFixed(1)})! +${coinBonus} 코인`);
      this.onProgress?.('forge', 'prestige', 1);
      this.onRelayTrigger?.('forge', `PRISM FORGE 환생 ${this.state.prestigeCount}회 달성!`);
      this._renderUi();
    });

    this.root.querySelector('#pfPosterBtn')?.addEventListener('click', () => {
      this.sound.playCoin();
      this.render();
      const dataUrl = exportArcadePosterDataUrl({
        title: 'PRISM FORGE',
        modeLabel: `${this._getPreset().forge.label} · FLOOR ${this.state.stage} · 환생 ${this.state.prestigeCount}회`,
        score: Math.round(this.getSquadDps()),
        bestScore: this.state.stage,
        maxTierName: `${this.state.stage}F · ${this.boss?.name || 'BOSS'}`,
        chain: Math.max(1, this.state.prestigeCount + 1),
        accentColor: '#34d399',
        bgTop: '#0f241f',
        bgBottom: '#08100f',
        rankGrade: this.state.stage >= 20 ? 'MYTHIC' : this.state.stage >= 10 ? 'SS' : 'S',
        isNewBest: this.state.prestigeCount > 0,
        snapshotCanvas: this.canvas,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `prism-forge-${this.state.stage}F.png`;
      a.click();
      this.onShowToast?.('9:16 던전 기록 포스터 저장 완료!', 2300);
    });

    this.elCashoutBtn.addEventListener('click', () => {
      const cost = this._getCashoutCost();
      if (this.state.shards < cost) {
        this.sound.playInvalid();
        return;
      }
      this.state.shards -= cost;
      this.state.cashouts = (this.state.cashouts || 0) + 1;
      this._saveState();
      this.sound.playCoin();
      const cAmt = Math.round(15 * this.getGlobalBonus().coinMult);
      this.onCoinsEarned?.(cAmt, `포지 샤드 환전! +${cAmt} 아케이드 코인`);
      this._renderUi();
    });

    this._onResize = () => this.resize();
    this._onKeyDown = (e) => {
      if (!this.root || document.querySelector('.modal-backdrop:not(.hidden)')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.chest) this._openTreasureChest();
        else this._dealDamage(this.getTapDmg(), true, this.w * 0.72, this.h * 0.52);
      } else if (e.code === 'Digit1') {
        this._castUltimate('orbital');
      } else if (e.code === 'Digit2') {
        this._castUltimate('haste');
      } else if (e.code === 'Digit3') {
        this._castUltimate('nova');
      }
    };
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);

    this.offlineEarned += this._applyOfflineProgress();
    this.resize();
    this._renderUi();

    if (this.offlineEarned > 0) {
      const amt = this.offlineEarned;
      this.offlineEarned = 0;
      this.popups.push({ x: this.w / 2, y: 40, text: `OFFLINE +${amt.toLocaleString()} SHARDS`, color: '#fde68a', life: 0, maxLife: 2.0 });
    }

    this.start();
  }

  unmount() {
    this._saveState();
    this.stop();
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onTapArena);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(280, Math.floor(rect.width));
    this.h = Math.max(165, Math.floor(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  _castUltimate(id) {
    const sk = this.skills[id];
    if (!sk || sk.cd > 0) return;
    sk.cd = Math.round(sk.maxCd * (this._getPreset().forge.cdMult || 1));
    const bx = this.w * 0.72;
    const by = this.h * 0.52;

    if (id === 'orbital') {
      const dmg = Math.round(this.getSquadDps() * 12);
      this.boss.vulnTimer = 3.5;
      this.beams.push({ x1: bx, y1: 0, x2: bx, y2: by, color: '#56e8ff', thick: 16, life: 0, maxLife: 0.38 });
      this.rings.push({ x: bx, y: by, r: 10, maxR: 72, color: '#56e8ff', life: 0, maxLife: 0.4 });
      this.shake = 10;
      this.sound.playBomb();
      this._dealDamage(dmg, true, bx, 0, true);
    } else if (id === 'haste') {
      sk.active = 7.0;
      this.sound.playFever();
      this.popups.push({ x: this.w * 0.25, y: this.h * 0.3, text: 'HYPER HASTE ×3!', color: '#fde047', life: 0, maxLife: 1.2 });
    } else if (id === 'nova') {
      sk.active = 8.0;
      const dmg = Math.round(this.getTapDmg() * 15 + this.boss.maxHp * 0.12);
      this.rings.push({ x: bx, y: by, r: 12, maxR: 92, color: '#fde047', life: 0, maxLife: 0.45 });
      this.shake = 12;
      this.sound.playStageClear();
      this._dealDamage(dmg, true, this.w * 0.2, this.h * 0.5, true);
    }
    this._renderUi();
  }

  _openTreasureChest() {
    if (!this.chest) return;
    const cx = this.chest.x;
    const cy = this.chest.y;
    const isElite = this.chest.isElite;
    this.chest = null;

    const shardBonus = Math.round((28 + this.state.stage * 18) * this.getShardMult() * (isElite ? 2.5 : 1.5));
    const coinBonus = Math.round((isElite ? 14 : 6) * this.getGlobalBonus().coinMult);
    this.state.shards += shardBonus;

    let cdResetMsg = '';
    if (isElite && Math.random() < 0.45) {
      this.skills.orbital.cd = 0;
      this.skills.haste.cd = 0;
      this.skills.nova.cd = 0;
      cdResetMsg = ' + 스킬 쿨 초기화!';
    }

    this.rings.push({ x: cx, y: cy, r: 8, maxR: 60, color: '#fde047', life: 0, maxLife: 0.35 });
    this.popups.push({ x: cx, y: cy - 16, text: `+${shardBonus.toLocaleString()} SHARDS`, color: '#fde047', life: 0, maxLife: 1.1 });
    this.sound.playStageClear();
    this.onCoinsEarned?.(coinBonus, `보물 상자 개봉! +${coinBonus} 코인${cdResetMsg}`);
    this._saveState();
    this._renderUi();
  }

  _dealDamage(dmg, isTap = false, fxX = null, fxY = null, forceCrit = false) {
    const critChance = this.skills.haste.active > 0 ? 0.85 : 0.28;
    const isCrit = forceCrit || (isTap && Math.random() < critChance);
    const mult = (isCrit ? 2.2 : 1) * (this.boss.stunTimer > 0 ? 1.5 : 1) * (this.boss.vulnTimer > 0 ? 1.35 : 1);
    const finalDmg = Math.round(dmg * mult);

    const bx = this.w * 0.72;
    const by = this.h * 0.52;
    this.bossHitFlash = 0.08;
    if (isTap) this.shake = Math.min(6, this.shake + 2.2);

    // Shield phase absorbs damage first (Tap hits deal 2x shield break!)
    if (this.boss.shield > 0) {
      const shieldDmg = isTap ? finalDmg * 2 : finalDmg;
      this.boss.shield -= shieldDmg;
      if (this.boss.shield <= 0) {
        this.boss.shield = 0;
        this.boss.stunTimer = 1.6;
        this.shake = 9;
        this.sound.playBomb();
        this.rings.push({ x: bx, y: by, r: 16, maxR: 72, color: '#56e8ff', life: 0, maxLife: 0.36 });
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 80 + Math.random() * 160;
          this.particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 4.5, color: '#a8fbff', life: 0, maxLife: 0.45 });
        }
        this.popups.push({ x: bx, y: by - 40, text: 'SHIELD BREAK! STUN!', color: '#56e8ff', life: 0, maxLife: 1.0 });
      }
    } else {
      this.boss.hp -= finalDmg;
    }

    if (!forceCrit) {
      const heroIdx = Math.floor(Math.random() * Math.min(4, 1 + Math.floor(this.state.upgrades.squad / 2)));
      this.heroAnim[heroIdx] = 1;
      this.beams.push({
        x1: isTap ? (fxX ?? this.w * 0.22) : this.w * 0.22,
        y1: isTap ? (fxY ?? this.h * 0.5) : this.h * (0.3 + Math.random() * 0.4),
        x2: bx, y2: by,
        color: isCrit ? '#fde047' : isTap ? '#ff48b0' : HERO_CLASSES[heroIdx].color,
        thick: isCrit ? 4.5 : 2.6,
        life: 0,
        maxLife: 0.14,
      });
    }

    this.popups.push({
      x: bx + (Math.random() - 0.5) * 38,
      y: by - 26,
      text: isCrit ? `CRIT ${finalDmg.toLocaleString()}!` : `${finalDmg.toLocaleString()}`,
      color: isCrit ? '#fde047' : '#ffffff',
      life: 0,
      maxLife: 0.65,
    });

    if (isTap && !forceCrit) this.sound.playClick();

    if (this.boss.hp <= 0) {
      const preset = this._getPreset();
      const wasElite = this.boss.isElite;
      const clearedStage = this.state.stage;
      const reward = Math.round((18 + this.state.stage * 12) * this.getShardMult());
      this.state.shards += reward;
      this.state.stage += 1;
      this.onHighScore?.('forge', this.state.stage);
      this.onProgress?.('forge', 'boss', 1);
      if (clearedStage >= 15) this.onDifficultyClear?.('forge', this.difficultyId);

      if (wasElite || Math.random() < 0.3) {
        this.chest = { x: this.w * 0.48, y: this.h * 0.64, isElite: wasElite, pulse: 0 };
      }

      if (wasElite) {
        const c = Math.round(16 * this.getGlobalBonus().coinMult * preset.coinMult);
        this.onCoinsEarned?.(c, `ELITE BOSS 격파! ${this.state.stage}층 진입 (+${c} 코인)`);
      }
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 145;
        this.particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 4, color: this.boss.color, life: 0, maxLife: 0.42 });
      }
      this.sound.playClear(2, 4);
      this._spawnBoss();
      this._saveState();
      this._renderUi();
    }
  }

  _renderUi() {
    if (!this.elStage || !this.upgradeButtons) return;
    this.elStage.textContent = `${this.state.stage}F`;
    this.elShards.textContent = Math.floor(this.state.shards).toLocaleString();
    this.elDps.textContent = this.getSquadDps().toLocaleString();

    for (const key of ['squad', 'tap', 'speed', 'greed']) {
      const cost = this._getUpgradeCost(key);
      const ref = this.upgradeButtons[key];
      ref.btn.disabled = this.state.shards < cost;
      ref.sub.textContent = `Lv.${this.state.upgrades[key]}`;
      ref.cost.textContent = `${cost.toLocaleString()} S`;
    }

    const syncSkill = (btn, cdEl, sk) => {
      btn.disabled = sk.cd > 0;
      btn.classList.toggle('active-buff', (sk.active || 0) > 0);
      cdEl.textContent = sk.active > 0 ? `${sk.active.toFixed(1)}s` : sk.cd > 0 ? `${Math.ceil(sk.cd)}s` : 'READY';
    };
    syncSkill(this.elSkOrbital, this.elCdOrbital, this.skills.orbital);
    syncSkill(this.elSkHaste, this.elCdHaste, this.skills.haste);
    syncSkill(this.elSkNova, this.elCdNova, this.skills.nova);

    this.elPrestigeBtn.disabled = this.state.stage < 10;
    this.elPrestigeBtn.textContent =
      this.state.stage >= 10
        ? `환생 (×${(this.getPrestigeMult() * 1.6).toFixed(1)})`
        : `환생 (10F 해금)`;

    const cashCost = this._getCashoutCost();
    this.elCashoutBtn.disabled = this.state.shards < cashCost;
    this.elCashoutBtn.textContent = `코인 교환 (${cashCost.toLocaleString()}S→+15)`;

    if (this.elHeroStrip) {
      const squadCount = Math.min(4, 1 + Math.floor(this.state.upgrades.squad / 2));
      const reqs = [1, 2, 4, 6];
      this.elHeroStrip.innerHTML = HERO_CLASSES.map((h, i) => {
        const unlocked = i < squadCount;
        const firing = unlocked && this.heroAnim[i] > 0.25;
        return `<div class="pf-hero-card${unlocked ? ' active' : ' locked'}${firing ? ' firing' : ''}" style="--hc:${h.color}">
          <strong>${h.name}</strong>
          <span>${unlocked ? `ACTIVE` : `화력 Lv.${reqs[i]}`}</span>
        </div>`;
      }).join('');
    }
    if (this.elWeakpointStrip) {
      const preset = this._getPreset();
      const shieldTag = this.boss.shield > 0 ? '<span class="tel-pill accent">SHIELD · TAP ×2</span>' : '<span class="tel-pill">HP 노출</span>';
      const stunTag = this.boss.stunTimer > 0 ? `<span class="tel-pill warn">STUN ×1.5 (${this.boss.stunTimer.toFixed(1)}s)</span>` : '';
      const vulnTag = this.boss.vulnTimer > 0 ? `<span class="tel-pill accent">VULN ×1.35 (${this.boss.vulnTimer.toFixed(1)}s)</span>` : '';
      this.elWeakpointStrip.innerHTML =
        `<span class="tel-pill" style="color:${preset.color}">${preset.forge.label}</span>` +
        `${shieldTag}${stunTag}${vulnTag}` +
        `<span class="tel-pill">LOOT <b class="num">×${preset.forge.lootMult.toFixed(2)}</b></span>`;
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
    if (this.bossHitFlash > 0) this.bossHitFlash -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.boss.stunTimer > 0) this.boss.stunTimer = Math.max(0, this.boss.stunTimer - dt);
    if (this.boss.vulnTimer > 0) this.boss.vulnTimer = Math.max(0, this.boss.vulnTimer - dt);
    if (this.chest) this.chest.pulse += dt * 5;

    for (let i = 0; i < 4; i++) {
      if (this.heroAnim[i] > 0) this.heroAnim[i] = Math.max(0, this.heroAnim[i] - dt * 5);
    }

    // Skill cooldowns & active buff timers
    let skillTickChanged = false;
    for (const sk of Object.values(this.skills)) {
      if (sk.cd > 0) { sk.cd = Math.max(0, sk.cd - dt); skillTickChanged = true; }
      if (sk.active > 0) { sk.active = Math.max(0, sk.active - dt); skillTickChanged = true; }
    }

    // Elite Boss Enrage countdown
    if (this.boss.enrageTimer !== null) {
      this.boss.enrageTimer -= dt;
      if (this.boss.enrageTimer <= 0) {
        this.state.stage = Math.max(1, this.state.stage - 1);
        this.sound.playInvalid();
        this._spawnBoss();
        this.popups.push({ x: this.w / 2, y: 40, text: 'ELITE ENRAGED! -1F 후퇴', color: '#ff5c66', life: 0, maxLife: 1.4 });
        this._renderUi();
      }
    }

    const hasteRate = this.skills.haste.active > 0 ? 3.0 : 1;
    const interval = Math.max(0.14, 0.82 / ((1 + (this.state.upgrades.speed - 1) * 0.22) * hasteRate));
    this.attackTimer += dt;
    if (this.attackTimer >= interval) {
      this.attackTimer -= interval;
      const hitDmg = Math.max(4, Math.round(this.getSquadDps() * interval));
      this._dealDamage(hitDmg, false);
    }

    this.saveCooldown -= dt;
    if (this.saveCooldown <= 0 || skillTickChanged) {
      if (this.saveCooldown <= 0) {
        this.saveCooldown = 4;
        this._saveState();
      }
      this._renderUi();
    }

    for (const em of this.embers) {
      em.y -= em.vy * dt;
      if (em.y < -6) { em.y = this.h + 6; em.x = Math.random() * this.w; }
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life += dt;
      if (this.beams[i].life >= this.beams[i].maxLife) this.beams.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life += dt;
      if (this.rings[i].life >= this.rings[i].maxLife) this.rings.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].life += dt; this.popups[i].y -= 28 * dt;
      if (this.popups[i].life >= this.popups[i].maxLife) this.popups.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const bg = ctx.createLinearGradient(0, 0, 0, this.h);
    bg.addColorStop(0, '#0a0f1e');
    bg.addColorStop(1, '#12182b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // 2-Layer Parallax Dungeon Pillars with glowing cyan rune lines
    for (let layer = 0; layer < 2; layer++) {
      const speed = layer === 0 ? 12 : 28;
      const spacing = layer === 0 ? 78 : 118;
      const pw = layer === 0 ? 18 : 26;
      const offset = (this.time * speed) % spacing;
      ctx.fillStyle = layer === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
      for (let x = -offset; x < this.w + spacing; x += spacing) {
        ctx.fillRect(x, 0, pw, this.h);
        ctx.fillStyle = layer === 0 ? 'rgba(86,232,255,0.06)' : 'rgba(86,232,255,0.12)';
        ctx.fillRect(x + pw / 2 - 1, 22, 2, this.h - 44);
        ctx.fillStyle = layer === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
      }
    }

    // Rising Ember Sparks
    ctx.fillStyle = 'rgba(245, 184, 24, 0.32)';
    for (const em of this.embers) {
      ctx.fillRect(em.x, em.y, em.s, em.s);
    }

    // Perspective Dungeon Floor line
    ctx.strokeStyle = 'rgba(86, 232, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, this.h - 24);
    ctx.lineTo(this.w, this.h - 24);
    ctx.stroke();

    // 4 Distinct Animated Hero Classes on Left
    const squadCount = Math.min(4, 1 + Math.floor(this.state.upgrades.squad / 2));
    for (let i = 0; i < squadCount; i++) {
      const cls = HERO_CLASSES[i];
      const lunge = this.heroAnim[i] * 10;
      const hx = this.w * 0.18 + lunge;
      const baseRatio = squadCount === 1 ? 0.52 : 0.28 + (i / (squadCount - 1)) * 0.48;
      const hy = this.h * baseRatio + Math.sin(this.time * 3.2 + i) * 4;

      ctx.fillStyle = cls.color;
      ctx.beginPath();
      if (i === 0) {
        // Lancer spearhead
        ctx.moveTo(hx + 14, hy); ctx.lineTo(hx - 8, hy - 8); ctx.lineTo(hx - 4, hy); ctx.lineTo(hx - 8, hy + 8);
      } else if (i === 1) {
        // Prism Mage diamond + floating ring
        ctx.moveTo(hx, hy - 9); ctx.lineTo(hx + 9, hy); ctx.lineTo(hx, hy + 9); ctx.lineTo(hx - 9, hy);
      } else if (i === 2) {
        // Railgunner twin barrel
        ctx.rect(hx - 8, hy - 6, 16, 12);
      } else {
        // Aegis hexagonal shield
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = hx + Math.cos(a) * 9;
          const py = hy + Math.sin(a) * 9;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Treasure Relic Chest with Vertical Golden Light Beam!
    if (this.chest) {
      const cx = this.chest.x;
      const cy = this.chest.y;
      const g = ctx.createLinearGradient(cx, 0, cx, cy + 12);
      g.addColorStop(0, 'rgba(253, 224, 71, 0)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0.36)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 16, 0, 32, cy + 12);

      const bob = Math.sin(this.chest.pulse) * 3;
      ctx.fillStyle = '#f5b818';
      ctx.fillRect(cx - 13, cy - 10 + bob, 26, 20);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(cx - 13, cy - 10 + bob, 26, 20);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TAP CHEST!', cx, cy - 16 + bob);
    }

    // Boss Monolith + Hex Shield Carapace
    const bx = this.w * 0.72;
    const by = this.h * 0.52 + Math.sin(this.time * 2.4) * 4;
    const br = this.boss.isElite ? 38 : 32;

    ctx.fillStyle = this.bossHitFlash > 0 ? '#ffffff' : this.boss.color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + this.time * (this.boss.stunTimer > 0 ? 0.1 : 0.45);
      const px = bx + Math.cos(a) * br;
      const py = by + Math.sin(a) * br;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Hex Shield Barrier
    if (this.boss.shield > 0) {
      ctx.strokeStyle = '#56e8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - this.time * 0.6;
        const px = bx + Math.cos(a) * (br + 8);
        const py = by + Math.sin(a) * (br + 8);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Boss Name, HP Bar, Shield Bar & Elite Timer
    ctx.fillStyle = this.boss.isElite ? '#fde047' : '#f3f6fc';
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const timerTxt = this.boss.enrageTimer !== null ? `  [${this.boss.enrageTimer.toFixed(1)}s]` : '';
    ctx.fillText(`${this.boss.name} · ${this.state.stage}F${timerTxt}`, bx, 16);

    const barW = 122;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(bx - barW / 2, 23, barW, 7);
    ctx.fillStyle = this.boss.color;
    ctx.fillRect(bx - barW / 2, 23, barW * Math.max(0, this.boss.hp / this.boss.maxHp), 7);
    if (this.boss.shield > 0) {
      ctx.fillStyle = '#56e8ff';
      ctx.fillRect(bx - barW / 2, 31, barW * Math.max(0, this.boss.shield / this.boss.maxShield), 3);
    }

    ctx.fillStyle = 'rgba(243, 246, 252, 0.72)';
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.fillText(
      `${Math.max(0, Math.ceil(this.boss.hp)).toLocaleString()} / ${this.boss.maxHp.toLocaleString()}`,
      bx,
      45
    );

    // Beams & Shockwaves
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.beams) {
      const a = 1 - b.life / b.maxLife;
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = (b.thick || 3) * a + 1;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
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
    ctx.restore();

    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const pop of this.popups) {
      ctx.globalAlpha = 1 - pop.life / pop.maxLife;
      ctx.fillStyle = pop.color;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
