import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DAILY_BOUNTY_CATALOG,
  TROPHY_CATALOG,
  createDefaultProfile,
  recordArcadeScore,
  getArcadeModeBest,
  getModeMasteryCount,
  getTodayDailySeedBest,
  recordSpeciesDiscovery,
  getCodexProgress,
  unlockTrophy,
  recordBountyProgress,
  claimDailyBounty,
  claimBountyJackpot,
  exportProfileCode,
  importProfileCode,
} from '../src/meta/storage.js';

import {
  encodeRescueCrate,
  decodeRescueCrate,
  parseArcadeDeepLink,
  shareOrCopy,
} from '../src/meta/shareCard.js';

test('7-game daily bounties progress, claim, and grand jackpot unlock cleanly', () => {
  assert.equal(DAILY_BOUNTY_CATALOG.length, 7);
  const p = createDefaultProfile();
  for (const d of DAILY_BOUNTY_CATALOG) {
    recordBountyProgress(p, d.id, d.target);
    const res = claimDailyBounty(p, d.id);
    assert.equal(res.ok, true);
    assert.equal(res.coins, d.coins);
  }
  const jp = claimBountyJackpot(p);
  assert.equal(jp.ok, true);
  assert.equal(jp.coins, 200);
  // Second claim must be blocked
  assert.equal(claimBountyJackpot(p).ok, false);
});

test('per-mode arcade high scores stay isolated across modes while updating game overall best', () => {
  const p = createDefaultProfile();
  assert.equal(recordArcadeScore(p, 'suika', 1200, 'classic'), true);
  assert.equal(recordArcadeScore(p, 'suika', 850, 'bomb'), true);
  assert.equal(getArcadeModeBest(p, 'suika', 'classic'), 1200);
  assert.equal(getArcadeModeBest(p, 'suika', 'bomb'), 850);
  assert.equal(p.arcadeHighScores.suika, 1200);
  // Lower score must not overwrite mode best
  assert.equal(recordArcadeScore(p, 'suika', 500, 'bomb'), false);
  assert.equal(getArcadeModeBest(p, 'suika', 'bomb'), 850);
});

test('11-tier fruit and cat species codex tracks unique discoveries accurately', () => {
  const p = createDefaultProfile();
  const r1 = recordSpeciesDiscovery(p, 'suika', 5);
  assert.equal(r1.isNew, true);
  const r2 = recordSpeciesDiscovery(p, 'suika', 5);
  assert.equal(r2.isNew, false);
  recordSpeciesDiscovery(p, 'neko', 10);
  const prog = getCodexProgress(p);
  assert.equal(prog.fruits, 2); // tier 0 default + tier 5
  assert.equal(prog.cats, 2);   // tier 0 default + tier 10
});

test('18 cross-arcade trophies unlock once and award coins + XP', () => {
  assert.equal(TROPHY_CATALOG.length, 18);
  const p = createDefaultProfile();
  const coinsBefore = p.coins;
  const t1 = unlockTrophy(p, 'suika_king');
  assert.ok(t1);
  assert.equal(p.coins >= coinsBefore + t1.coins, true);
  // Duplicate unlock returns null
  assert.equal(unlockTrophy(p, 'suika_king'), null);
});

test('rescue crate UTF-8 Base64URL encode/decode roundtrips and clamps malicious payloads', () => {
  const code = encodeRescueCrate({
    modeId: 'bomb',
    score: 2840,
    nextTiers: [1, 2, 0, -1],
    w: 360,
    h: 480,
    items: [
      { x: 180, y: 240, tier: 6, isBomb: false },
      { x: -999, y: 9999, tier: 99, isBomb: false },
    ],
  });
  assert.ok(code.length > 10);
  const decoded = decodeRescueCrate(code);
  assert.equal(decoded.modeId, 'bomb');
  assert.equal(decoded.senderScore, 2840);
  assert.equal(decoded.items.length, 2);
  // Out-of-bounds item clamped safely
  assert.equal(decoded.items[1].nx, 0.05);
  assert.equal(decoded.items[1].ny, 0.95);
  assert.equal(decoded.items[1].tier, 10);
  // Oversized payload rejected
  assert.equal(decodeRescueCrate('A'.repeat(3000)), null);
});

test('deep link parser handles melon alias, mode, seed, and rival parameters', () => {
  const parsed = parseArcadeDeepLink('?game=melon&mode=daily&seed=424242&rival=1950');
  assert.equal(parsed.game, 'melon');
  assert.equal(parsed.mode, 'daily');
  assert.equal(parsed.seed, 424242);
  assert.equal(parsed.rivalScore, 1950);
});

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __testDir = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__testDir, '..');

