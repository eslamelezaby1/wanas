// Starts the app the build just packaged (not the source) and checks it really comes up:
// the window shows, the menu bar icon is there, and the page can't reach the system.
// Also checks the installer files and the update file exist with the expected names.
// Usage: node scripts/smoke-packaged.mjs   (on Linux, run it under xvfb-run)
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const rel = 'release';
const fail = (msg) => { console.error('SMOKE FAILED: ' + msg); process.exit(1); };
if (!existsSync(rel)) fail('no release folder, build first');
const files = readdirSync(rel);

const expected = {
  darwin: { files: ['wanas-mac-arm64.dmg', 'wanas-mac-x64.dmg', 'wanas-mac-arm64.zip', 'wanas-mac-x64.zip'], yml: 'latest-mac.yml' },
  win32: { files: ['wanas-windows-setup.exe'], yml: 'latest.yml' },
  linux: { files: ['wanas-linux.AppImage'], yml: 'latest-linux.yml' },
}[process.platform];
const missing = expected.files.filter((f) => !files.includes(f));
if (missing.length) fail('missing installers: ' + missing.join(', ') + ' (have: ' + files.join(', ') + ')');
if (!files.includes(expected.yml)) fail('missing ' + expected.yml + ', installed copies could not find this version');
const yml = readFileSync(join(rel, expected.yml), 'utf8');
if (!yml.includes('version: ' + pkg.version)) fail(expected.yml + ' does not say version ' + pkg.version);

// find the unpacked app that matches this machine
const exe = {
  darwin: () => {
    const d = files.find((f) => f === (process.arch === 'arm64' ? 'mac-arm64' : 'mac')) ?? files.find((f) => f.startsWith('mac'));
    return d && join(rel, d, `${pkg.build.productName}.app`, 'Contents', 'MacOS', pkg.build.productName);
  },
  win32: () => join(rel, 'win-unpacked', `${pkg.build.productName}.exe`),
  linux: () => join(rel, 'linux-unpacked', pkg.name),
}[process.platform]();
if (!exe || !existsSync(exe)) fail('packaged app not found at ' + exe);

const report = join(mkdtempSync(join(tmpdir(), 'wanas-smoke-')), 'report.json');
const args = process.platform === 'linux' ? ['--no-sandbox'] : [];
console.log('starting', exe);
const child = spawn(exe, args, {
  env: { ...process.env, WANAS_SMOKE: '1', WANAS_SMOKE_REPORT: report, AMM_PROFILE: 'smoke' + Date.now() },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const timer = setTimeout(() => { child.kill(); fail('the app did not report back within 60 seconds\n' + out.slice(-2000)); }, 60_000);
child.on('exit', (code) => {
  clearTimeout(timer);
  if (!existsSync(report)) fail('no report, exit code ' + code + '\n' + out.slice(-2000));
  const r = JSON.parse(readFileSync(report, 'utf8'));
  console.log(r);
  if (code !== 0 || !r.ok) fail('the app came up wrong');
  if (r.version !== pkg.version) fail(`packaged version ${r.version} is not ${pkg.version}`);
  if (r.name !== pkg.build.productName) fail(`packaged name ${r.name} is not ${pkg.build.productName}`);
  console.log(`SMOKE PASSED: ${r.name} ${r.version} started in ${r.startupMs} ms on ${r.platform}`);
});
