// After shipping: checks the release on GitHub has every installer and update file, that the
// update files point at files that are really there with the right sizes, that the website's
// download links lead to this version, and (if given) that the live website shows the page.
// Usage: GH_TOKEN=... node scripts/verify-release.mjs [website-url]
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const { owner, repo } = pkg.build.publish;
const tag = 'v' + pkg.version;
const site = process.argv[2];
const problems = [];
const api = (path) => fetch(`https://api.github.com/repos/${owner}/${repo}${path}`, {
  headers: { accept: 'application/vnd.github+json', ...(process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {}) },
});

const res = await api(`/releases/tags/${tag}`);
if (!res.ok) { console.error(`Release ${tag} not found (HTTP ${res.status})`); process.exit(1); }
const release = await res.json();
if (release.draft) problems.push(`${tag} is still a draft`);
const assets = new Map(release.assets.map((a) => [a.name, a]));

const installers = ['wanas-mac-arm64.dmg', 'wanas-mac-x64.dmg', 'wanas-mac-arm64.zip', 'wanas-mac-x64.zip', 'wanas-windows-setup.exe', 'wanas-linux.AppImage'];
for (const f of installers) if (!assets.has(f)) problems.push('missing installer ' + f);
for (const f of ['wanas-linux.AppImage.asc', 'wanas-linux-signing-key.asc']) {
  if (!assets.has(f)) problems.push('missing Linux signing asset ' + f);
}

for (const yml of ['latest-mac.yml', 'latest.yml', 'latest-linux.yml']) {
  const a = assets.get(yml);
  if (!a) { problems.push('missing update file ' + yml); continue; }
  const text = await (await fetch(a.browser_download_url)).text();
  if (!text.includes('version: ' + pkg.version)) problems.push(`${yml} does not say version ${pkg.version}`);
  for (const m of text.matchAll(/- url: (\S+)\n\s+sha512: \S+\n\s+size: (\d+)/g)) {
    const file = assets.get(m[1]);
    if (!file) problems.push(`${yml} points at ${m[1]}, which is not in the release`);
    else if (file.size !== Number(m[2])) problems.push(`${yml} says ${m[1]} is ${m[2]} bytes, but it is ${file.size}`);
  }
}

// the website's buttons use /releases/latest/download/<name>: each must lead to this version
for (const f of ['wanas-mac-arm64.dmg', 'wanas-mac-x64.dmg', 'wanas-windows-setup.exe', 'wanas-linux.AppImage']) {
  const r = await fetch(`https://github.com/${owner}/${repo}/releases/latest/download/${f}`, { method: 'HEAD', redirect: 'manual' });
  const to = r.headers.get('location') ?? '';
  if (r.status !== 302 || !to.includes(tag)) problems.push(`download link for ${f} goes to "${to || r.status}", not ${tag}`);
}

if (site) {
  const r = await fetch(site);
  const body = await r.text();
  if (!r.ok) problems.push(`website ${site} answered HTTP ${r.status}`);
  else if (!body.includes('اشرب شاي وروق') || !body.includes('releases/latest/download')) problems.push(`website ${site} is not the ونس page`);
}

if (problems.length) {
  console.error(`Release ${tag} has problems:\n- ` + problems.join('\n- '));
  process.exit(1);
}
console.log(`Release ${tag} checked: ${installers.length} installers, 3 update files, 4 download links${site ? ', and the website' : ''} are all good.`);
