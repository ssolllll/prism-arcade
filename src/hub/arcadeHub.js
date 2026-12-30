/**
 * PRISM ARCADE v8.1 — Unified 7-Game Hub + Showcase HOME Lobby Controller.
 * Sets `document.documentElement.dataset.game` for Per-Game Ambient Theme Tinting!
 */

import { FlowFactoryGame } from '../games/flowFactory.js';
import { NovaSurvivorGame } from '../games/novaSurvivor.js';
import { PrismForgeGame } from '../games/prismForge.js';
import { NekoMergeGame } from '../games/nekoMerge.js';
import { HomeLobbyView } from './homeLobby.js';

export const ARCADE_GAMES = [
  { id: 'home',     short: '홈',       name: 'PRISM ARCADE',  genre: '5종 독자 장르 통합 아케이드',     icon: 'home',    accent: '#56e8ff' },
  { id: 'neko',     short: '머지',     name: 'NEKO MERGE',    genre: '11단계 물리 머지 · 3스킨 · 5모드', icon: 'neko',    accent: '#ff9bc4' },
  { id: 'blast',    short: '블라스트', name: 'PRISM BLAST',   genre: '블록 퍼즐 × 로그라이크',           icon: 'prism',   accent: '#56e8ff' },
  { id: 'flow',     short: '플로우',   name: 'FLOW FACTORY',  genre: '컨베이어 컬러 퍼즐',               icon: 'grid',    accent: '#fbbf24' },
  { id: 'survivor', short: '서바이버', name: 'NOVA SURVIVOR', genre: '원핑거 탄막 서바이버',             icon: 'burst',   accent: '#f43f5e' },
  { id: 'forge',    short: '포지',     name: 'PRISM FORGE',   genre: '방치형 미니 RPG · 타이쿤',         icon: 'sword',   accent: '#34d399' },
];

export class ArcadeHub {
  constructor({
    sound,
    blastView,
    arcadeHost,
    switcherBar,
    getProfile,
    getRelayState,
    canInstallPwa,
    onInstallPwa,
    onCoinsEarned,
    onSpendCoins,
    onHighScore,
    getModeBest,
    onProgress,
    onSpeciesDiscovered,
    onTrophyEvent,
    onRelayTrigger,
    getGlobalBonus,
    getDifficulty,
    onDifficultyClear,
    onOpenMissions,
    onOpenShop,
    onShowToast,
    onSwitch,
  }) {
    this.sound = sound;
    this.blastView = blastView;
    this.arcadeHost = arcadeHost;
    this.switcherBar = switcherBar;
    this.getProfile = getProfile;
    this.getRelayState = getRelayState;
    this.onCoinsEarned = onCoinsEarned;
    this.onSpendCoins = onSpendCoins;
    this.onHighScore = onHighScore;
    this.getModeBest = getModeBest;
    this.onProgress = onProgress;
    this.onSpeciesDiscovered = onSpeciesDiscovered;
    this.onTrophyEvent = onTrophyEvent;
    this.onRelayTrigger = onRelayTrigger;
    this.getGlobalBonus = getGlobalBonus;
    this.getDifficulty = getDifficulty || (() => 'standard');
    this.onDifficultyClear = onDifficultyClear;
    this.onOpenMissions = onOpenMissions;
    this.onOpenShop = onOpenShop;
    this.onShowToast = onShowToast;
    this.onSwitch = onSwitch;

    this.activeId = 'blast';
    this.instances = {};
    this.homeView = new HomeLobbyView({
      sound,
      getProfile,
      getRelayState,
      canInstallPwa,
      onInstallPwa,
      onLaunchGame: (gameId, opts) => this.switchTo(gameId, opts),
      onOpenMissions,
      onOpenShop,
    });

    this._bindSwitcher();
    document.documentElement.dataset.game = this.activeId;
  }

