/**
 * MELON DROP v7.1 — 11-Tier Sunlit Orchard Fruit Merge · 5 Dedicated Modes
 * Includes Sunlit Orchard Crate & Orbital Space Greenhouse illustrated dioramas!
 */

import { PhysicsMergeGameBase } from './suikaEngine.js';

export const FRUIT_TIERS = [
  { name: '체리',     r: 13, color: '#ef233c', hi: '#ff8fa3', dark: '#8d0801', pts: 10 },
  { name: '딸기',     r: 17, color: '#ff4d6d', hi: '#ffb3c1', dark: '#a4133c', pts: 22 },
  { name: '포도',     r: 22, color: '#8338ec', hi: '#c79bff', dark: '#480ca8', pts: 45 },
  { name: '한라봉',   r: 26, color: '#fb8500', hi: '#ffd166', dark: '#b55400', pts: 85 },
  { name: '감',       r: 31, color: '#f77f00', hi: '#fcbf49', dark: '#a34800', pts: 150 },
  { name: '사과',     r: 36, color: '#e63946', hi: '#ff9b9b', dark: '#8c141d', pts: 260 },
  { name: '배',       r: 41, color: '#d4e157', hi: '#f4ff9c', dark: '#829c14', pts: 440 },
  { name: '복숭아',   r: 46, color: '#ff9ebb', hi: '#ffe0eb', dark: '#d65a84', pts: 720 },
  { name: '파인애플', r: 52, color: '#ffb703', hi: '#fff1a8', dark: '#b37400', pts: 1200 },
  { name: '멜론',     r: 58, color: '#80ed99', hi: '#d8ffe0', dark: '#2d9348', pts: 2100 },
  { name: '수박',     r: 65, color: '#2b9348', hi: '#80ed99', dark: '#0b4f21', pts: 4000 },
];

export const SUIKA_MODES = [
  { id: 'classic', label: '클래식',     tagline: '정통 11단계 과일 진화 · 최종 수박 도전',       gravityScale: 1.0,  restitution: 0.22, maxDropTier: 4 },
  { id: 'speed60', label: '60초 스피드', tagline: '제한 60초 · 중형 이상 합성 시 +1~2.5초 보너스', gravityScale: 1.16, restitution: 0.20, timeLimit: 60, dropCooldown: 0.16, maxDropTier: 4 },
  { id: 'lowg',    label: '저중력 우주', tagline: '0.36G 우주 온실 · 둥둥 반발 물리 곡예',         gravityScale: 0.36, restitution: 0.56, maxDropTier: 4 },
  { id: 'bomb',    label: '폭탄 러시',   tagline: '7드롭마다 폭탄 투하 · 주변 작은 과일 폭발 정리', gravityScale: 1.05, restitution: 0.25, minDropTier: 1, maxDropTier: 5, bombEvery: 7 },
  { id: 'daily',   label: '오늘의 시드', tagline: '전 세계 동일 과일 순서 · 하루 1회 공식 시드',    gravityScale: 1.0,  restitution: 0.22, maxDropTier: 4, isDaily: true },
];

