/**
 * PRISM ARCADE v8.1 — 7-Game Showcase HOME Lobby.
 * Features live procedural <canvas> cover art for every game, clickable quick-mode
 * launch chips, per-mode BEST scores, 11-tier collection progress, and Relay Overdrive banner.
 */

import {
  DAILY_BOUNTY_CATALOG,
  TROPHY_CATALOG,
  ensureTodayBounties,
  getArcadeModeBest,
  getCodexProgress,
  getTodayDailySeedBest,
} from '../meta/storage.js';
import { getTodayDateKey } from '../engine/rng.js';

const LOBBY_CARDS = [
  {
    id: 'suika',
    name: 'MELON DROP',
    ko: '멜론 드롭',
    badge: 'HOT · 5 MODES',
    genre: '11단계 과일 물리 합성',
    accent: '#80ed99',
    bg: 'linear-gradient(145deg, #251b12 0%, #141c13 100%)',
    modes: [
      { id: 'classic', label: '클래식' },
      { id: 'speed60', label: '60초' },
      { id: 'lowg', label: '저중력' },
      { id: 'bomb', label: '폭탄러시' },
      { id: 'daily', label: '오늘시드' },
    ],
  },
  {
    id: 'neko',
    name: 'NEKO MERGE',
    ko: '고양이 머지',
    badge: 'NEW · 5 MODES',
    genre: '11단계 품종 냥이 물리 합성',
    accent: '#ff9bc4',
    bg: 'linear-gradient(145deg, #24152c 0%, #141124 100%)',
    modes: [
      { id: 'classic', label: '클래식' },
      { id: 'catnip', label: '캣닢피버' },
      { id: 'zerog', label: '우주냥' },
      { id: 'rush90', label: '90초' },
      { id: 'daily', label: '오늘시드' },
    ],
  },
  {
    id: 'blast',
    name: 'PRISM BLAST',
    ko: '프리즘 블라스트',
    badge: 'ROGUELIKE',
    genre: '블록 퍼즐 × 유물 로그라이크',
    accent: '#56e8ff',
    bg: 'linear-gradient(145deg, #0d1d2e 0%, #11152b 100%)',
    modes: [],
  },
  {
    id: 'flow',
    name: 'FLOW FACTORY',
    ko: '플로우 팩토리',
    badge: 'PUZZLE',
    genre: '3D 크리스털 컨베이어 퍼즐',
    accent: '#fbbf24',
    bg: 'linear-gradient(145deg, #241b0f 0%, #111726 100%)',
    modes: [],
  },
  {
    id: 'survivor',
    name: 'NOVA SURVIVOR',
    ko: '노바 서바이버',
    badge: 'ACTION',
    genre: '원핑거 카타나 탄막 서바이버',
    accent: '#f43f5e',
    bg: 'linear-gradient(145deg, #26101c 0%, #120f24 100%)',
    modes: [],
  },
  {
    id: 'merge',
    name: 'ORB MERGE',
    ko: '오브 머지',
    badge: 'PHYSICS',
    genre: '10티어 신성기하학 크리스털',
    accent: '#a78bfa',
    bg: 'linear-gradient(145deg, #1b1330 0%, #0e1424 100%)',
    modes: [],
  },
  {
    id: 'forge',
    name: 'PRISM FORGE',
    ko: '프리즘 포지',
    badge: 'IDLE RPG',
    genre: '던전 궁극기 & 방치형 타이쿤',
    accent: '#34d399',
    bg: 'linear-gradient(145deg, #0f241f 0%, #111622 100%)',
    modes: [],
  },
];