  _bindSwitcher() {
    if (!this.switcherBar) return;
    this.switcherBar.querySelectorAll('[data-game-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.switchTo(btn.dataset.gameId);
      });
    });
  }

  _getOrCreateInstance(gameId) {
    if (this.instances[gameId]) return this.instances[gameId];
    const deps = {
      sound: this.sound,
      getProfile: this.getProfile,
      getRelayState: this.getRelayState,
      onCoinsEarned: this.onCoinsEarned,
      onSpendCoins: this.onSpendCoins,
      onHighScore: this.onHighScore,
      getModeBest: this.getModeBest,
      onProgress: this.onProgress,
      onSpeciesDiscovered: this.onSpeciesDiscovered,
      onTrophyEvent: this.onTrophyEvent,
      onRelayTrigger: this.onRelayTrigger,
      getGlobalBonus: this.getGlobalBonus,
      getDifficulty: this.getDifficulty,
      onDifficultyClear: this.onDifficultyClear,
      onShowToast: this.onShowToast,
      onGoHome: () => this.switchTo('home'),
    };
    if (gameId === 'neko') this.instances[gameId] = new NekoMergeGame(deps);
    else if (gameId === 'flow') this.instances[gameId] = new FlowFactoryGame(deps);
    else if (gameId === 'survivor') this.instances[gameId] = new NovaSurvivorGame(deps);
    else if (gameId === 'forge') this.instances[gameId] = new PrismForgeGame(deps);
    return this.instances[gameId];
  }

  refreshHome() {
    if (this.activeId === 'home') {
      this.homeView.render();
    }
  }

  applyDifficulty(diffId) {
    if (this.activeId && this.instances[this.activeId]?.setDifficulty) {
      this.instances[this.activeId].setDifficulty(diffId);
    }
  }

  switchTo(gameId, options = {}) {
    // Redirect legacy duplicate drop-merge aliases cleanly into unified NEKO MERGE with matching skin
    if (gameId === 'suika' || gameId === 'melon') {
      gameId = 'neko';
      options = { skinId: 'fruit', ...options };
    } else if (gameId === 'merge') {
      gameId = 'neko';
      options = { skinId: 'crystal', ...options };
    }
    if (!ARCADE_GAMES.some((g) => g.id === gameId)) return;

    const alreadyActive = this.activeId === gameId;
    if (alreadyActive && !options.modeId && !options.skinId && !options.rescue && !options.seed) {
      if (gameId === 'home') this.homeView.render();
      return;
    }

    if (!alreadyActive) {
      if (this.activeId === 'home') {
        this.homeView.unmount();
      } else if (this.activeId !== 'blast' && this.instances[this.activeId]) {
        this.instances[this.activeId].unmount();
      }
    }

    this.activeId = gameId;
    document.documentElement.dataset.game = gameId;

    if (this.switcherBar) {
      this.switcherBar.querySelectorAll('[data-game-id]').forEach((btn) => {
        const isAct = btn.dataset.gameId === gameId;
        btn.classList.toggle('active', isAct);
        if (isAct) {
          btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      });
    }

    if (gameId === 'blast') {
      this.arcadeHost.classList.add('hidden');
      this.arcadeHost.innerHTML = '';
      this.blastView.classList.remove('hidden');
    } else if (gameId === 'home') {
      this.blastView.classList.add('hidden');
      this.arcadeHost.classList.remove('hidden');
      this.homeView.mount(this.arcadeHost);
    } else {
      this.blastView.classList.add('hidden');
      this.arcadeHost.classList.remove('hidden');
      const inst = this._getOrCreateInstance(gameId);
      if (!alreadyActive) {
        inst.mount(this.arcadeHost, options);
      } else if (typeof inst.applyLaunchOptions === 'function') {
        inst.applyLaunchOptions(options);
      }
    }

    const meta = ARCADE_GAMES.find((g) => g.id === gameId);
    this.onSwitch?.(gameId, meta, options);
  }
}
