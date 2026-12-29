/**
 * PRISM ARCADE — 1-Command Google Play / Web Release Identity Configurator
 *
 * Example:
 *   npm run configure -- --email=myemail@gmail.com --appId=com.myname.prismarcade --domain=https://prism-arcade.pages.dev --sha256=AA:BB:CC:...
 *
 * Updates in sync:
 *   - src/meta/releaseConfig.js
 *   - capacitor.config.json
 *   - privacy.html (static fallback email)
 *   - .well-known/assetlinks.json (package_name + sha256_cert_fingerprints)
 *   - ads.txt (if --adpub=pub-XXXX provided)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {};
  for (const a of argv) {
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq === -1) out[a.slice(2)] = true;
    else out[a.slice(2, eq)] = a.slice(eq + 1).trim();
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (Object.keys(args).length === 0 || args.help) {
  console.log(`
Usage:
  npm run configure -- --email=you@gmail.com --appId=com.yourname.prismarcade --domain=https://your-site.pages.dev [--sha256=XX:XX:...] [--adpub=pub-1234567890123456]

Options:
  --email   Your real developer support email (shown in privacy.html & Play Console)
  --appId   Android Package Name / iOS Bundle ID (e.g. com.hansol.prismarcade)
  --domain  Your public HTTPS URL (e.g. https://prism-arcade.pages.dev)
  --sha256  SHA-256 certificate fingerprint from PWABuilder / Google Play App Signing
  --adpub   Optional Google AdSense publisher ID (pub-xxxxxxxxxxxxxxxx)
`);
  process.exit(0);
}

const changed = [];

// 1. Update src/meta/releaseConfig.js
const relPath = path.join(ROOT, 'src', 'meta', 'releaseConfig.js');
let relText = fs.readFileSync(relPath, 'utf8');
if (args.email) {
  relText = relText.replace(/contactEmail:\s*'[^']*'/, `contactEmail: '${args.email}'`);
  changed.push(`releaseConfig.js -> contactEmail = ${args.email}`);
}
if (args.appId) {
  relText = relText.replace(/appId:\s*'[^']*'/, `appId: '${args.appId}'`);
  changed.push(`releaseConfig.js -> appId = ${args.appId}`);
}
if (args.domain) {
  relText = relText.replace(/websiteUrl:\s*'[^']*'/, `websiteUrl: '${args.domain}'`);
  changed.push(`releaseConfig.js -> websiteUrl = ${args.domain}`);
}
if (args.adpub) {
  const caPub = args.adpub.startsWith('ca-') ? args.adpub : `ca-${args.adpub}`;
  relText = relText.replace(/publisherId:\s*'[^']*'/, `publisherId: '${caPub}'`);
  changed.push(`releaseConfig.js -> publisherId = ${caPub}`);
}
fs.writeFileSync(relPath, relText, 'utf8');

// 2. Update capacitor.config.json
if (args.appId) {
  const capPath = path.join(ROOT, 'capacitor.config.json');
  const cap = JSON.parse(fs.readFileSync(capPath, 'utf8'));
  cap.appId = args.appId;
  fs.writeFileSync(capPath, JSON.stringify(cap, null, 2) + '\n', 'utf8');
  changed.push(`capacitor.config.json -> appId = ${args.appId}`);
}

// 3. Update static fallback email inside privacy.html
if (args.email) {
  const privPath = path.join(ROOT, 'privacy.html');
  let priv = fs.readFileSync(privPath, 'utf8');
  priv = priv.replace(/id="legalEmailKo">[^<]*</g, `id="legalEmailKo">${args.email}<`);
  priv = priv.replace(/id="legalEmailEn">[^<]*</g, `id="legalEmailEn">${args.email}<`);
  fs.writeFileSync(privPath, priv, 'utf8');
  changed.push(`privacy.html -> email = ${args.email}`);
}

// 4. Update .well-known/assetlinks.json for Google Play TWA
if (args.appId || args.sha256) {
  const alPath = path.join(ROOT, '.well-known', 'assetlinks.json');
  const al = JSON.parse(fs.readFileSync(alPath, 'utf8'));
  if (args.appId) al[0].target.package_name = args.appId;
  if (args.sha256) al[0].target.sha256_cert_fingerprints = [args.sha256];
  fs.writeFileSync(alPath, JSON.stringify(al, null, 2) + '\n', 'utf8');
  changed.push(`.well-known/assetlinks.json -> updated`);
}

// 5. Update ads.txt
if (args.adpub) {
  const pubOnly = args.adpub.replace(/^ca-/, '');
  const adsPath = path.join(ROOT, 'ads.txt');
  fs.writeFileSync(
    adsPath,
    `# Google AdSense Authorized Digital Sellers (ads.txt)\ngoogle.com, ${pubOnly}, DIRECT, f08c47fec0942fa0\n`,
    'utf8'
  );
  changed.push(`ads.txt -> ${pubOnly}`);
}

console.log('✅ Release configuration updated:');
changed.forEach((c) => console.log(`  - ${c}`));
console.log('\nNext: run `npm run build` and `npm run preflight`!');