function paintCoverArt(canvas, gameId) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 220;
  const h = 88;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, w, h);

  if (gameId === 'suika') {
    // Sunlit orchard glow + Watermelon + Peach + Cherry cluster
    const g = ctx.createRadialGradient(110, 44, 6, 110, 44, 110);
    g.addColorStop(0, 'rgba(255, 195, 70, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Big Watermelon
    drawMiniFruit(ctx, 118, 56, 32, '#2b9348', '#80ed99', '#0b4f21', 'melon');
    // Peach left
    drawMiniFruit(ctx, 64, 58, 22, '#ff9ebb', '#ffe0eb', '#c84b74', 'peach');
    // Hallabong right
    drawMiniFruit(ctx, 166, 62, 18, '#fb8500', '#ffd166', '#a34800', 'orange');
    // Cherry floating top
    drawMiniFruit(ctx, 94, 24, 11, '#ef233c', '#ff8fa3', '#8d0801', 'cherry');
  } else if (gameId === 'neko') {
    const g = ctx.createRadialGradient(110, 44, 6, 110, 44, 115);
    g.addColorStop(0, 'rgba(255, 155, 196, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.fillStyle = '#fde047';
    for (const [sx, sy, sr] of [[24, 18, 1.8], [192, 22, 2.2], [44, 34, 1.4], [172, 16, 1.5]]) {
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    // Cosmic King Cat center
    drawMiniCat(ctx, 115, 56, 30, '#7c4dff', '#a8fbff', '#2a0f6b', true);
    // Calico left
    drawMiniCat(ctx, 60, 62, 20, '#fff5e4', '#ffffff', '#c9b79c', false);
    // Ginger kitten right
    drawMiniCat(ctx, 165, 64, 17, '#f9b872', '#ffe5c4', '#b86f28', false);
  } else if (gameId === 'blast') {
    const cols = ['#56e8ff', '#a78bfa', '#f5b818', '#ff4db2', '#34d399'];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        if ((r + c) % 3 === 1) continue;
        const x = 36 + c * 25;
        const y = 14 + r * 22;
        const col = cols[(r * 2 + c) % cols.length];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(x, y, 20, 18, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 3, y + 2, 14, 4);
      }
    }
  } else if (gameId === 'flow') {
    // Conveyor track + glowing pixel cubes
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.fillRect(14, 58, 192, 18);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.strokeRect(14, 58, 192, 18);
    const cubes = ['#56e8ff', '#ff4db2', '#fbbf24', '#34d399', '#a78bfa'];
    cubes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(26 + i * 36, 20 + (i % 2) * 10, 22, 22, 5);
      ctx.fill();
    });
  } else if (gameId === 'survivor') {
    // Katana sweep arc + cosmic ring
    ctx.strokeStyle = '#56e8ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(110, 48, 30, -0.7, 1.3);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(110, 48, 38, -0.4, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(110, 48, 9, 0, Math.PI * 2);
    ctx.fill();
    for (const [ex, ey] of [[42, 28], [174, 32], [58, 66], [164, 68]]) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 7); ctx.lineTo(ex + 7, ey + 6); ctx.lineTo(ex - 7, ey + 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (gameId === 'merge') {
    const orbs = [[70, 56, 22, '#38bdf8'], [122, 50, 28, '#a78bfa'], [166, 62, 16, '#f472b6']];
    for (const [ox, oy, or, oc] of orbs) {
      const og = ctx.createRadialGradient(ox - or * 0.3, oy - or * 0.3, 2, ox, oy, or);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.55, oc);
      og.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, or, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (gameId === 'forge') {
    // Dungeon sword + hex boss shield
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = 148 + Math.cos(a) * 24;
      const py = 46 + Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    // Sword slash
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(54, 66);
    ctx.lineTo(106, 22);
    ctx.stroke();
  }
}

function drawMiniFruit(ctx, x, y, r, color, hi, dark, kind) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, hi);
  g.addColorStop(0.58, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (kind === 'melon') {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = '#093d18';
    ctx.lineWidth = 3.2;
    for (const off of [-0.55, -0.15, 0.25, 0.6]) {
      ctx.beginPath(); ctx.moveTo(off * r, -r); ctx.quadraticCurveTo((off + 0.15) * r, 0, off * r, r); ctx.stroke();
    }
    ctx.restore();
  }
  // Cute eyes + smile
  ctx.fillStyle = '#241418';
  ctx.beginPath();
  ctx.arc(-r * 0.26, -r * 0.04, Math.max(1.4, r * 0.09), 0, Math.PI * 2);
  ctx.arc(r * 0.26, -r * 0.04, Math.max(1.4, r * 0.09), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241418';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, r * 0.1, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawMiniCat(ctx, x, y, r, color, hi, dark, crowned) {
  ctx.save();
  ctx.translate(x, y);
  for (const s of [-1, 1]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s * r * 0.25, -r * 0.72);
    ctx.lineTo(s * r * 0.82, -r * 1.08);
    ctx.lineTo(s * r * 0.84, -r * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, hi);
  g.addColorStop(0.58, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (crowned) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, -r * 0.86); ctx.lineTo(-r * 0.22, -r * 1.2); ctx.lineTo(0, -r * 1.28);
    ctx.lineTo(r * 0.22, -r * 1.2); ctx.lineTo(r * 0.32, -r * 0.86);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = crowned ? '#fde047' : '#261a24';
  ctx.beginPath();
  ctx.arc(-r * 0.26, -r * 0.04, Math.max(1.5, r * 0.095), 0, Math.PI * 2);
  ctx.arc(r * 0.26, -r * 0.04, Math.max(1.5, r * 0.095), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export class HomeLobbyView {
  constructor({ sound, getProfile, getRelayState, canInstallPwa, onInstallPwa, onLaunchGame, onOpenMissions, onOpenShop }) {
    this.sound = sound;
    this.getProfile = getProfile;
    this.getRelayState = getRelayState;
    this.canInstallPwa = canInstallPwa || (() => false);
    this.onInstallPwa = onInstallPwa;
    this.onLaunchGame = onLaunchGame;
    this.onOpenMissions = onOpenMissions;
    this.onOpenShop = onOpenShop;
    this.root = null;
  }

  mount(container) {
    this.root = container;
    this.render();
  }

  unmount() {
    this.root = null;
  }

  render() {
    if (!this.root) return;
    const profile = this.getProfile();
    const b = ensureTodayBounties(profile);
    const codex = getCodexProgress(profile);
    const bountiesDone = DAILY_BOUNTY_CATALOG.filter((d) => (b.progress[d.id] || 0) >= d.target).length;
    const trophiesDone = profile.unlockedTrophies?.length || 0;
    const relay = this.getRelayState ? this.getRelayState() : null;

    const relayBannerHtml =
      relay && relay.active
        ? `<div class="lobby-relay-banner">
            <div>
              <strong>⚡ RELAY OVERDRIVE 활성 중! (${Math.ceil(relay.remainingSec)}s)</strong>
              <span>다른 게임으로 점프 시 점수 ×1.5 · 코인 ×2.0 즉시 발동!</span>
            </div>
            <button class="lobby-relay-btn" data-launch="${relay.recommendedGame}" data-mode="${relay.recommendedMode || ''}">바로 점프 →</button>
          </div>`
        : '';

    const cardsHtml = LOBBY_CARDS.map((card) => {
      const best =
        card.id === 'blast'
          ? Math.max(profile.highScores?.adventure || 0, profile.highScores?.classic || 0)
          : card.id === 'forge'
          ? profile.arcadeHighScores?.forge || 1
          : getArcadeModeBest(profile, card.id);
      const bestLabel = card.id === 'forge' ? `FLOOR ${best}` : best > 0 ? best.toLocaleString() : '도전 전';
      const bountyDef = DAILY_BOUNTY_CATALOG.find((d) => d.id === card.id);
      const hasOpenBounty = bountyDef && !b.claimed.includes(card.id);
      const colBadge =
        card.id === 'suika'
          ? `<span class="lobby-col-pill">도감 ${codex.fruits}/11</span>`
          : card.id === 'neko'
          ? `<span class="lobby-col-pill">도감 ${codex.cats}/11</span>`
          : '';
      const modeChipsHtml =
        card.modes.length > 0
          ? `<div class="lobby-mode-chips">
              ${card.modes
                .map((m) => {
                  const mastered = getArcadeModeBest(profile, card.id, m.id) >= 1000;
                  return `<button class="lobby-mode-chip ${mastered ? 'mastered' : ''}" data-launch="${card.id}" data-mode="${m.id}">${mastered ? `★ ${m.label}` : m.label}</button>`;
                })
                .join('')}
            </div>`
          : '';

      return `
        <article class="lobby-card ${card.modes.length ? 'featured' : ''}" style="--card-accent:${card.accent}; background:${card.bg};" data-card-launch="${card.id}">
          <div class="lobby-card-art">
            <canvas class="lobby-cover-canvas" data-cover="${card.id}"></canvas>
            <span class="lobby-card-badge">${card.badge}</span>
            ${hasOpenBounty ? '<span class="lobby-bounty-pip" title="일일 바운티 진행 가능"></span>' : ''}
          </div>
          <div class="lobby-card-body">
            <div class="lobby-card-top">
              <div>
                <h3 class="lobby-card-title">${card.name}</h3>
                <p class="lobby-card-sub">${card.genre}</p>
              </div>
              <div class="lobby-card-right">
                <span class="lobby-best-val num">${bestLabel}</span>
                ${colBadge}
              </div>
            </div>
            ${modeChipsHtml}
          </div>
        </article>
      `;
    }).join('');

    const todayKey = getTodayDateKey();
    const todayShort = todayKey.slice(5);
    const todayMelon = getTodayDailySeedBest(profile, 'suika', todayKey);
    const todayNeko = getTodayDailySeedBest(profile, 'neko', todayKey);

    this.root.innerHTML = `
      <div class="home-lobby">
        ${relayBannerHtml}
        <section class="lobby-hero">
          <div class="lobby-hero-copy">
            <div class="lobby-hero-top-row">
              <span class="lobby-kicker">PRISM ARCADE · 7 GAMES</span>
              ${this.canInstallPwa() ? '<button class="lobby-install-pill" id="lobbyInstallBtn">⬇ 앱으로 설치</button>' : ''}
            </div>
            <h2 class="lobby-hero-title">오늘의 추천: 멜론 드롭 &amp; 고양이 머지</h2>
            <p class="lobby-hero-desc">5가지 전용 모드 · 실제 질량 물리 · 오늘의 시드 챌린지 · 구출 도전장</p>
          </div>
          <div class="lobby-hero-actions">
            <button class="lobby-hero-cta primary" data-launch="suika" data-mode="classic">멜론 드롭 플레이</button>
            <button class="lobby-hero-cta pink" data-launch="neko" data-mode="catnip">고양이 캣닢 피버</button>
          </div>
          <div class="lobby-daily-strip">
            <button class="lobby-daily-pill" data-launch="suika" data-mode="daily">
              <span>📅 ${todayShort} 멜론 시드</span>
              <strong class="num">${todayMelon > 0 ? todayMelon.toLocaleString() : '도전!'}</strong>
            </button>
            <button class="lobby-daily-pill" data-launch="neko" data-mode="daily">
              <span>📅 ${todayShort} 냥이 시드</span>
              <strong class="num">${todayNeko > 0 ? todayNeko.toLocaleString() : '도전!'}</strong>
            </button>
          </div>
        </section>

        <div class="lobby-summary-strip">
          <button class="lobby-stat-pill" id="lobbyBtnBounties">
            <span>일일 7종 바운티</span>
            <strong class="num">${bountiesDone} / ${DAILY_BOUNTY_CATALOG.length}</strong>
          </button>
          <button class="lobby-stat-pill" id="lobbyBtnTrophies">
            <span>트로피 룸</span>
            <strong class="num">${trophiesDone} / ${TROPHY_CATALOG.length}</strong>
          </button>
          <button class="lobby-stat-pill" id="lobbyBtnShop">
            <span>도감 · 상점</span>
            <strong class="num">${codex.percent}%</strong>
          </button>
        </div>

        <section class="lobby-grid">${cardsHtml}</section>
        <footer class="legal-footer lobby-legal-foot">
          <a href="./privacy.html" class="legal-footer-link">개인정보처리방침 · 이용약관 (Privacy Policy)</a>
        </footer>
      </div>
    `;

    // Paint procedural cover artworks
    this.root.querySelectorAll('.lobby-cover-canvas').forEach((cv) => {
      paintCoverArt(cv, cv.dataset.cover);
    });

    // Bind explicit launch buttons / mode chips
    this.root.querySelectorAll('[data-launch]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.playClick();
        const gameId = btn.dataset.launch;
        const modeId = btn.dataset.mode || null;
        this.onLaunchGame?.(gameId, modeId ? { modeId } : {});
      });
    });

    // Clicking the card body itself launches the game
    this.root.querySelectorAll('[data-card-launch]').forEach((card) => {
      card.addEventListener('click', () => {
        this.sound.playClick();
        this.onLaunchGame?.(card.dataset.cardLaunch, {});
      });
    });

    this.root.querySelector('#lobbyInstallBtn')?.addEventListener('click', () => {
      this.sound.playClick();
      this.onInstallPwa?.();
    });
    this.root.querySelector('#lobbyBtnBounties')?.addEventListener('click', () => {
      this.sound.playClick();
      this.onOpenMissions?.('bounties');
    });
    this.root.querySelector('#lobbyBtnTrophies')?.addEventListener('click', () => {
      this.sound.playClick();
      this.onOpenMissions?.('trophies');
    });
    this.root.querySelector('#lobbyBtnShop')?.addEventListener('click', () => {
      this.sound.playClick();
      this.onOpenShop?.();
    });
  }
}
