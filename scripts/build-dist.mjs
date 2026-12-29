/**
 * Zero-dependency Production Build Packager (`npm run build` / `--standalone=melon|neko|blast`)
 * Copies only clean production runtime files into `dist/` (or `dist-<game>/`) ready for:
 *  - Cloudflare Pages / Netlify / Vercel / GitHub Pages
 *  - itch.io HTML5 ZIP upload
 *  - Capacitor (`webDir: "dist"`) Android (.aab) & iOS (.ipa) bundling
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const STANDALONE_PROFILES = {
  melon: {
    outDir: 'dist-melon',
    gameId: 'suika',
    name: 'MELON DROP — 11단계 과일 머지 (5모드)',
    shortName: 'MELON DROP',
    description: '11단계 과일 물리 합성 · 5가지 전용 모드 · 오늘의 시드 & 구출 도전장',
  },
  neko: {
    outDir: 'dist-neko',
    gameId: 'neko',
    name: 'NEKO MERGE — 11단계 고양이 머지 (5모드)',
    shortName: 'NEKO MERGE',
    description: '11단계 고양이 물리 합성 · 캣닢 피버 ×2.5 · 우주 둥둥냥 · 구출 도전장',
  },
  blast: {
    outDir: 'dist-blast',
    gameId: 'blast',
    name: 'PRISM BLAST — 유물 로그라이크 블록 퍼즐',
    shortName: 'PRISM BLAST',
    description: '16종 유물 × 6대 시너지 · 능동 보스 4종 · 프리즘 바자 블록 퍼즐',
  },
};

const standaloneArg = process.argv.find((a) => a.startsWith('--standalone='));
const standaloneKey = standaloneArg ? standaloneArg.split('=')[1].trim().toLowerCase() : null;
const profile = standaloneKey ? STANDALONE_PROFILES[standaloneKey] : null;
if (standaloneKey && !profile) {
  console.error(`Unknown --standalone target "${standaloneKey}". Use: melon, neko, or blast.`);
  process.exit(1);
}

const DIST = path.join(ROOT, profile ? profile.outDir : 'dist');

const COPY_FILES = [
  'index.html',
  'privacy.html',
  'manifest.webmanifest',
  'sw.js',
  'ads.txt',
  'robots.txt',
];

const COPY_DIRS = ['src', 'styles', 'assets'];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry.startsWith('.') || entry.startsWith('_')) continue;
      // Exclude store marketing screenshots from web/PWA runtime bundle (saves ~2 MB)
      if (entry === 'screenshots' && path.basename(src) === 'assets') continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function countFiles(dir) {
  let total = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(dir)) {
    const p = path.join(dir, entry);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      const sub = countFiles(p);
      total += sub.total;
      bytes += sub.bytes;
    } else {
      total += 1;
      bytes += st.size;
    }
  }
  return { total, bytes };
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const file of COPY_FILES) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
  }
}

for (const dir of COPY_DIRS) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    copyRecursive(src, path.join(DIST, dir));
  }
}

// Explicitly copy `.well-known/assetlinks.json` for Google Play TWA verification
const wellKnownSrc = path.join(ROOT, '.well-known', 'assetlinks.json');
if (fs.existsSync(wellKnownSrc)) {
  fs.mkdirSync(path.join(DIST, '.well-known'), { recursive: true });
  fs.copyFileSync(wellKnownSrc, path.join(DIST, '.well-known', 'assetlinks.json'));
}

// Prevent GitHub Pages Jekyll from ignoring `.well-known/` or underscore files
fs.writeFileSync(path.join(DIST, '.nojekyll'), '');

if (profile) {
  // Tailor index.html for dedicated single-game standalone app
  const htmlPath = path.join(DIST, 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');
  html = html.replace('<html lang="ko" data-theme="neon">', `<html lang="ko" data-theme="neon" data-standalone="${profile.gameId}">`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${profile.name}</title>`);
  fs.writeFileSync(htmlPath, html, 'utf8');

  // Tailor manifest.webmanifest for standalone store app identity
  const manPath = path.join(DIST, 'manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(manPath, 'utf8'));
  manifest.name = profile.name;
  manifest.short_name = profile.shortName;
  manifest.description = profile.description;
  manifest.start_url = `./index.html?game=${profile.gameId}`;
  manifest.shortcuts = [];
  fs.writeFileSync(manPath, JSON.stringify(manifest, null, 2), 'utf8');
}

const summary = countFiles(DIST);
const kb = (summary.bytes / 1024).toFixed(1);
console.log(`${profile ? `${profile.shortName} ${profile.outDir}/` : 'PRISM ARCADE dist/'} build complete: ${summary.total} files (${kb} KB)`);
