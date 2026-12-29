/**
 * PRISM ARCADE — Automated 5-Gate Continuous QA Suite (`npm run qa` / `npm run qa:watch`)
 *  Gate 1: All JS/MJS syntax (`node --check`) + static security redflags
 *  Gate 2: JSON & PWA Manifest icon-file integrity
 *  Gate 3: Store Trademark / IP Safety Scanner (zero third-party UI leaks)
 *  Gate 4: Full Node Unit Test Suite (`tests/*.test.mjs`)
 *  Gate 5: Production `dist/` build & store asset completeness (< 2.5 MB budget)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WATCH_MODE = process.argv.includes('--watch');

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    if (entry === 'dist' || entry.startsWith('dist-') || entry === 'node_modules' || entry.startsWith('.')) continue;
    const p = path.join(dir, entry);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, exts, out);
    else if (exts.includes(path.extname(entry).toLowerCase())) out.push(p);
  }
  return out;
}

function runSuite() {
  const started = Date.now();
  const failures = [];
  const warnings = [];

  // GATE 1: Syntax & Static Security
  const jsFiles = walk(ROOT, ['.js', '.mjs']);
  for (const f of jsFiles) {
    try {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    } catch (err) {
      failures.push(`[SYNTAX] ${path.relative(ROOT, f)}: ${err.stderr?.toString().trim() || err.message}`);
    }
    const text = fs.readFileSync(f, 'utf8');
    const depRe = new RegExp('\\b' + 'unesc' + 'ape\\s*\\(');
    if (depRe.test(text)) {
      failures.push(`[DEPRECATED] ${path.relative(ROOT, f)} uses deprecated unescape API`);
    }
  }

  // GATE 2: JSON & PWA Manifest Integrity
  for (const jf of ['manifest.webmanifest', 'capacitor.config.json', 'package.json']) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(ROOT, jf), 'utf8'));
      if (jf === 'manifest.webmanifest') {
        for (const ic of data.icons || []) {
          const icPath = path.resolve(ROOT, ic.src);
          if (!fs.existsSync(icPath)) {
            failures.push(`[MANIFEST] Missing icon file: ${ic.src}`);
          }
        }
      }
    } catch (err) {
      failures.push(`[JSON] Invalid ${jf}: ${err.message}`);
    }
  }

  // GATE 3: Store Trademark / IP Safety Scanner (all runtime source files)
  const ipScanFiles = [
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'privacy.html'),
    path.join(ROOT, 'manifest.webmanifest'),
    path.join(ROOT, 'package.json'),
    path.join(ROOT, 'styles', 'main.css'),
    ...walk(path.join(ROOT, 'src'), ['.js']),
  ].filter((f) => fs.existsSync(f));

  const bannedUiPatterns = [
    { re: /SUIKA GAME/i, label: 'SUIKA GAME' },
    { re: /수박게임/, label: '수박게임' },
    { re: /발라트로/, label: '발라트로' },
    { re: /\bBalatro\b/i, label: 'Balatro' },
    { re: /\bPoki\b/i, label: 'Poki' },
    { re: /Apple-Arcade/i, label: 'Apple-Arcade' },
  ];
  for (const f of ipScanFiles) {
    const text = fs.readFileSync(f, 'utf8');
    for (const { re, label } of bannedUiPatterns) {
      if (re.test(text)) {
        failures.push(`[IP-SAFE] Found third-party mark "${label}" in ${path.relative(ROOT, f)}`);
      }
    }
  }

  // GATE 3B: Legal & Ad Policy Compliance (Privacy Policy + UMP Consent + G-rated AdMob)
  const privacyText = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  const adMgrText = fs.readFileSync(path.join(ROOT, 'src', 'meta', 'adManager.js'), 'utf8');
  if (!privacyText.includes('GDPR') || !privacyText.includes('CCPA') || !privacyText.includes('개인정보보호법')) {
    failures.push('[LEGAL] privacy.html missing required GDPR/CCPA/PIPA clauses');
  }
  if (!adMgrText.includes('requestConsentInfo') || !adMgrText.includes('showPrivacyOptionsForm') || !adMgrText.includes('maxAdContentRating')) {
    failures.push('[LEGAL] adManager.js missing UMP consent or G-rated ad filtering');
  }

  // GATE 4: Unit Tests
  try {
    const testFiles = walk(path.join(ROOT, 'tests'), ['.mjs']);
    execFileSync(process.execPath, ['--test', ...testFiles], { cwd: ROOT, stdio: 'pipe' });
  } catch (err) {
    failures.push(`[TESTS] Unit tests failed:\n${err.stdout?.toString() || err.stderr?.toString()}`);
  }

  // GATE 5: Production dist/ Build & Asset Completeness
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-dist.mjs')], { cwd: ROOT, stdio: 'pipe' });
    const requiredDist = [
      'index.html',
      'privacy.html',
      'manifest.webmanifest',
      'sw.js',
      'ads.txt',
      'robots.txt',
      'assets/icon-180.png',
      'assets/icon-192.png',
      'assets/icon-512.png',
      'assets/icon-maskable-512.png',
      'assets/og-cover.png',
      'assets/feature-graphic-1024x500.png',
    ];
    for (const rel of requiredDist) {
      const full = path.join(ROOT, 'dist', rel);
      if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
        failures.push(`[DIST] Missing or empty production file: dist/${rel}`);
      }
    }
    const distFiles = walk(path.join(ROOT, 'dist'), ['.html', '.js', '.mjs', '.css', '.png', '.svg', '.json', '.webmanifest', '.txt']);
    const totalBytes = distFiles.reduce((acc, f) => acc + fs.statSync(f).size, 0);
    if (totalBytes > 2.5 * 1024 * 1024) {
      warnings.push(`[BUDGET] dist/ size ${(totalBytes / 1024 / 1024).toFixed(2)} MB exceeds 2.5 MB target`);
    }
  } catch (err) {
    failures.push(`[BUILD] dist/ build failed: ${err.message}`);
  }

  const ms = Date.now() - started;
  const ts = new Date().toLocaleTimeString('ko-KR', { hour12: false });
  if (failures.length === 0) {
    console.log(`[${ts}] ✅ QA ALL GREEN (${jsFiles.length} JS checked, 5/5 gates PASS, ${ms}ms)`);
    if (warnings.length) warnings.forEach((w) => console.log(`  ⚠️ ${w}`));
    return true;
  } else {
    console.error(`[${ts}] ❌ QA FAILED (${failures.length} issue(s), ${ms}ms):`);
    failures.forEach((e) => console.error(`  - ${e}`));
    return false;
  }
}

const ok = runSuite();
if (!WATCH_MODE) {
  process.exit(ok ? 0 : 1);
}

console.log('👀 Continuous QA Watchdog active (checking every 2s for edits, Ctrl+C to stop)...');
let lastSig = '';
function getSignature() {
  const files = walk(ROOT, ['.js', '.mjs', '.html', '.css', '.json', '.webmanifest']);
  return files.map((f) => `${f}:${fs.statSync(f).mtimeMs}`).join('|');
}
lastSig = getSignature();
setInterval(() => {
  const sig = getSignature();
  if (sig !== lastSig) {
    lastSig = sig;
    runSuite();
  }
}, 2000);
