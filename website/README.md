# Wanas website

The landing page for Wanas. It's plain HTML with no build step.

## See it

Open `index.html` in your browser (double-click it), or from the project folder run:

```bash
npx serve website
```

## Download buttons

The four download buttons point at the latest release on GitHub (`eslamelezaby1/wanas`), using fixed file names, so they always give people the newest version and never need editing:

| Button | File in the release |
|---|---|
| Mac (Apple Silicon) | `wanas-mac-arm64.dmg` |
| Mac (Intel) | `wanas-mac-x64.dmg` |
| Windows | `wanas-windows-setup.exe` |
| Linux | `wanas-linux.AppImage` |

These are the names `npm run release:*` gives the files. See "Releasing an update" in the main README.

## Put it online

Upload the whole `website` folder to any static host, like Netlify, Vercel, Cloudflare Pages or GitHub Pages. The installers live on GitHub Releases, so only the small website files need hosting.
