/**
 * Viral Share Card & Serverless "Beat My Seed + Ghost Pace Checkpoints" Builder (v3.0).
 */

import { RELIC_BY_ID } from '../engine/relics.js';

const TIMELINE_EMOJI = {
  '.': '▪️',
  C: '🟦',
  M: '🟪',
  F: '🟨',
  B: '🟧',
  A: '💎',
};

export function buildChallengeUrl(engine, baseHref = window.location.href) {
  const url = new URL(baseHref);
  url.search = '';
  url.searchParams.set('seed', String(engine.initialSeed));
  url.searchParams.set('mode', engine.mode);
  url.searchParams.set('rival', String(engine.score));
  const syns = engine.getActiveSynergies();
  if (syns.length > 0) {
    url.searchParams.set('build', syns[0].name);
  }
  if (engine.paceCheckpoints && engine.paceCheckpoints.length > 0) {
    url.searchParams.set('cp', engine.paceCheckpoints.slice(0, 8).join(','));
  }
  return url.toString();
}

export function parseChallengeFromUrl(search = window.location.search) {
  const params = new URLSearchParams(search);
  const seedRaw = params.get('seed');
  if (!seedRaw) return null;
  const mode = ['adventure', 'classic', 'daily'].includes(params.get('mode'))
    ? params.get('mode')
    : 'adventure';
  const rivalScore = Number(params.get('rival') || 0);
  const build = params.get('build') || '';
  const cpRaw = params.get('cp') || '';
  const checkpoints = cpRaw
    ? cpRaw.split(',').map((n) => Number(n)).filter((n) => Number.isFinite(n) && n >= 0)
    : [];
  const numericSeed = /^\d+$/.test(seedRaw) ? Number(seedRaw) : seedRaw;
  return {
    seed: numericSeed,
    mode,
    rival: rivalScore > 0 ? { score: rivalScore, build, checkpoints } : null,
  };
}

