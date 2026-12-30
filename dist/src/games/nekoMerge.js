/**
 * NEKO MERGE v7.0 — 11-Tier Midnight Cat Café Merge · 5 Dedicated Modes
 * Includes Midnight Cat Café Jar & Starry Lavender Cosmos dioramas + seamless gradient cat ears!
 */

import { PhysicsMergeGameBase } from './suikaEngine.js';
import { FRUIT_TIERS, drawFruit, drawOrchardBackdrop, drawOrchardForeground } from './suikaGame.js';

export const CRYSTAL_TIERS = [
  { name: '시안 코어',     r: 13, color: '#56e8ff', hi: '#d4fdff', dark: '#005d94', pts: 10 },
  { name: '에메랄드 젬',   r: 17, color: '#38e298', hi: '#c2ffe3', dark: '#056e40', pts: 24 },
  { name: '바이올렛 오브', r: 22, color: '#a77dff', hi: '#eadcff', dark: '#461ba6', pts: 48 },
  { name: '로즈 쿼츠',     r: 26, color: '#ff5eb5', hi: '#ffc9e8', dark: '#8f0d56', pts: 90 },
  { name: '선버스트 코어', r: 31, color: '#ff785a', hi: '#ffd0c4', dark: '#9e1f14', pts: 160 },
  { name: '솔라 프리즘',   r: 36, color: '#f5b818', hi: '#fff6c2', dark: '#8f5800', pts: 280 },
  { name: '아줄 스톤',     r: 41, color: '#38bdf8', hi: '#daf4ff', dark: '#064e75', pts: 470 },
  { name: '아스트랄 젬',   r: 46, color: '#e879f9', hi: '#fce8ff', dark: '#75157d', pts: 780 },
  { name: '크림슨 노바',   r: 52, color: '#f43f5e', hi: '#ffe4e8', dark: '#7a0f2e', pts: 1300 },
  { name: '이클립스 링',   r: 58, color: '#c084fc', hi: '#f5d0fe', dark: '#4c1d95', pts: 2200 },
  { name: '슈퍼노바',      r: 65, color: '#fde047', hi: '#ffffff', dark: '#965a05', pts: 4500 },
];

