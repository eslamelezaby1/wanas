# How changes reach people

```
feature/…  ──PR──▶  dev  ──PR──▶  test  ──PR──▶  deploy  ──▶  GitHub release + website
                     │              │                │
                  checks      checks + test     checks + builds,
                              builds testers    then ships to everyone
                              can download
```

## The three branches

| Branch | What it is | What happens when code lands there |
|---|---|---|
| `dev` | Where day-to-day work comes together. This is the default branch. | All the tests below run, except building the installers. |
| `test` | What testers try before anything ships. | All the tests, plus the installers are built on Mac, Windows and Linux and each packaged app is started to prove it runs. The files stay on the workflow run for 14 days, under "Artifacts", for testers to download. |
| `deploy` | What everyone has. | The tests run once more, then each installer is built, started, and only then uploaded. The release is published, installed copies update themselves, the website goes live on GitHub Pages, and the live result is checked. |

Nobody pushes straight to these three. Every change arrives through a pull request, and the checks must pass before it can be merged.

## The tests

| Test | What it proves | Run it yourself |
|---|---|---|
| Type check | The code fits together. | `npm run typecheck` |
| Unit tests | Messages, settings, dialogue and the virtual coworker behave, and bad network messages are refused. | `npm test` |
| Pixel-art fingerprints | No character, pose or cup changed by accident. When you change art on purpose, accept it with `npm run test:art:update`. | part of `npm test` |
| Website files | Every image and video the page uses exists, and the download buttons match the file names the build produces. | part of `npm test` |
| Network | Copies of the app find each other, trade a drink and a typed message, and ignore another team. | `npm run test:lan` |
| Security audit | Nothing shipped inside the app has a known serious vulnerability. | `npm audit --omit=dev` |
| End-to-end | The real app, used like a person would on Mac, Windows and Linux: settings save, the drink menu opens, tea gets made and served, a teammate's tea arrives, typed messages get answers, tea goes to a teammate, bad requests are ignored, the page can't reach the computer, settings survive a restart. Also opens the website and checks it loads cleanly, the video plays and the menu answers. | `npm run test:e2e` |
| Packaged app | The installer files and the update file exist with the right names, and the app built into them really starts. | `npm run dist:mac` (or `win`, `linux`), then `node scripts/smoke-packaged.mjs` |
| Version | Before shipping, the version is higher than the last release. | `node scripts/check-version.mjs` |
| Live release | After shipping, every installer and update file is on GitHub, the update files match the installers, the download links lead to this version, and the website shows the page. | `node scripts/verify-release.mjs <website url>` |

When an end-to-end test fails on GitHub, the run keeps a report with screenshots and a recording of what happened, under "Artifacts".

## The commands

Everything below is one command. Each one checks you're in the right place before it does anything.

| You want to | Run |
|---|---|
| Start something new | `npm run feature:start -- short-name` |
| Send it for merging | `npm run feature:finish -- -m "what you did"` |
| Give testers a build | `npm run promote -- test` |
| Get a version ready to ship | `npm run release:prepare -- patch` (fixes), `minor` (new features) or `major` |
| Ship it to everyone | `npm run promote -- deploy` |
| Fix something urgent that's already shipped | `npm run hotfix:start -- short-name`, then `npm run hotfix:finish -- -m "what you fixed"` |
| Carry an urgent fix back to test and dev | `npm run promote -- back` |

You need the GitHub command-line tool once: `brew install gh` on a Mac (or `winget install GitHub.cli` on Windows), then `gh auth login`.

## Day to day

1. `npm run feature:start -- tea-sounds`. This updates `dev`, creates `feature/tea-sounds` from it and pushes it. It also tidies away your old branches that were already merged.
2. Work as usual.
3. `npm run feature:finish -- -m "Add tea sounds"`. This:
   - commits your changes with that message,
   - brings in anything new on `dev` so the tests check what will really be merged,
   - runs the type check, the unit, art and website tests, the network test and the end-to-end tests on your machine (add `--quick` to leave the slow end-to-end tests to GitHub),
   - pushes and opens a pull request into `dev`, filled in from the template,
   - and turns on auto-merge: the pull request merges itself, as a single tidy commit, the moment every check on GitHub passes. If one fails, fix it on the same branch and run the command again.

## Handing a version to testers

`npm run promote -- test` opens a pull request from `dev` into `test` and merges it once the checks pass. The CI run on `test` then builds all three installers. Testers open that run on the Actions tab, scroll to "Artifacts", and download the one for their system.

## Shipping a version

1. `npm run release:prepare -- minor` raises the version on `test` through its own small pull request. Without a higher number nothing ships, because installed copies only update to a higher one.
2. `npm run promote -- deploy` checks the version is new, then opens the pull request from `test` into `deploy`. When every check passes it merges, and the Release workflow builds, checks and uploads everything, publishes the release, and puts the website live. Installed copies pick it up within a few hours.

Merging into `deploy` without a higher version only publishes the website. That's how to ship a website-only change.

## An urgent fix

`npm run hotfix:start -- name` branches from `deploy`. Fix it, raise the patch number (`npm version patch --no-git-tag-version`), and run `npm run hotfix:finish -- -m "what you fixed"`, which sends it straight to `deploy`. After it ships, `npm run promote -- back` carries the fix to `test` and `dev` so it isn't lost.

## Setting up the repository (once)

1. Create the repository on GitHub, **public** (installed copies read the releases without logging in) and **empty**.
2. From the project folder, run `npm run repo:setup`. It pushes the three branches and sets up GitHub for you:
   - `dev` becomes the default branch,
   - auto-merge is turned on, and merged branches are deleted,
   - the workflows can create releases,
   - the website publishes through GitHub Actions,
   - and `dev`, `test` and `deploy` are protected: changes arrive only through pull requests, and only when every check has passed (all seven: Checks, End-to-end and Build on Mac, Windows and Linux; plus "Version is new" for `deploy`). This applies to you as the owner too.

GitHub provides the token for release uploads and Pages. The Windows release build also needs a trusted Authenticode signing identity. For a signing certificate supplied as a PFX, add its base64 contents as the GitHub Actions secret `WIN_CSC_LINK` and its password as `WIN_CSC_KEY_PASSWORD`. If the signing key is held by a cloud signing service or hardware token, configure the corresponding electron-builder signing backend and keep the signature checks in the Release workflow.

The Release workflow checks the signatures on both the Windows installer and the packaged executable before uploading. Pull request and test builds can still run without release signing credentials.

## How updates reach installed copies

Installed copies check the latest release on GitHub when they start and every 4 hours. Windows and Linux download it in the background and install it the next time the app quits; the menu bar icon also offers to restart into it right away. A Mac can only replace itself when the app is signed with an Apple Developer ID, so until then Mac users get a notice from عم عبده and a menu item that opens the download page. Once the app is signed, set `WANAS_MAC_SIGNED=1` for the build, or remove that check in `src/main/updater.ts`.

Never change `appId` in `package.json` after the first release, or installed copies stop recognizing the updates.

To release by hand instead of through `deploy`: set a GitHub token (`export GH_TOKEN=...`), run `npm run release:mac`, `release:win` and `release:linux` on each system, then publish the draft release on GitHub.
