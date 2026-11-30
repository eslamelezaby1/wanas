// Checks the website files themselves: every image and video it uses exists, and the
// download buttons point at exactly the files the build produces.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(__dirname, '..', 'website');
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));
const repo = `${pkg.build.publish.owner}/${pkg.build.publish.repo}`;

describe('website', () => {
  it('every local image, video and icon exists', () => {
    const refs = [...html.matchAll(/(?:src|href|poster)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|mailto:|data:)/.test(u));
    expect(refs.length).toBeGreaterThan(10);
    const missing = refs.filter((u) => !existsSync(join(dir, decodeURI(u))));
    expect(missing).toEqual([]);
  });

  it('download buttons point at the latest release, with the names the build gives the files', () => {
    const links = [...html.matchAll(/href="(https:\/\/github\.com\/[^"]+\/releases\/latest\/download\/[^"]+)"/g)].map((m) => m[1]);
    const name = (pattern: string, arch?: string, ext?: string) => pattern.replace('${arch}', arch ?? '').replace('${ext}', ext ?? '');
    expect(links.sort()).toEqual(
      [
        name(pkg.build.mac.artifactName, 'arm64', 'dmg'),
        name(pkg.build.mac.artifactName, 'x64', 'dmg'),
        name(pkg.build.nsis.artifactName, undefined, 'exe'),
        name(pkg.build.linux.artifactName, undefined, 'AppImage'),
      ].map((f) => `https://github.com/${repo}/releases/latest/download/${f}`).sort(),
    );
  });

  it('has the headline, a title and a description, and no leftover template code', () => {
    expect(html).toContain('اشرب شاي وروق');
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]+">/);
    expect(html).toContain('lang="ar"');
    expect(html).not.toMatch(/\{\{|<sc-|<x-dc|_blob/);
  });

  it('the in-app update check and the website use the same GitHub repository', () => {
    const updater = readFileSync(join(__dirname, '..', 'src', 'main', 'updater.ts'), 'utf8');
    expect(updater).toContain(`https://github.com/${repo}/releases/latest`);
  });
});
