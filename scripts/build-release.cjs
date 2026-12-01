#!/usr/bin/env node
/* Mini DJ — the ready-to-run downloads: the app + the official Node.js runtime + a double-click launcher, one zip per platform.

     node scripts/build-release.cjs [node version]     → dist/mini-dj-<platform>.zip   (default: the Node running this)

   Every runtime comes from nodejs.org and is checked against its SHASUMS256.txt before it goes in. Needs curl, tar, unzip and zip
   (the GitHub runner has them: .github/workflows/release.yml runs this on every v* tag). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist'), WORK = path.join(DIST, 'work');
const NODE = (process.argv[2] || process.version).replace(/^v?/, 'v');
const BASE = `https://nodejs.org/dist/${NODE}/`;
const APP = ['server.cjs', 'package.json', 'LICENSE', 'README.md', 'README.es.md', 'lib', 'public', 'bin'];
const TARGETS = [
  { name: 'windows-x64', archive: `node-${NODE}-win-x64.zip`, inner: `node-${NODE}-win-x64`, bin: 'node.exe', launcher: 'Mini DJ.cmd' },
  { name: 'macos-arm64', archive: `node-${NODE}-darwin-arm64.tar.gz`, inner: `node-${NODE}-darwin-arm64`, bin: 'bin/node', launcher: 'Mini DJ.command' },
  { name: 'macos-x64', archive: `node-${NODE}-darwin-x64.tar.gz`, inner: `node-${NODE}-darwin-x64`, bin: 'bin/node', launcher: 'Mini DJ.command' },
  { name: 'linux-x64', archive: `node-${NODE}-linux-x64.tar.xz`, inner: `node-${NODE}-linux-x64`, bin: 'bin/node', launcher: 'mini-dj.sh' },
];
const LAUNCHERS = {
  'Mini DJ.cmd': `@echo off\r\ntitle Mini DJ\r\ncd /d "%~dp0"\r\necho Mini DJ is starting. Keep this window open while you listen; close it to stop.\r\n"%~dp0runtime\\node.exe" server.cjs\r\nif errorlevel 1 pause\r\n`,
  'Mini DJ.command': `#!/bin/sh\n# Mini DJ — double-click to start. Keep this window open while you listen; close it to stop.\ncd "$(dirname "$0")" || exit 1\nxattr -dr com.apple.quarantine runtime 2>/dev/null\nexec ./runtime/node server.cjs\n`,
  'mini-dj.sh': `#!/bin/sh\n# Mini DJ — run ./mini-dj.sh (or double-click). Keep it running while you listen; Ctrl+C to stop.\ncd "$(dirname "$0")" || exit 1\nexec ./runtime/node server.cjs\n`,
};
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

fs.rmSync(DIST, { recursive: true, force: true }); fs.mkdirSync(WORK, { recursive: true });
sh('curl', ['-fsSL', '-o', path.join(WORK, 'SHASUMS256.txt'), BASE + 'SHASUMS256.txt']);
const sums = Object.fromEntries(fs.readFileSync(path.join(WORK, 'SHASUMS256.txt'), 'utf8').trim().split('\n').map(l => l.trim().split(/\s+/).reverse()));
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

for (const t of TARGETS) {
  console.log(`\n▶ ${t.name} (Node ${NODE})`);
  const arc = path.join(WORK, t.archive);
  sh('curl', ['-fsSL', '-o', arc, BASE + t.archive]);
  if (sha256(arc) !== sums[t.archive]) throw new Error(`checksum mismatch: ${t.archive}`);
  const x = path.join(WORK, t.name + '-x'); fs.mkdirSync(x, { recursive: true });
  if (t.archive.endsWith('.zip')) sh('unzip', ['-q', arc, `${t.inner}/${t.bin}`, `${t.inner}/LICENSE`, '-d', x]);
  else sh('tar', ['-xf', arc, '-C', x, `${t.inner}/${t.bin}`, `${t.inner}/LICENSE`]);

  const stage = path.join(WORK, t.name), app = path.join(stage, 'Mini-DJ'), rt = path.join(app, 'runtime');
  fs.mkdirSync(rt, { recursive: true });
  for (const f of APP) if (fs.existsSync(path.join(ROOT, f))) fs.cpSync(path.join(ROOT, f), path.join(app, f), { recursive: true });
  const node = path.join(rt, path.basename(t.bin));
  fs.copyFileSync(path.join(x, t.inner, t.bin), node); fs.chmodSync(node, 0o755);
  fs.copyFileSync(path.join(x, t.inner, 'LICENSE'), path.join(rt, 'NODE-LICENSE'));
  const l = path.join(app, t.launcher); fs.writeFileSync(l, LAUNCHERS[t.launcher]); fs.chmodSync(l, 0o755);
  fs.writeFileSync(path.join(app, 'VERSION'), `Mini DJ ${version} · Node.js ${NODE}\n`);
  const zip = path.join(DIST, `mini-dj-${t.name}.zip`);
  sh('zip', ['-q', '-r', '-X', '-9', zip, 'Mini-DJ'], { cwd: stage });   // zip keeps the unix permissions: the launcher and node stay executable
  console.log(`  ${path.basename(zip)}  ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB`);
}
fs.rmSync(WORK, { recursive: true, force: true });
fs.writeFileSync(path.join(DIST, 'SHA256SUMS.txt'), fs.readdirSync(DIST).filter(f => f.endsWith('.zip')).map(f => `${sha256(path.join(DIST, f))}  ${f}`).join('\n') + '\n');
console.log('\n✓ dist/ ready');