export function drawOrchardBackdrop(ctx, m, mode, time, feverOn) {
  const isSpace = mode.id === 'lowg';
  const bg = ctx.createLinearGradient(0, 0, 0, m.h);
  if (isSpace) {
    bg.addColorStop(0, '#0a1426');
    bg.addColorStop(0.6, '#0d1d33');
    bg.addColorStop(1, '#070e1c');
  } else {
    bg.addColorStop(0, feverOn ? '#2c1e0e' : '#241911');
    bg.addColorStop(0.55, '#19110c');
    bg.addColorStop(1, '#100a07');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, m.w, m.h);

  if (isSpace) {
    // Twinkling orbital starfield + faint zero-G grid arcs
    ctx.fillStyle = '#a5f3fc';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 79) % (m.w - 20)) + 10;
      const sy = ((i * 53) % (m.floorY - 20)) + 10;
      const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.5 + i));
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) * 0.55 + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(86, 232, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(m.w / 2, m.floorY, m.w * 0.52, Math.PI, 0);
    ctx.arc(m.w / 2, m.floorY, m.w * 0.34, Math.PI, 0);
    ctx.stroke();
  } else {
    // Sunlit wooden orchard vertical slats + warm diagonal sunbeams
    ctx.save();
    for (let x = m.wallL; x < m.wallR; x += 42) {
      ctx.fillStyle = ((x / 42) | 0) % 2 === 0 ? 'rgba(255, 198, 128, 0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, m.dangerY, 42, m.floorY - m.dangerY);
      ctx.strokeStyle = 'rgba(255, 190, 120, 0.045)';
      ctx.beginPath(); ctx.moveTo(x, m.dangerY); ctx.lineTo(x, m.floorY); ctx.stroke();
    }
    // Warm sunlit shafts
    const ray = ctx.createLinearGradient(m.wallL, m.dangerY, m.wallR, m.floorY);
    ray.addColorStop(0, feverOn ? 'rgba(253, 224, 71, 0.14)' : 'rgba(255, 214, 138, 0.08)');
    ray.addColorStop(0.45, 'rgba(255, 214, 138, 0.015)');
    ray.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(m.wallL, m.dangerY);
    ctx.lineTo(m.wallL + (m.wallR - m.wallL) * 0.55, m.dangerY);
    ctx.lineTo(m.wallR, m.floorY);
    ctx.lineTo(m.wallL + (m.wallR - m.wallL) * 0.25, m.floorY);
    ctx.closePath();
    ctx.fill();

    // Floating sunlit pollen motes
    ctx.fillStyle = feverOn ? '#fde047' : '#ffdf9e';
    for (let i = 0; i < 12; i++) {
      const mx = m.wallL + 16 + ((i * 57 + time * (8 + (i % 3) * 4)) % (m.wallR - m.wallL - 32));
      const my = m.dangerY + 20 + ((i * 43 + Math.sin(time + i) * 14) % (m.floorY - m.dangerY - 40));
      ctx.globalAlpha = 0.16 + 0.14 * Math.sin(time * 2 + i);
      ctx.beginPath(); ctx.arc(mx, my, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Soft interior glass crate shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fillRect(m.wallL, m.dangerY, m.wallR - m.wallL, m.floorY - m.dangerY);
}

export function drawOrchardForeground(ctx, m, mode, time, feverOn) {
  const isSpace = mode.id === 'lowg';
  const railW = 5;
  ctx.save();

  // Translucent front glass specular reflection streaks
  const streak = ctx.createLinearGradient(m.wallL, m.dangerY, m.wallL + 42, m.floorY);
  streak.addColorStop(0, 'rgba(255, 255, 255, 0.065)');
  streak.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(m.wallL + 3, m.dangerY + 2, 24, m.floorY - m.dangerY - 6);

  // Sculpted chamfered wooden rails (or orbital cyan alloy rails in space)
  const railGrad = ctx.createLinearGradient(0, m.dangerY, 0, m.floorY);
  if (isSpace) {
    railGrad.addColorStop(0, '#56e8ff');
    railGrad.addColorStop(1, '#1d4ed8');
  } else if (feverOn) {
    railGrad.addColorStop(0, '#fde047');
    railGrad.addColorStop(1, '#d97706');
  } else {
    railGrad.addColorStop(0, '#d49a57');
    railGrad.addColorStop(0.5, '#a66b32');
    railGrad.addColorStop(1, '#6b3e17');
  }

  ctx.fillStyle = railGrad;
  // Left rail, Right rail, Bottom heavy plank
  ctx.beginPath(); ctx.roundRect(m.wallL - railW, m.dangerY, railW, m.floorY - m.dangerY + 6, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(m.wallR, m.dangerY, railW, m.floorY - m.dangerY + 6, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(m.wallL - railW, m.floorY, m.wallR - m.wallL + railW * 2, 7, 3); ctx.fill();

  // Brass corner rivets
  ctx.fillStyle = isSpace ? '#a5f3fc' : '#fde68a';
  for (const [rx, ry] of [
    [m.wallL - 2.5, m.dangerY + 8],
    [m.wallR + 2.5, m.dangerY + 8],
    [m.wallL - 2.5, m.floorY + 3.5],
    [m.wallR + 2.5, m.floorY + 3.5],
  ]) {
    ctx.beginPath(); ctx.arc(rx, ry, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCuteFace(ctx, r, mood, blink) {
  const eyeX = r * 0.28;
  const eyeY = -r * 0.04;
  const eyeR = Math.max(1.6, r * 0.095);

  ctx.fillStyle = 'rgba(255, 95, 130, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-eyeX * 1.28, eyeY + r * 0.16, eyeR * 1.4, eyeR * 0.85, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeX * 1.28, eyeY + r * 0.16, eyeR * 1.4, eyeR * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#241418';
  ctx.fillStyle = '#241418';
  ctx.lineWidth = Math.max(1.3, r * 0.055);
  ctx.lineCap = 'round';

  if (mood === 'bump') {
    ctx.beginPath();
    ctx.moveTo(-eyeX - eyeR, eyeY - eyeR); ctx.lineTo(-eyeX + eyeR * 0.6, eyeY); ctx.lineTo(-eyeX - eyeR, eyeY + eyeR);
    ctx.moveTo(eyeX + eyeR, eyeY - eyeR); ctx.lineTo(eyeX - eyeR * 0.6, eyeY); ctx.lineTo(eyeX + eyeR, eyeY + eyeR);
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
    ctx.arc(-eyeX - eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.38, 0, Math.PI * 2);
    ctx.arc(eyeX - eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#241418';
  ctx.beginPath();
  if (mood === 'drop') {
    ctx.arc(0, eyeY + r * 0.2, eyeR * 0.85, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'happy') {
    ctx.arc(0, eyeY + r * 0.14, eyeR * 1.45, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();
  } else {
    ctx.arc(0, eyeY + r * 0.13, eyeR * 1.1, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

export function drawFruit(ctx, x, y, r, tier, opts) {
  const spec = FRUIT_TIERS[tier];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot || 0);
  ctx.scale(opts.sx || 1, opts.sy || 1);

  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.1, 0, 0, r);
  grad.addColorStop(0, spec.hi);
  grad.addColorStop(0.58, spec.color);
  grad.addColorStop(1, spec.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle bottom-right warm bounce rim light
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.28)';
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0.15 * Math.PI, 0.55 * Math.PI);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  if (tier === 1) {
    ctx.fillStyle = '#fff1a8';
    for (const [sx, sy] of [[-0.45, -0.35], [0.45, -0.35], [-0.5, 0.3], [0.5, 0.3], [0, 0.55]]) {
      ctx.beginPath(); ctx.ellipse(sx * r, sy * r, r * 0.06, r * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (tier === 8) {
    ctx.strokeStyle = 'rgba(160, 95, 0, 0.32)';
    ctx.lineWidth = 1.6;
    for (let k = -r * 1.5; k <= r * 1.5; k += r * 0.38) {
      ctx.beginPath(); ctx.moveTo(k - r, -r); ctx.lineTo(k + r, r); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k + r, -r); ctx.lineTo(k - r, r); ctx.stroke();
    }
  } else if (tier === 9) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 1.4;
    for (let k = -r; k <= r; k += r * 0.45) {
      ctx.beginPath(); ctx.arc(k, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (tier === 10) {
    ctx.strokeStyle = '#093d18';
    ctx.lineWidth = Math.max(3, r * 0.14);
    for (const off of [-0.62, -0.22, 0.22, 0.62]) {
      ctx.beginPath();
      ctx.moveTo(off * r, -r);
      ctx.quadraticCurveTo((off + 0.16) * r, 0, off * r, r);
      ctx.stroke();
    }
  }
  ctx.restore();

  if (tier === 0 || tier === 2 || tier === 5 || tier === 6) {
    ctx.strokeStyle = '#6c4f3d';
    ctx.lineWidth = Math.max(1.6, r * 0.09);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.86); ctx.quadraticCurveTo(r * 0.18, -r * 1.2, r * 0.3, -r * 1.12); ctx.stroke();
    ctx.fillStyle = '#38b000';
    ctx.beginPath(); ctx.ellipse(-r * 0.18, -r * 0.98, r * 0.22, r * 0.11, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (tier === 1 || tier === 4) {
    ctx.fillStyle = '#38b000';
    for (const a of [-0.6, 0, 0.6]) {
      ctx.beginPath(); ctx.ellipse(Math.sin(a) * r * 0.28, -r * 0.9, r * 0.2, r * 0.11, a, 0, Math.PI * 2); ctx.fill();
    }
  } else if (tier === 8) {
    ctx.fillStyle = '#2dc653';
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, -r * 0.85); ctx.lineTo(-r * 0.18, -r * 1.22); ctx.lineTo(0, -r * 0.92);
    ctx.lineTo(0, -r * 1.28); ctx.lineTo(r * 0.16, -r * 0.92); ctx.lineTo(r * 0.32, -r * 1.2); ctx.lineTo(r * 0.3, -r * 0.85);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.26, r * 0.14, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  if (!opts.mini && r >= 12) {
    drawCuteFace(ctx, r, opts.mood, opts.blink);
  }
  ctx.restore();
}

export class SuikaGame extends PhysicsMergeGameBase {
  constructor(deps) {
    super(
      {
        gameId: 'suika',
        title: 'MELON DROP',
        modes: SUIKA_MODES,
        tiers: FRUIT_TIERS,
        drawItem: drawFruit,
        drawBackdrop: drawOrchardBackdrop,
        drawForeground: drawOrchardForeground,
        bgTop: '#241911',
        bgBottom: '#100a07',
        wallColor: 'rgba(245, 198, 130, 0.5)',
        accentColor: '#80ed99',
      },
      deps
    );
  }
}
