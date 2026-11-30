#!/usr/bin/env node
// The team's git flow in a few commands. Works on Mac, Windows and Linux.
//
//   npm run feature:start -- tea-sounds         new branch feature/tea-sounds from the latest dev
//   npm run feature:finish -- -m "Add sounds"   commit, run every test, push, open a PR into dev
//                                               that merges by itself once GitHub's checks pass
//   npm run hotfix:start -- broken-tray         new branch hotfix/broken-tray from deploy
//   npm run hotfix:finish -- -m "Fix tray"      same as feature:finish, but the PR goes into deploy
//   npm run release:prepare -- minor            raise the version (patch, minor or major) on test
//   npm run promote -- test                     PR dev -> test (testers get builds)
//   npm run promote -- deploy                   PR test -> deploy (ships to everyone)
//   npm run promote -- back                     after a hotfix: PRs deploy -> test and test -> dev
//   npm run repo:setup                          once, after the repo is on GitHub: branches,
//                                               protection rules, auto-merge, Pages
//
// Add --quick to a finish command to skip the slow end-to-end tests on your machine.
// GitHub still runs every test before anything merges.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const [cmd, ...rest] = process.argv.slice(2);
const flags = { quick: rest.includes('--quick'), message: null, positional: [] };
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === '-m' || rest[i] === '--message') flags.message = rest[++i];
  else if (!rest[i].startsWith('--')) flags.positional.push(rest[i]);
}

const BRANCHES = ['dev', 'test', 'deploy'];
const pkg = () => JSON.parse(readFileSync('package.json', 'utf8'));
const isWin = process.platform === 'win32';

function run(command, args, opts = {}) {
  const r = spawnSync(command, args, { stdio: opts.capture ? 'pipe' : 'inherit', encoding: 'utf8', shell: isWin });
  if (r.status !== 0 && !opts.allowFail) {
    if (opts.capture) process.stderr.write(r.stderr || '');
    stop(opts.why ?? `"${command} ${args.join(' ')}" failed`);
  }
  return opts.capture ? (r.stdout || '').trim() : r.status === 0;
}
const git = (...a) => run('git', a, { capture: true });
const gh = (...a) => run('gh', a, { capture: true });
function stop(msg) {
  console.error('\n✗ ' + msg);
  process.exit(1);
}
function say(msg) {
  console.log('\n→ ' + msg);
}
function needGh() {
  if (spawnSync('gh', ['--version'], { shell: isWin }).status !== 0)
    stop('GitHub CLI is missing. Install it (Mac: brew install gh, Windows: winget install GitHub.cli), then run: gh auth login');
  if (spawnSync('gh', ['auth', 'status'], { shell: isWin, stdio: 'ignore' }).status !== 0) stop('Log in to GitHub first: gh auth login');
}
const current = () => git('rev-parse', '--abbrev-ref', 'HEAD');
const clean = () => git('status', '--porcelain') === '';
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function syncFrom(base) {
  run('git', ['fetch', '--prune', 'origin'], { why: 'could not reach GitHub' });
  run('git', ['checkout', base], { why: `could not switch to ${base}` });
  run('git', ['pull', '--ff-only', 'origin', base], { why: `${base} has local changes that are not on GitHub` });
  // tidy up branches whose pull requests were merged and deleted on GitHub
  for (const line of git('branch', '-vv').split('\n')) {
    const m = line.match(/^\s+(\S+)\s+\S+\s+\[origin\/\S+: gone\]/);
    if (m && !BRANCHES.includes(m[1])) {
      spawnSync('git', ['branch', '-D', m[1]], { shell: isWin, stdio: 'ignore' });
      console.log(`  removed finished branch ${m[1]}`);
    }
  }
}

function start(kind, base) {
  const name = slug(flags.positional.join(' '));
  if (!name) stop(`Give the ${kind} a short name: npm run ${kind}:start -- my-change`);
  if (!clean()) stop('You have uncommitted changes. Commit or stash them first.');
  syncFrom(base);
  const branch = `${kind}/${name}`;
  run('git', ['checkout', '-b', branch], { why: `could not create ${branch} (does it already exist?)` });
  run('git', ['push', '-u', 'origin', branch], { why: 'could not push the new branch' });
  say(`You're on ${branch}, starting from the latest ${base}. When you're done: npm run ${kind}:finish -- -m "what you did"`);
}

