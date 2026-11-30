# Contributing to ونس

Thanks for helping. Whether you found a bug, have an idea, or want to write code, here's how.

## Report a bug or suggest an idea

Open an issue: **[New issue](https://github.com/eslamelezaby1/wanas/issues/new/choose)**, then pick one:

- **Something isn't working** asks what happened, how to make it happen again, and which computer you're on. A short screen recording is the fastest way for us to see the problem.
- **I have an idea** asks what you'd like and why it would make ونس better.

Before opening one, have a quick look through the [open issues](https://github.com/eslamelezaby1/wanas/issues) in case someone already reported it. If they have, add a thumbs-up or a comment there instead.

## Set up the project

You need [Node.js](https://nodejs.org) 20 or newer, Git, and the GitHub command-line tool.

```bash
git clone https://github.com/eslamelezaby1/wanas.git
cd wanas
npm install
npm start
```

Install the GitHub tool once: `brew install gh` on a Mac or `winget install GitHub.cli` on Windows, then run `gh auth login`.

To try the team features on one computer, run `npm run start:second` in a second terminal, or turn on the virtual coworker from the tea glass icon in the menu bar.

## Make a change

Every change goes through a pull request, and every pull request has to pass all the tests before it can merge. The commands below do the git work for you.

```bash
npm run feature:start -- tea-sounds              # new branch from the latest dev
# ...work on it...
npm run feature:finish -- -m "Add tea sounds"    # tests, push, pull request
```

`feature:finish` commits your work, brings in anything new from `dev`, runs the tests on your machine, pushes, and opens a pull request into `dev` using the template. It also turns on auto-merge, so the pull request merges itself as soon as every check on GitHub passes. If a check fails, fix it on the same branch and run the command again.

Add `--quick` to skip the slow end-to-end tests on your machine. GitHub still runs them before anything merges.

### What makes a good pull request

- **One change per pull request.** Small ones get reviewed and merged faster.
- **Say what changes for the person using the app,** in a sentence or two. The template asks for this.
- **Show it.** For anything on screen, a screenshot or a short recording helps a lot.
- **Keep teammates working together.** People on the previous version should still be able to trade tea and messages with people on the new one. If your change can't do that, say why.
- **Add or update tests** for what you changed. If you changed the pixel art on purpose, accept the new look with `npm run test:art:update`.

### Writing the characters' lines

Everything عم عبده and the characters say is in `src/shared/dialogue.ts`, written in natural Egyptian Arabic. Keep lines short, since they appear in small speech bubbles, warm, and never mean.

## How changes reach people

```
feature/…  ──PR──▶  dev  ──PR──▶  test  ──PR──▶  deploy  ──▶  release + website
```

- `dev` is where work comes together.
- `test` is where testers download builds.
- `deploy` is what everyone has: merging into it publishes a release, installed copies update themselves, and the website updates.

Moving work along is a command too (`npm run promote -- test`, `npm run release:prepare -- minor`, `npm run promote -- deploy`). [docs/WORKFLOW.md](docs/WORKFLOW.md) has the full guide, every test and what it proves, and what to do for an urgent fix.