function drawCrystalBackdrop(ctx, m, mode, time, feverOn) {
  const bg = ctx.createLinearGradient(0, 0, 0, m.h);
  bg.addColorStop(0, feverOn ? '#1e1038' : '#110d24');
  bg.addColorStop(0.6, '#0c1226');
  bg.addColorStop(1, '#070a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, m.w, m.h);
  ctx.save();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc((m.wallL + m.wallR) * 0.5, (m.dangerY + m.floorY) * 0.5, 92 + Math.sin(time) * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCrystalForeground(ctx, m, mode, time, feverOn) {
  ctx.save();
  ctx.strokeStyle = feverOn ? '#fde047' : 'rgba(167, 139, 250, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(m.wallL - 2, m.dangerY, m.wallR - m.wallL + 4, m.floorY - m.dangerY + 2);
  ctx.restore();
}

function drawCrystal(ctx, x, y, r, tier, opts = {}) {
  const spec = CRYSTAL_TIERS[tier] || CRYSTAL_TIERS[0];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot || 0);
  ctx.scale(opts.sx || 1, opts.sy || 1);

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, spec.hi);
  grad.addColorStop(0.55, spec.color);
  grad.addColorStop(1, spec.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Sacred geometry facet polygon inside crystal
  const sides = Math.min(8, 3 + (tier % 6));
  const innerR = r * 0.54;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = Math.max(1.2, r * 0.05);
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides - Math.PI * 0.5;
    const px = Math.cos(a) * innerR;
    const py = Math.sin(a) * innerR;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export const CAT_TIERS = [
  { name: '아기치즈',   r: 13, color: '#f9b872', hi: '#ffe5c4', dark: '#b86f28', earIn: '#ff9ebb', pts: 10 },
  { name: '밀크냥',     r: 17, color: '#f4f1ea', hi: '#ffffff', dark: '#b8b2a6', earIn: '#ffb3c6', pts: 24 },
  { name: '턱시도냥',   r: 22, color: '#2b3040', hi: '#5a637d', dark: '#11141c', earIn: '#ff8fab', pts: 48 },
  { name: '삼색냥',     r: 26, color: '#fff5e4', hi: '#ffffff', dark: '#c9b79c', earIn: '#ffa3b5', pts: 90 },
  { name: '러시안블루', r: 31, color: '#778da9', hi: '#b8c9de', dark: '#415a77', earIn: '#e5989b', pts: 160 },
  { name: '치즈태비',   r: 36, color: '#f79d3e', hi: '#ffd49e', dark: '#b55d0c', earIn: '#ff9ebb', pts: 280 },
  { name: '샴냥',       r: 41, color: '#f2e8cf', hi: '#ffffff', dark: '#bba982', earIn: '#6b4c3b', pts: 470 },
  { name: '페르시안',   r: 46, color: '#e2d4f0', hi: '#ffffff', dark: '#9e84ba', earIn: '#ffb3d1', pts: 780 },
  { name: '메인쿤',     r: 52, color: '#c97a40', hi: '#f2b885', dark: '#733a12', earIn: '#ff9ebb', pts: 1300 },
  { name: '사자냥',     r: 58, color: '#f5b818', hi: '#fff1a8', dark: '#9e6200', earIn: '#ffb3c6', pts: 2200 },
  { name: '우주대왕냥', r: 65, color: '#7c4dff', hi: '#a8fbff', dark: '#2a0f6b', earIn: '#fde047', pts: 4500 },
];

export const NEKO_MODES = [
  { id: 'classic', label: '클래식',     tagline: '11단계 물리 합성 · 3가지 테마 스킨 실시간 전환',  gravityScale: 1.0,  restitution: 0.24, maxDropTier: 4 },
  { id: 'catnip',  label: '피버 러시',  tagline: '피버 게이지 고속 충전 · 발동 시 점수 ×2.5 폭발',   gravityScale: 1.0,  restitution: 0.28, feverMode: true, maxDropTier: 4 },
  { id: 'bomb',    label: '폭탄 러시',  tagline: '7드롭마다 폭탄 투하 · 주변 작은 오브 폭발 정리',   gravityScale: 1.05, restitution: 0.25, minDropTier: 1, maxDropTier: 5, bombEvery: 7 },
  { id: 'zerog',   label: '저중력 우주', tagline: '0.32G 우주 공간 · 둥실둥실 고탄성 물리 곡예',     gravityScale: 0.32, restitution: 0.58, maxDropTier: 4 },
  { id: 'daily',   label: '오늘의 시드', tagline: '전 세계 동일 드롭 순서 · 오늘의 공식 챌린지',     gravityScale: 1.0,  restitution: 0.24, maxDropTier: 4, isDaily: true },
];

function drawCatCafeBackdrop(ctx, m, mode, time, feverOn) {
  const isSpace = mode.id === 'zerog';
  const bg = ctx.createLinearGradient(0, 0, 0, m.h);
  if (isSpace) {
    bg.addColorStop(0, '#130c29');
    bg.addColorStop(0.55, '#1d1240');
    bg.addColorStop(1, '#0b081a');
  } else {
    bg.addColorStop(0, feverOn ? '#2e1633' : '#22162b');
    bg.addColorStop(0.6, '#181022');
    bg.addColorStop(1, '#0f0a16');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, m.w, m.h);

  if (isSpace) {
    ctx.fillStyle = '#f5d0fe';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 71) % (m.w - 20)) + 10;
      const sy = ((i * 47) % (m.floorY - 20)) + 10;
      ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.8 + i));
      ctx.beginPath(); ctx.arc(sx, sy, (i % 3) * 0.55 + 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Cozy vertical cat-cafe stripes
    for (let x = m.wallL; x < m.wallR; x += 28) {
      ctx.fillStyle = ((x / 28) | 0) % 2 === 0 ? 'rgba(255, 175, 214, 0.032)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, m.dangerY, 28, m.floorY - m.dangerY);
    }

    // Moonlit arched cafe window silhouette in upper center
    ctx.save();
    const wx = m.w / 2;
    const wy = m.dangerY + 86;
    ctx.fillStyle = 'rgba(196, 181, 253, 0.055)';
    ctx.beginPath();
    ctx.arc(wx, wy, 56, Math.PI, 0);
    ctx.lineTo(wx + 56, wy + 52);
    ctx.lineTo(wx - 56, wy + 52);
    ctx.closePath();
    ctx.fill();

    // Soft crescent moon inside window
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.arc(wx + 16, wy - 16, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1226';
    ctx.beginPath();
    ctx.arc(wx + 23, wy - 20, 14, 0, Math.PI * 2);
    ctx.fill();

    // Subtle paw-print watermark
    ctx.fillStyle = feverOn ? 'rgba(253, 224, 71, 0.08)' : 'rgba(255, 155, 196, 0.045)';
    const px = m.w / 2;
    const py = m.floorY - 76;
    ctx.beginPath(); ctx.ellipse(px, py, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    for (const [ox, oy] of [[-18, -16], [-6, -24], [6, -24], [18, -16]]) {
      ctx.beginPath(); ctx.arc(px + ox, py + oy, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Catnip / Fever floating sparkles
  if (feverOn || mode.id === 'catnip') {
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const fx = m.wallL + 16 + ((i * 63 + time * 14) % (m.wallR - m.wallL - 32));
      const fy = m.dangerY + 18 + ((i * 51 + Math.cos(time * 2 + i) * 18) % (m.floorY - m.dangerY - 36));
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#ff9bc4';
      ctx.globalAlpha = feverOn ? 0.45 : 0.16;
      ctx.beginPath(); ctx.arc(fx, fy, feverOn ? 2.4 : 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
  ctx.fillRect(m.wallL, m.dangerY, m.wallR - m.wallL, m.floorY - m.dangerY);
}

function drawCatCafeForeground(ctx, m, mode, time, feverOn) {
  ctx.save();
  // Apothecary glass jar specular highlights
  const gloss = ctx.createLinearGradient(m.wallL, m.dangerY, m.wallL + 36, m.floorY);
  gloss.addColorStop(0, 'rgba(255, 225, 245, 0.08)');
  gloss.addColorStop(1, 'rgba(255, 225, 245, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(m.wallL + 3, m.dangerY + 2, 22, m.floorY - m.dangerY - 6);

  // Curved pastel glass jar outline
  ctx.strokeStyle = feverOn
    ? '#fde047'
    : mode.id === 'zerog'
    ? 'rgba(192, 132, 252, 0.65)'
    : 'rgba(255, 179, 214, 0.56)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(m.wallL - 1, m.dangerY);
  ctx.lineTo(m.wallL - 1, m.floorY - 8);
  ctx.quadraticCurveTo(m.wallL - 1, m.floorY + 2, m.wallL + 10, m.floorY + 2);
  ctx.lineTo(m.wallR - 10, m.floorY + 2);
  ctx.quadraticCurveTo(m.wallR + 1, m.floorY + 2, m.wallR + 1, m.floorY - 8);
  ctx.lineTo(m.wallR + 1, m.dangerY);
  ctx.stroke();

  // Plush cream cushion trim at the bottom of the cat jar
  const cushion = ctx.createLinearGradient(0, m.floorY, 0, m.floorY + 7);
  cushion.addColorStop(0, '#fbcfe8');
  cushion.addColorStop(1, '#9d4edd');
  ctx.fillStyle = cushion;
  ctx.beginPath();
  ctx.roundRect(m.wallL + 4, m.floorY, m.wallR - m.wallL - 8, 6, 3);
  ctx.fill();
  ctx.restore();
}

function drawCatFace(ctx, r, tier, mood, blink) {
  const isDarkCoat = tier === 2 || tier === 10;
  const ink = isDarkCoat ? '#f8fafc' : '#261a24';
  const eyeX = r * 0.28;
  const eyeY = -r * 0.04;
  const eyeR = Math.max(1.6, r * 0.095);

  ctx.fillStyle = 'rgba(255, 110, 150, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-eyeX * 1.35, eyeY + r * 0.16, eyeR * 1.4, eyeR * 0.8, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX * 1.35, eyeY + r * 0.16, eyeR * 1.4, eyeR * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isDarkCoat ? 'rgba(255,255,255,0.45)' : 'rgba(40,25,35,0.4)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * r * 0.45, eyeY + r * 0.08); ctx.lineTo(s * r * 0.82, eyeY + r * 0.02);
    ctx.moveTo(s * r * 0.45, eyeY + r * 0.18); ctx.lineTo(s * r * 0.82, eyeY + r * 0.24);
    ctx.stroke();
  }

  ctx.strokeStyle = ink;
  ctx.fillStyle = tier === 4 ? '#34d399' : tier === 10 ? '#fde047' : ink;
  ctx.lineWidth = Math.max(1.3, r * 0.055);
  ctx.lineCap = 'round';

  if (mood === 'bump') {
    ctx.beginPath();
    ctx.moveTo(-eyeX - eyeR, eyeY - eyeR); ctx.lineTo(-eyeX + eyeR * 0.5, eyeY); ctx.lineTo(-eyeX - eyeR, eyeY + eyeR);
    ctx.moveTo(eyeX + eyeR, eyeY - eyeR); ctx.lineTo(eyeX - eyeR * 0.5, eyeY); ctx.lineTo(eyeX + eyeR, eyeY + eyeR);
    ctx.stroke();
  } else if (mood === 'happy' || blink) {
    ctx.beginPath(); ctx.arc(-eyeX, eyeY + eyeR * 0.3, eyeR * 1.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(eyeX, eyeY + eyeR * 0.3, eyeR * 1.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eyeX - eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.36, 0, Math.PI * 2);
    ctx.arc(eyeX - eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ff85a2';
  ctx.beginPath();
  ctx.arc(0, eyeY + r * 0.09, Math.max(1.2, r * 0.05), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.2, r * 0.048);
  if (mood === 'drop') {
    ctx.fillStyle = '#ff85a2';
    ctx.beginPath(); ctx.arc(0, eyeY + r * 0.22, eyeR * 0.8, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-r * 0.08, eyeY + r * 0.16, r * 0.08, 0, Math.PI);
    ctx.arc(r * 0.08, eyeY + r * 0.16, r * 0.08, 0, Math.PI);
    ctx.stroke();
  }
}

function drawCat(ctx, x, y, r, tier, opts) {
  const spec = CAT_TIERS[tier];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot || 0);
  ctx.scale(opts.sx || 1, opts.sy || 1);

  if (tier === 9) {
    ctx.fillStyle = '#d97706';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Seamless gradient-shaded cat ears with rounded organic tips
  for (const s of [-1, 1]) {
    const earGrad = ctx.createLinearGradient(s * r * 0.5, -r * 1.1, s * r * 0.5, -r * 0.35);
    earGrad.addColorStop(0, tier === 6 ? '#6b4c3b' : spec.hi);
    earGrad.addColorStop(0.55, tier === 6 ? '#5c4033' : spec.color);
    earGrad.addColorStop(1, tier === 6 ? '#3d281e' : spec.dark);
    ctx.fillStyle = earGrad;
    ctx.beginPath();
    ctx.moveTo(s * r * 0.22, -r * 0.78);
    ctx.quadraticCurveTo(s * r * 0.78, -r * 1.18, s * r * 0.86, -r * 0.94);
    ctx.quadraticCurveTo(s * r * 0.92, -r * 0.58, s * r * 0.84, -r * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = spec.earIn;
    ctx.beginPath();
    ctx.moveTo(s * r * 0.38, -r * 0.74);
    ctx.quadraticCurveTo(s * r * 0.7, -r * 0.98, s * r * 0.74, -r * 0.82);
    ctx.lineTo(s * r * 0.74, -r * 0.48);
    ctx.closePath();
    ctx.fill();
  }

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
  grad.addColorStop(0, spec.hi);
  grad.addColorStop(0.58, spec.color);
  grad.addColorStop(1, spec.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim highlight
  ctx.strokeStyle = 'rgba(255, 225, 245, 0.28)';
  ctx.lineWidth = Math.max(1.2, r * 0.055);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0.15 * Math.PI, 0.55 * Math.PI);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  if (tier === 2) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.ellipse(0, r * 0.56, r * 0.65, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
  } else if (tier === 3) {
    ctx.fillStyle = '#f79d3e';
    ctx.beginPath(); ctx.arc(-r * 0.62, -r * 0.48, r * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(r * 0.68, -r * 0.36, r * 0.42, 0, Math.PI * 2); ctx.fill();
  } else if (tier === 0 || tier === 5 || tier === 8) {
    ctx.strokeStyle = 'rgba(120, 50, 10, 0.42)';
    ctx.lineWidth = Math.max(1.8, r * 0.08);
    for (const ox of [-0.18, 0, 0.18]) {
      ctx.beginPath(); ctx.moveTo(ox * r, -r); ctx.lineTo(ox * r, -r * 0.55); ctx.stroke();
    }
  } else if (tier === 6) {
    ctx.fillStyle = 'rgba(92, 64, 51, 0.48)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.52, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  } else if (tier === 10) {
    ctx.fillStyle = '#fde047';
    for (const [sx, sy] of [[-0.5, -0.5], [0.55, -0.4], [-0.45, 0.5], [0.5, 0.45]]) {
      ctx.beginPath(); ctx.arc(sx * r, sy * r, r * 0.06, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  if (tier === 10) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.88);
    ctx.lineTo(-r * 0.26, -r * 1.24);
    ctx.lineTo(-r * 0.08, -r * 1.02);
    ctx.lineTo(0, -r * 1.32);
    ctx.lineTo(r * 0.08, -r * 1.02);
    ctx.lineTo(r * 0.26, -r * 1.24);
    ctx.lineTo(r * 0.34, -r * 0.88);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  if (!opts.mini && r >= 12) {
    drawCatFace(ctx, r, tier, opts.mood, opts.blink);
  }
  ctx.restore();
}

export const MERGE_SKINS = [
  {
    id: 'cat',
    label: '고양이 카페',
    tiers: CAT_TIERS,
    drawItem: drawCat,
    drawBackdrop: drawCatCafeBackdrop,
    drawForeground: drawCatCafeForeground,
    bgTop: '#22162b',
    bgBottom: '#0f0a16',
    wallColor: 'rgba(255, 179, 214, 0.5)',
    accentColor: '#ff9bc4',
  },
  {
    id: 'fruit',
    label: '과일 과수원',
    tiers: FRUIT_TIERS,
    drawItem: drawFruit,
    drawBackdrop: drawOrchardBackdrop,
    drawForeground: drawOrchardForeground,
    bgTop: '#241911',
    bgBottom: '#100a07',
    wallColor: 'rgba(245, 198, 130, 0.5)',
    accentColor: '#80ed99',
  },
  {
    id: 'crystal',
    label: '크리스탈 성소',
    tiers: CRYSTAL_TIERS,
    drawItem: drawCrystal,
    drawBackdrop: drawCrystalBackdrop,
    drawForeground: drawCrystalForeground,
    bgTop: '#110d24',
    bgBottom: '#070a14',
    wallColor: 'rgba(167, 139, 250, 0.58)',
    accentColor: '#a78bfa',
  },
];

export class NekoMergeGame extends PhysicsMergeGameBase {
  constructor(deps) {
    super(
      {
        gameId: 'neko',
        title: 'NEKO MERGE',
        modes: NEKO_MODES,
        skins: MERGE_SKINS,
        tiers: CAT_TIERS,
        drawItem: drawCat,
        drawBackdrop: drawCatCafeBackdrop,
        drawForeground: drawCatCafeForeground,
        bgTop: '#22162b',
        bgBottom: '#0f0a16',
        wallColor: 'rgba(255, 179, 214, 0.5)',
        accentColor: '#ff9bc4',
      },
      deps
    );
  }
}