function checks() {
  say('Running the checks before anything leaves your machine');
  run('npm', ['run', 'typecheck'], { why: 'type check failed' });
  run('npm', ['test'], { why: 'unit tests failed' });
  run('npm', ['run', 'test:lan'], { why: 'network test failed' });
  if (flags.quick) {
    console.log('  skipping end-to-end tests here (--quick); GitHub will still run them');
    return;
  }
  // end-to-end tests need a screen; on a Linux machine without one, use a virtual one
  const headlessLinux = process.platform === 'linux' && !process.env.DISPLAY;
  if (headlessLinux) run('xvfb-run', ['-a', 'npm', 'run', 'test:e2e'], { why: 'end-to-end tests failed' });
  else run('npm', ['run', 'test:e2e'], { why: 'end-to-end tests failed' });
}

function finish(kind, base) {
  needGh();
  const branch = current();
  if (!branch.startsWith(kind + '/')) stop(`You're on "${branch}". Run this from a ${kind}/… branch (npm run ${kind}:start -- name).`);
  if (!clean()) {
    if (!flags.message) stop('You have uncommitted changes. Add a message to commit them: npm run ' + kind + ':finish -- -m "what you did"');
    run('git', ['add', '-A']);
    run('git', ['commit', '-m', flags.message], { why: 'commit failed' });
  }
  if (git('rev-list', '--count', `origin/${base}..HEAD`) === '0') stop(`Nothing to send: this branch has no commits that ${base} doesn't have.`);
  // bring in anything that landed on the base branch meanwhile, so the tests check what will really be merged
  run('git', ['fetch', 'origin', base]);
  if (git('rev-list', '--count', `HEAD..origin/${base}`) !== '0') {
    say(`${base} moved on since you started. Bringing those changes in first.`);
    run('git', ['merge', '--no-edit', `origin/${base}`], { why: `there are conflicts with ${base}. Fix them, commit, and run this again.` });
  }
  checks();
  run('git', ['push', '-u', 'origin', branch], { why: 'push failed' });
  const title = flags.message ?? git('log', '-1', '--pretty=%s');
  const existing = run('gh', ['pr', 'view', branch, '--json', 'url', '-q', '.url'], { capture: true, allowFail: true });
  let url = existing;
  if (!existing) {
    const body = [
      '## What changes', '', title, '',
      '## How I checked it', '',
      '- [x] `npm run typecheck` and `npm test` pass',
      '- [x] `npm run test:lan` passes',
      flags.quick ? '- [ ] end-to-end tests skipped locally (--quick); CI runs them' : '- [x] `npm run test:e2e` passes',
    ].join('\n');
    url = gh('pr', 'create', '--base', base, '--head', branch, '--title', title, '--body', body);
  }
  // merges by itself as soon as every required check on GitHub is green
  run('gh', ['pr', 'merge', branch, '--auto', '--squash', '--delete-branch'], { allowFail: true });
  say(`Pull request: ${url}\n  It merges into ${base} by itself once every check on GitHub passes. If one fails, fix it on this branch and run this again.`);
  if (kind === 'hotfix') say('After the fix ships, carry it back with: npm run promote -- back');
}

function promotion(from, to) {
  const title = `${from} → ${to} (${new Date().toISOString().slice(0, 10)})`;
  const existing = run('gh', ['pr', 'list', '--base', to, '--head', from, '--json', 'url', '-q', '.[0].url'], { capture: true, allowFail: true });
  if (existing) {
    say(`Already open: ${existing}`);
    return;
  }
  const behind = git('rev-list', '--count', `origin/${to}..origin/${from}`);
  if (behind === '0') {
    say(`${to} already has everything in ${from}. Nothing to promote.`);
    return;
  }
  const url = gh('pr', 'create', '--base', to, '--head', from, '--title', title, '--body', `Moves ${behind} commit(s) from \`${from}\` to \`${to}\`.`);
  // a real merge (not squash) keeps the three branches in step
  run('gh', ['pr', 'merge', url, '--auto', '--merge'], { allowFail: true });
  say(`Pull request: ${url}\n  It merges into ${to} by itself once every check passes.`);
}

function promote() {
  needGh();
  run('git', ['fetch', '--prune', 'origin']);
  const target = flags.positional[0];
  if (target === 'test') promotion('dev', 'test');
  else if (target === 'deploy') {
    const r = spawnSync('node', ['scripts/check-version.mjs'], { stdio: 'inherit', shell: isWin, env: process.env });
    if (r.status !== 0) stop('Raise the version first: npm run release:prepare -- patch (or minor, major)');
    promotion('test', 'deploy');
  } else if (target === 'back') {
    promotion('deploy', 'test');
    promotion('test', 'dev');
  } else stop('Promote where? npm run promote -- test, deploy or back');
}