test('store packaging metadata (manifest, capacitor, privacy, ads.txt, PNG icons) are valid', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'manifest.webmanifest'), 'utf8'));
  const cap = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'capacitor.config.json'), 'utf8'));
  assert.equal(cap.webDir, 'dist');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png'));
  assert.ok(fs.existsSync(path.join(PROJECT_ROOT, 'privacy.html')));
  assert.ok(fs.existsSync(path.join(PROJECT_ROOT, 'ads.txt')));
  assert.ok(fs.existsSync(path.join(PROJECT_ROOT, 'assets', 'feature-graphic-1024x500.png')));
});

test('shareOrCopy uses native share when available and cleanly falls back to clipboard', async () => {
  let sharedPayload = null;
  const mockShareNav = {
    share: async (p) => { sharedPayload = p; },
  };
  const r1 = await shareOrCopy({ title: 'T', text: 'hello', url: 'https://example.com' }, mockShareNav);
  assert.equal(r1.ok, true);
  assert.equal(r1.method, 'share');
  assert.equal(sharedPayload.title, 'T');

  let copied = '';
  const mockClipNav = {
    clipboard: { writeText: async (t) => { copied = t; } },
  };
  const r2 = await shareOrCopy({ title: 'T', text: 'score 100', url: 'https://example.com' }, mockClipNav);
  assert.equal(r2.ok, true);
  assert.equal(r2.method, 'clipboard');
  assert.ok(copied.includes('https://example.com'));
});

test('serverless PA7 save backup/restore roundtrips cleanly and rejects/clamps bad codes', () => {
  const p = createDefaultProfile();
  p.coins = 777;
  p.arcadeRank = { level: 12, xp: 45 };
  recordArcadeScore(p, 'suika', 3450, 'bomb');
  recordArcadeScore(p, 'neko', 2220, 'daily', '2026-12-24');
  recordSpeciesDiscovery(p, 'neko', 9);
  unlockTrophy(p, 'suika_apple');

  const code = exportProfileCode(p);
  assert.ok(code.startsWith('PA7:'));

  const res = importProfileCode(code);
  assert.equal(res.ok, true);
  assert.equal(res.profile.arcadeRank.level, 12);
  assert.equal(getArcadeModeBest(res.profile, 'suika', 'bomb'), 3450);
  assert.equal(getTodayDailySeedBest(res.profile, 'neko', '2026-12-24'), 2220);
  assert.ok(res.profile.codex.discoveredCats.includes(9));
  assert.ok(res.profile.unlockedTrophies.includes('suika_apple'));

  // Reject bad prefix / oversized / corrupt codes
  assert.equal(importProfileCode('INVALID:123').ok, false);
  assert.equal(importProfileCode('PA7:' + 'A'.repeat(20000)).ok, false);
});

test('mode mastery star counter tracks 1000+ mastery across 5 dedicated modes', () => {
  const p = createDefaultProfile();
  const modes = ['classic', 'speed60', 'lowg', 'bomb', 'daily'];
  assert.equal(getModeMasteryCount(p, 'suika', modes), 0);
  recordArcadeScore(p, 'suika', 950, 'classic');
  recordArcadeScore(p, 'suika', 1420, 'bomb');
  recordArcadeScore(p, 'suika', 2100, 'daily');
  assert.equal(getModeMasteryCount(p, 'suika', modes), 2);
});

import { createRNG, hashStringToSeed } from '../src/engine/rng.js';

test('deterministic daily seed PRNG produces identical sequences across runs', () => {
  const s1 = hashStringToSeed('suika:daily:2026-12-24');
  const s2 = hashStringToSeed('suika:daily:2026-12-24');
  assert.equal(s1, s2);
  const r1 = createRNG(s1);
  const r2 = createRNG(s2);
  const seq1 = Array.from({ length: 20 }, () => r1.int(0, 4));
  const seq2 = Array.from({ length: 20 }, () => r2.int(0, 4));
  assert.deepEqual(seq1, seq2);
});

import { GameEngine, BOARD_SIZE } from '../src/engine/gameEngine.js';

test('GameEngine 25-move seeded stress run never produces NaN or negative score', () => {
  const eng = new GameEngine({ mode: 'classic', seed: 20261224 });
  let moves = 0;
  for (let step = 0; step < 25 && eng.status === 'playing'; step++) {
    let placed = false;
    for (let s = 0; s < eng.tray.length && !placed; s++) {
      const piece = eng.tray[s];
      if (!piece || piece.used) continue;
      for (let r = 0; r < BOARD_SIZE && !placed; r++) {
        for (let c = 0; c < BOARD_SIZE && !placed; c++) {
          if (eng.canPlace(s, r, c)) {
            const res = eng.placePiece(s, r, c);
            assert.equal(res.ok, true);
            assert.equal(Number.isFinite(eng.score) && eng.score >= 0, true);
            moves += 1;
            placed = true;
          }
        }
      }
    }
    if (!placed) break;
  }
  assert.ok(moves >= 10);
});

