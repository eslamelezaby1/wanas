import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });

const common = { bundle: true, sourcemap: true, logLevel: 'info', target: 'es2022' };
await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.js', platform: 'node', format: 'cjs',
    external: ['electron', 'electron-updater', 'bufferutil', 'utf-8-validate'] }),
  build({ ...common, entryPoints: ['src/preload/preload.ts'], outfile: 'dist/preload.js', platform: 'node', format: 'cjs', external: ['electron'] }),
  build({ ...common, entryPoints: ['src/renderer/overlay.ts'], outfile: 'dist/overlay.js', platform: 'browser', format: 'iife' }),
  build({ ...common, entryPoints: ['src/settings/settings.ts'], outfile: 'dist/settings.js', platform: 'browser', format: 'iife' }),
]);
cpSync('src/renderer/overlay.html', 'dist/overlay.html');
cpSync('src/settings/settings.html', 'dist/settings.html');
cpSync('src/assets', 'dist/assets', { recursive: true });
