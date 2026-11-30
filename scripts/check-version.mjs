// Before shipping: the version in package.json must be higher than the latest release,
// because installed copies only ever update to a higher number.
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const { owner, repo } = pkg.build.publish;
const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, {
  headers: { accept: 'application/vnd.github+json', ...(process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {}) },
});
if (res.status === 404) {
  console.log(`No release yet, so ${pkg.version} will be the first. OK.`);
  process.exit(0);
}
if (!res.ok) { console.error('Could not read the latest release: HTTP ' + res.status); process.exit(1); }
const latest = (await res.json()).tag_name.replace(/^v/, '');
const parts = (v) => v.split(/[.-]/).slice(0, 3).map(Number);
const [a, b] = [parts(pkg.version), parts(latest)];
const higher = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
if (higher > 0) console.log(`Version ${pkg.version} is higher than the released ${latest}. OK.`);
else {
  console.error(`Version ${pkg.version} is not higher than the released ${latest}. Raise "version" in package.json.`);
  process.exit(1);
}