test('daily seed scores stay cleanly isolated per calendar date', () => {
  const p = createDefaultProfile();
  recordArcadeScore(p, 'suika', 1800, 'daily', '2026-12-24');
  recordArcadeScore(p, 'suika', 950, 'daily', '2026-12-25');
  assert.equal(getTodayDailySeedBest(p, 'suika', '2026-12-24'), 1800);
  assert.equal(getTodayDailySeedBest(p, 'suika', '2026-12-25'), 950);
  assert.equal(getTodayDailySeedBest(p, 'neko', '2026-12-24'), 0);
});

import { RELEASE_CONFIG, getReleaseReadinessReport } from '../src/meta/releaseConfig.js';
import { requestAdConsent, openPrivacyConsentOptions } from '../src/meta/adManager.js';

test('v8.2 legal compliance: release readiness detects placeholders & UMP consent lifecycle works', async () => {
  const devReport = getReleaseReadinessReport(RELEASE_CONFIG);
  assert.equal(devReport.readyForStore, false);
  assert.equal(devReport.complianceFlags.umpConsentEnabled, true);
  assert.equal(devReport.complianceFlags.maxAdContentRating, 'G');

  const prodReport = getReleaseReadinessReport({
    appName: 'MY ARCADE',
    appId: 'com.mydomain.myarcade',
    contactEmail: 'owner@mydomain.com',
    websiteUrl: 'https://mydomain.com',
    privacy: { requireUmpConsent: true, maxAdContentRating: 'G' },
    adSense: { enabled: false },
    adMob: {
      enabled: true,
      testing: false,
      androidBannerId: 'ca-app-pub-1234567890123456/1111111111',
      iosBannerId: 'ca-app-pub-1234567890123456/2222222222',
      androidRewardedId: 'ca-app-pub-1234567890123456/3333333333',
      iosRewardedId: 'ca-app-pub-1234567890123456/4444444444',
    },
  });
  assert.equal(prodReport.readyForStore, true);
  assert.equal(prodReport.pending.length, 0);

  let consentFormShown = false;
  let privacyOptionsShown = false;
  const mockAdMob = {
    requestConsentInfo: async () => ({
      status: 'REQUIRED',
      isConsentFormAvailable: true,
      canRequestAds: true,
      privacyOptionsRequirementStatus: 'REQUIRED',
    }),
    showConsentForm: async () => {
      consentFormShown = true;
      return { canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' };
    },
    showPrivacyOptionsForm: async () => {
      privacyOptionsShown = true;
    },
  };

  const state = await requestAdConsent(mockAdMob);
  assert.equal(consentFormShown, true);
  assert.equal(state.canRequestAds, true);
  assert.equal(state.privacyOptionsRequired, true);

  const optRes = await openPrivacyConsentOptions(mockAdMob);
  assert.equal(privacyOptionsShown, true);
  assert.equal(optRes.ok, true);
  assert.equal(optRes.mode, 'ump-native');
});


import { DIFFICULTY_ORDER, DIFFICULTY_PRESETS } from '../src/engine/difficulty.js';
import { recordDifficultyClear } from '../src/meta/storage.js';

test('v8.3: all 4 difficulty tiers define Melon/Neko physics rules & 7-game mastery crowns persist via PA7', () => {
  for (const id of DIFFICULTY_ORDER) {
    const suikaCfg = DIFFICULTY_PRESETS[id]?.suika;
    assert.ok(suikaCfg, `Missing suika difficulty rules for ${id}`);
    assert.ok(suikaCfg.gravMult > 0 && suikaCfg.overflowSec > 0);
  }
  assert.equal(DIFFICULTY_PRESETS.eclipse.suika.allowRevive, false);
  assert.equal(DIFFICULTY_PRESETS.eclipse.suika.wind, true);
  assert.ok(DIFFICULTY_PRESETS.eclipse.suika.overflowSec < DIFFICULTY_PRESETS.casual.suika.overflowSec);

  const p = createDefaultProfile();
  const r1 = recordDifficultyClear(p, 'suika', 'hardcore');
  const r2 = recordDifficultyClear(p, 'neko', 'eclipse');
  assert.equal(r1.upgraded, true);
  assert.equal(r1.rank, 3);
  assert.equal(r2.upgraded, true);
  assert.equal(r2.rank, 4);

  const code = exportProfileCode(p);
  const restored = importProfileCode(code);
  assert.equal(restored.ok, true);
  assert.equal(restored.profile.mastery.crowns.suika, 3);
  assert.equal(restored.profile.mastery.crowns.neko, 4);
});
