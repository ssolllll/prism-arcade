/**
 * Shared Anti-Misfire Game Over Summary Card + 9:16 Live Snapshot Share Poster
 * Used by FLOW FACTORY, NOVA SURVIVOR, and ORB MERGE for full 7-game AAA parity.
 */

import { exportArcadePosterDataUrl } from '../meta/shareCard.js';

export function showMiniGameSummary({
  hostWrap,
  sound,
  gameId,
  title,
  modeLabel,
  score,
  bestScore = 0,
  highlightLabel = '-',
  chain = 1,
  accentColor = '#56e8ff',
  bgTop = '#0e1424',
  bgBottom = '#070a12',
  canvas = null,
  onRetry,
  onGoHome,
  onShowToast,
}) {
  if (!hostWrap) return;
  clearMiniGameSummary(hostWrap);

  const lockoutUntil = performance.now() + 650;
  const safeTap = (fn) => () => {
    if (performance.now() < lockoutUntil) return;
    fn?.();
  };

  let snapshotCanvas = null;
  if (canvas && canvas.width > 0 && canvas.height > 0) {
    try {
      snapshotCanvas = document.createElement('canvas');
      snapshotCanvas.width = canvas.width;
      snapshotCanvas.height = canvas.height;
      snapshotCanvas.getContext('2d').drawImage(canvas, 0, 0);
    } catch {
      snapshotCanvas = null;
    }
  }

  const isNewBest = score > 0 && score >= bestScore;
  const rankGrade =
    score >= 5000 ? 'MYTHIC'
    : score >= 2800 ? 'SS'
    : score >= 1400 ? 'S'
    : score >= 700 ? 'A'
    : score >= 300 ? 'B' : 'C';

  const overlay = document.createElement('div');
  overlay.className = 'pm-overlay mg-summary-overlay';

  const card = document.createElement('div');
  card.className = 'pm-card pm-end-card';

  const head = document.createElement('div');
  head.className = 'pm-end-head';

  const rankChip = document.createElement('span');
  rankChip.className = 'pm-rank-chip';
  rankChip.textContent = rankGrade;

  const headRight = document.createElement('div');
  const kicker = document.createElement('div');
  kicker.className = 'pm-card-kicker';
  kicker.textContent = `${title} · ${modeLabel}`;
  const scoreEl = document.createElement('h3');
  scoreEl.className = 'pm-end-score num';
  scoreEl.textContent = Math.round(score).toLocaleString();
  headRight.append(kicker, scoreEl);
  head.append(rankChip, headRight);
  card.appendChild(head);

  const sub = document.createElement('div');
  sub.className = isNewBest ? 'pm-new-best' : 'pm-delta-line';
  sub.textContent = isNewBest
    ? '★ NEW HIGH SCORE! 최고 기록 경신 ★'
    : `최고 기록: ${Math.max(score, bestScore).toLocaleString()}점`;
  card.appendChild(sub);

  const highlight = document.createElement('div');
  highlight.className = 'pm-near-miss';
  highlight.textContent = highlightLabel;
  card.appendChild(highlight);

  const actions = document.createElement('div');
  actions.className = 'pm-end-actions';

  const retryBtn = document.createElement('button');
  retryBtn.className = 'mg-action-btn accent';
  retryBtn.textContent = '다시 도전';
  retryBtn.addEventListener('click', safeTap(() => {
    sound?.playClick?.();
    clearMiniGameSummary(hostWrap);
    onRetry?.();
  }));

  const homeBtn = document.createElement('button');
  homeBtn.className = 'mg-action-btn';
  homeBtn.textContent = '아케이드 홈';
  homeBtn.addEventListener('click', safeTap(() => {
    sound?.playClick?.();
    clearMiniGameSummary(hostWrap);
    onGoHome?.();
  }));
  actions.append(retryBtn, homeBtn);
  card.appendChild(actions);

  const posterBtn = document.createElement('button');
  posterBtn.className = 'pm-share-btn';
  posterBtn.style.width = '100%';
  posterBtn.textContent = '📸 9:16 라이브 기록 포스터 저장';
  posterBtn.addEventListener('click', safeTap(() => {
    sound?.playCoin?.();
    const dataUrl = exportArcadePosterDataUrl({
      title,
      modeLabel,
      score,
      bestScore,
      maxTierName: highlightLabel,
      chain,
      accentColor,
      bgTop,
      bgBottom,
      rankGrade,
      isNewBest,
      snapshotCanvas,
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${gameId}-${Math.round(score)}.png`;
    a.click();
    onShowToast?.('9:16 기록 포스터 저장 완료!', 2300);
  }));
  card.appendChild(posterBtn);

  overlay.appendChild(card);
  hostWrap.appendChild(overlay);
}

export function clearMiniGameSummary(hostWrap) {
  hostWrap?.querySelectorAll('.mg-summary-overlay').forEach((el) => el.remove());
}