function prepareRelease() {
  needGh();
  const level = flags.positional[0];
  if (!['patch', 'minor', 'major'].includes(level)) stop('Which kind of release? npm run release:prepare -- patch (fixes), minor (new features) or major');
  if (!clean()) stop('You have uncommitted changes. Commit or stash them first.');
  syncFrom('test');
  const [a, b, c] = pkg().version.split('.').map(Number);
  const next = level === 'major' ? `${a + 1}.0.0` : level === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
  const branch = `release/v${next}`;
  run('git', ['checkout', '-b', branch]);
  run('npm', ['version', next, '--no-git-tag-version'], { why: 'could not change the version' });
  run('git', ['commit', '-am', `Version ${next}`]);
  run('git', ['push', '-u', 'origin', branch]);
  const url = gh('pr', 'create', '--base', 'test', '--head', branch, '--title', `Version ${next}`, '--body', `Raises the version to ${next}. Once this is on \`test\`, ship it with \`npm run promote -- deploy\`.`);
  run('gh', ['pr', 'merge', url, '--auto', '--squash', '--delete-branch'], { allowFail: true });
  say(`Pull request: ${url}\n  When it has merged into test, ship it: npm run promote -- deploy`);
}

function setupRepo() {
  needGh();
  const { owner, repo } = pkg().build.publish;
  const full = `${owner}/${repo}`;
  if (!git('remote').split('\n').includes('origin')) run('git', ['remote', 'add', 'origin', `https://github.com/${full}.git`]);
  say(`Setting up ${full}`);
  for (const b of BRANCHES) if (git('branch', '--list', b) === '') stop(`Local branch ${b} is missing. Create it first: git branch ${b}`);
  run('git', ['push', '-u', 'origin', ...BRANCHES], { why: 'could not push the branches' });

  const api = (method, path, body) => {
    const args = ['api', '-X', method, `repos/${full}${path}`, '-H', 'Accept: application/vnd.github+json'];
    const r = spawnSync('gh', body ? [...args, '--input', '-'] : args, { input: body ? JSON.stringify(body) : undefined, encoding: 'utf8', shell: isWin });
    if (r.status !== 0) console.warn(`  could not ${method} ${path}: ${(r.stderr || r.stdout).trim().split('\n')[0]}`);
    return r.status === 0;
  };
  api('PATCH', '', { default_branch: 'dev', allow_auto_merge: true, delete_branch_on_merge: true, allow_squash_merge: true, allow_merge_commit: true, allow_rebase_merge: false });
  console.log('  default branch dev, auto-merge on, merged branches deleted');
  api('PUT', '/actions/permissions/workflow', { default_workflow_permissions: 'write', can_approve_pull_request_reviews: false });
  console.log('  workflows may create releases');
  if (!api('POST', '/pages', { build_type: 'workflow' })) api('PUT', '/pages', { build_type: 'workflow' });
  console.log('  website publishes with GitHub Actions');

  const everywhere = ['Checks', 'End-to-end (Mac)', 'End-to-end (Windows)', 'End-to-end (Linux)', 'Build (Mac)', 'Build (Windows)', 'Build (Linux)'];
  for (const b of BRANCHES) {
    const contexts = b === 'deploy' ? [...everywhere, 'Version is new'] : everywhere;
    api('PUT', `/branches/${b}/protection`, {
      required_status_checks: { strict: true, contexts },
      enforce_admins: true,
      required_pull_request_reviews: { required_approving_review_count: 0, dismiss_stale_reviews: true },
      restrictions: null,
      allow_force_pushes: false,
      allow_deletions: false,
      required_linear_history: false,
      required_conversation_resolution: true,
    });
    console.log(`  ${b}: changes only through pull requests, and only when all ${contexts.length} checks pass`);
  }
  say(`Done. Start working with: npm run feature:start -- my-first-change`);
}

if (!existsSync('.git')) stop('Run this from the project folder (where .git is).');
switch (cmd) {
  case 'start':
    start('feature', 'dev');
    break;
  case 'finish':
    finish('feature', 'dev');
    break;
  case 'hotfix-start':
    start('hotfix', 'deploy');
    break;
  case 'hotfix-finish':
    finish('hotfix', 'deploy');
    break;
  case 'promote':
    promote();
    break;
  case 'release':
    prepareRelease();
    break;
  case 'setup-repo':
    setupRepo();
    break;
  default:
    stop('Unknown command. See the top of scripts/flow.mjs, or docs/WORKFLOW.md.');
}