export function buildShareText(engine, baseHref = window.location.href) {
  const syns = engine.getActiveSynergies();
  const buildTitle = syns.length > 0 ? syns.map((s) => s.name).join(' · ') : '프리즘 기본 덱';
  const modeLabel =
    engine.mode === 'daily'
      ? `DAILY ${engine.dateKey}`
      : engine.mode === 'adventure'
      ? `ADVENTURE STAGE ${engine.stage}`
      : 'ENDLESS CLASSIC';

  const recent = engine.turnTimeline.slice(-18);
  const timelineStr = recent.map((k) => TIMELINE_EMOJI[k] || '▪️').join('');

  const relicNames = [...new Set(engine.relics)]
    .map((id) => RELIC_BY_ID[id]?.name)
    .filter(Boolean)
    .slice(0, 4)
    .join(', ');

  const rivalLine =
    engine.rival && engine.score > engine.rival.score
      ? `라이벌(${engine.rival.score.toLocaleString()}점)을 +${(engine.score - engine.rival.score).toLocaleString()}점 차로 역전 격파!`
      : null;

  const link = buildChallengeUrl(engine, baseHref);

  return [
    `PRISM BLAST | ${modeLabel}`,
    `점수: ${engine.score.toLocaleString()}점 (최고 한방 +${engine.bestSingleBlast.toLocaleString()})`,
    `최대 콤보 x${engine.maxCombo} · 클리어 ${engine.totalLinesCleared}줄 · 빌드: ${buildTitle}`,
    relicNames ? `유물: ${relicNames}` : null,
    timelineStr || null,
    rivalLine,
    `같은 블록 순서로 도전하기: ${link}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function exportRunPosterDataUrl(engine) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 720, 1080);
  bg.addColorStop(0, '#0a0d16');
  bg.addColorStop(0.55, '#111626');
  bg.addColorStop(1, '#07090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 720, 1080);

  ctx.save();
  ctx.globalAlpha = 0.14;
  const ray = ctx.createLinearGradient(120, 0, 620, 520);
  ray.addColorStop(0, '#56e8ff');
  ray.addColorStop(0.5, '#a78bfa');
  ray.addColorStop(1, '#f5b818');
  ctx.fillStyle = ray;
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.lineTo(720, 0);
  ctx.lineTo(720, 340);
  ctx.lineTo(0, 520);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, 656, 1016);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRISM BLAST v3 · RUN RECORD', 360, 108);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 54px system-ui, sans-serif';
  const modeTitle =
    engine.mode === 'daily'
      ? `DAILY ${engine.dateKey}`
      : engine.mode === 'adventure'
      ? `STAGE ${engine.stage}`
      : 'ENDLESS CLASSIC';
  ctx.fillText(modeTitle, 360, 178);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', 360, 290);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.fillText(engine.score.toLocaleString(), 360, 396);

  const syns = engine.getActiveSynergies();
  const buildLabel = syns.length > 0 ? `SYNERGY: ${syns[0].name}` : `BEST BLAST +${engine.bestSingleBlast.toLocaleString()}`;
  ctx.fillStyle = 'rgba(245, 184, 24, 0.16)';
  ctx.fillRect(140, 444, 440, 56);
  ctx.strokeStyle = 'rgba(245, 184, 24, 0.55)';
  ctx.strokeRect(140, 444, 440, 56);
  ctx.fillStyle = '#fde68a';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(buildLabel, 360, 480);

  const stats = [
    ['MAX COMBO', `x${engine.maxCombo}`],
    ['LINES CLEARED', `${engine.totalLinesCleared}`],
    ['BEST BLAST', `+${engine.bestSingleBlast.toLocaleString()}`],
    ['RELICS', `${engine.relics.length}`],
  ];
  stats.forEach(([k, v], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 80 + col * 290;
    const y = 550 + row * 130;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x, y, 270, 108);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.strokeRect(x, y, 270, 108);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(k, x + 22, y + 38);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(v, x + 22, y + 84);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 19px system-ui, sans-serif';
  const relicList = [...new Set(engine.relics)]
    .map((id) => RELIC_BY_ID[id]?.name)
    .filter(Boolean)
    .slice(0, 5)
    .join('  ·  ');
  ctx.fillText(relicList || 'NO RELICS', 360, 880);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 18px monospace';
  ctx.fillText(`SEED #${engine.initialSeed}`, 360, 980);

  return canvas.toDataURL('image/png');
}

// ---------- Round 5: Universal 7-Game Share Poster + "SAVE MY CRATE!" Rescue Links ----------

function utf8ToBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64) {
  const norm = String(b64).replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '==='.slice((norm.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeRescueCrate({ items, nextTiers, score, modeId, w, h }) {
  try {
    const compact = {
      m: String(modeId || 'classic').slice(0, 20),
      s: Math.max(0, Math.min(9999999, Math.round(score || 0))),
      n: (nextTiers || []).slice(0, 5).map((t) => Math.max(-1, Math.min(10, Number(t) || 0))),
      i: (items || [])
        .filter((o) => !o.isBomb && o.tier >= 0)
        .sort((a, b) => a.y - b.y)
        .slice(0, 20)
        .map((o) => [
          Math.max(50, Math.min(950, Math.round((o.x / Math.max(1, w)) * 1000))),
          Math.max(50, Math.min(950, Math.round((o.y / Math.max(1, h)) * 1000))),
          Math.max(0, Math.min(10, Number(o.tier) || 0)),
        ]),
    };
    return utf8ToBase64Url(JSON.stringify(compact));
  } catch {
    return '';
  }
}

export function decodeRescueCrate(b64) {
  try {
    if (!b64 || String(b64).length > 2048) return null;
    const parsed = JSON.parse(base64UrlToUtf8(b64));
    if (!parsed || !Array.isArray(parsed.i)) return null;
    return {
      modeId: String(parsed.m || 'classic').slice(0, 20),
      senderScore: Math.max(0, Math.min(9999999, Number(parsed.s || 0))),
      nextTiers: Array.isArray(parsed.n)
        ? parsed.n.slice(0, 5).map((t) => Math.max(-1, Math.min(10, Number(t) || 0)))
        : [0, 1, 2],
      items: parsed.i.slice(0, 20).map(([nx, ny, tier]) => ({
        nx: Math.max(0.05, Math.min(0.95, (Number(nx) || 500) / 1000)),
        ny: Math.max(0.05, Math.min(0.95, (Number(ny) || 500) / 1000)),
        tier: Math.max(0, Math.min(10, Number(tier) || 0)),
      })),
    };
  } catch {
    return null;
  }
}

export function buildArcadeChallengeUrl({ gameId, modeId, seed, rivalScore, rescue }, baseHref = window.location.href) {
  const url = new URL(baseHref);
  url.search = '';
  url.searchParams.set('game', gameId);
  if (modeId) url.searchParams.set('mode', modeId);
  if (seed !== undefined && seed !== null) url.searchParams.set('seed', String(seed));
  if (rivalScore > 0) url.searchParams.set('rival', String(Math.round(rivalScore)));
  if (rescue) url.searchParams.set('rescue', rescue);
  return url.toString();
}

export function parseArcadeDeepLink(search = window.location.search) {
  const params = new URLSearchParams(search);
  const game = params.get('game');
  if (!game) return null;
  const mode = params.get('mode') || null;
  const seedRaw = params.get('seed');
  const seed = seedRaw ? (/^\d+$/.test(seedRaw) ? Number(seedRaw) : seedRaw) : null;
  const rivalScore = Number(params.get('rival') || 0);
  const rescueRaw = params.get('rescue');
  const rescue = rescueRaw ? decodeRescueCrate(rescueRaw) : null;
  return { game, mode, seed, rivalScore, rescue };
}

export function buildArcadeShareText({ title, modeLabel, score, maxTierName, chain, url, isRescue }) {
  if (isRescue) {
    return [
      `🆘 [${title} — 이 위기, 네가 살려봐!]`,
      `모드: ${modeLabel} · 현재 ${score.toLocaleString()}점 (${maxTierName})`,
      `딱 3드롭 + 흔들기 1회로 내 상자를 구출하고 점수 역전 도전!`,
      url,
    ].join('\n');
  }
  return [
    `🏆 ${title} | ${modeLabel}`,
    `점수: ${score.toLocaleString()}점 · 최고 진화: ${maxTierName} · 최대 연쇄 x${Math.max(1, chain)}`,
    `같은 순서로 내 기록 깨러 오기: ${url}`,
  ].join('\n');
}

export function exportArcadePosterDataUrl({
  title,
  modeLabel,
  score,
  bestScore,
  maxTierName,
  chain,
  accentColor = '#80ed99',
  bgTop = '#19130f',
  bgBottom = '#0b090c',
  rankGrade = 'S',
  isNewBest = false,
  snapshotCanvas = null,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 720, 1080);
  bg.addColorStop(0, bgTop);
  bg.addColorStop(1, bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 720, 1080);

  // Accent ambient glow
  const glow = ctx.createRadialGradient(360, 260, 20, 360, 260, 420);
  glow.addColorStop(0, `${accentColor}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 720, 1080);

  // Outer museum frame
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 664, 1024);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentColor;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`PRISM ARCADE · ${modeLabel}`, 360, 84);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText(title, 360, 142);

  // Score & Rank Grade
  ctx.fillStyle = isNewBest ? '#fde047' : '#94a3b8';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(isNewBest ? '★ NEW MODE RECORD ★' : `RANK ${rankGrade} · FINAL SCORE`, 360, 198);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText(Math.round(score).toLocaleString(), 360, 278);

  // Live crate snapshot frame!
  if (snapshotCanvas && snapshotCanvas.width > 0 && snapshotCanvas.height > 0) {
    const boxW = 410;
    const boxH = 510;
    const bx = (720 - boxW) / 2;
    const by = 314;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx - 8, by - 8, boxW + 16, boxH + 16);
    ctx.strokeStyle = `${accentColor}88`;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx - 8, by - 8, boxW + 16, boxH + 16);
    ctx.drawImage(snapshotCanvas, bx, by, boxW, boxH);
    ctx.restore();
  }

  // Telemetry strip
  const stats = [
    ['최고 진화', maxTierName || '-'],
    ['최대 연쇄', `x${Math.max(1, chain)}`],
    ['최고 기록', Math.round(Math.max(score, bestScore || 0)).toLocaleString()],
  ];
  stats.forEach(([k, v], i) => {
    const x = 66 + i * 200;
    const y = 860;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, 188, 92);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeRect(x, y, 188, 92);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(k, x + 94, y + 32);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(v, x + 94, y + 70);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('PLAY FREE AT PRISM ARCADE · 7 GAMES', 360, 1012);

  return canvas.toDataURL('image/png');
}

export async function shareOrCopy({ title, text, url }, nav = typeof navigator !== 'undefined' ? navigator : null) {
  const payloadText = url && !String(text || '').includes(url) ? `${text}\n${url}` : String(text || url || '');

  // Prefer Native Mobile Share Sheet (KakaoTalk, Messages, AirDrop) on touch/mobile devices
  const isTouchLike =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (nav && typeof nav.share === 'function' && (isTouchLike || !nav.clipboard)) {
    try {
      await nav.share({ title, text, url });
      return { method: 'share', ok: true };
    } catch (err) {
      if (err && err.name === 'AbortError') return { method: 'cancelled', ok: false };
      // fall through to clipboard
    }
  }

  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(payloadText);
      return { method: 'clipboard', ok: true };
    } catch {
      return { method: 'failed', ok: false };
    }
  }

  return { method: 'unavailable', ok: false };
}
