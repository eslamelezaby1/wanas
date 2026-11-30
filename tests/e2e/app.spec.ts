import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';

// One profile for the whole run, so the restart test can check what was saved.
const profile = 'e2e' + randomBytes(4).toString('hex');
let app: ElectronApplication;
let overlay: Page;

async function launch() {
  app = await electron.launch({
    args: ['.', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: { ...process.env, WANAS_E2E: '1', AMM_PROFILE: profile },
  });
  overlay = await waitForWindow('overlay.html');
  await overlay.waitForFunction(() => typeof (window as any).__wanasDebug === 'function');
}
async function waitForWindow(part: string): Promise<Page> {
  for (let i = 0; i < 100; i++) {
    const w = app.windows().find((p) => p.url().includes(part));
    if (w) return w;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('window not found: ' + part);
}
const scene = () => overlay.evaluate(() => (window as any).__wanasDebug());
const main = <T>(fn: (q: any) => T) => app.evaluate((_e, f) => new Function('q', 'return (' + f + ')(q)')((globalThis as any).__wanas), fn.toString()) as Promise<T>;
async function until(check: () => Promise<boolean>, ms = 30_000, what = 'condition') {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('timed out waiting for ' + what);
}
async function click(box: { cx: number; cy: number }) {
  await overlay.mouse.move(box.cx, box.cy);
  await overlay.mouse.down();
  await overlay.mouse.up();
}

test.describe.serial('Wanas', () => {
  test.beforeAll(launch);
  test.afterAll(async () => {
    const dir = await app.evaluate(({ app }) => app.getPath('userData')).catch(() => null);
    await app.close().catch(() => {});
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  test('starts with the overlay and the menu bar icon', async () => {
    expect(await overlay.title()).toBe('Wanas');
    const items = await main((q) => q.trayItems());
    expect(items).toContain('إخفاء عم عبده');
    expect(items).toContain('زميل تجريبي');
    const s = await scene();
    expect(s.sayed.name).toBe('عم عبده');
    expect(s.cart.glasses).toBe(3);
  });

  test('the pages cannot reach the computer, only the small bridge', async () => {
    for (const page of [overlay, await waitForWindow('settings.html')]) {
      const r = await page.evaluate(() => ({
        require: typeof (window as any).require,
        process: typeof (window as any).process,
        bridge: typeof (window as any).amm,
        ipc: typeof (window as any).ipcRenderer,
      }));
      expect(r).toEqual({ require: 'undefined', process: 'undefined', bridge: 'object', ipc: 'undefined' });
    }
  });

  test('first run opens settings, and what you type is saved', async () => {
    const settings = await waitForWindow('settings.html');
    expect(await settings.title()).toBe('إعدادات ونس');
    // no team code needed: right after installing, the app already looks for people on the network
    expect(await main((q) => q.data().settings.teamCode)).toBe('');
    expect(await main((q) => q.lanRunning())).toBe(true);
    await settings.fill('#name', 'عمر');
    await settings.fill('#team', 'e2e-tea');
    await until(async () => (await main((q) => q.data().settings.teamCode)) === 'E2E-TEA', 10_000, 'team code saved');
    expect(await main((q) => q.data().settings.name)).toBe('عمر');
    expect(await main((q) => q.lanRunning())).toBe(true);

    await settings.getByRole('button', { name: 'أنثى' }).click();
    await until(async () => (await main((q) => q.data().settings.avatar.gender)) === 'female', 5_000, 'gender saved');
    expect(await main((q) => q.data().settings.avatar.hairStyle)).toBe('long');
    await expect(settings.getByText('دقن')).toHaveCount(0);
    await settings.getByRole('button', { name: 'ذكر' }).click();
  });

  test('clicking Uncle Abdo opens the drink menu, and he makes and serves the tea', async () => {
    await click((await scene()).sayed.box);
    await expect(overlay.locator('#menu')).toBeVisible();
    await expect(overlay.locator('#menu .grid button')).toHaveCount(7);
    await overlay.locator('#menu .grid button', { hasText: 'شاي بالنعناع' }).click();
    await until(async () => (await scene()).sayedBusy, 3_000, 'Uncle Abdo to start');
    await until(async () => (await scene()).me.glass, 25_000, 'the glass to reach you');
    await until(async () => { const s = await scene(); return !s.me.glass && !s.sayedBusy; }, 30_000, 'you to finish drinking');
    expect((await scene()).cart.glasses).toBe(3);
  });

  test('a teammate sends you tea: Uncle Abdo says who it is from and serves it', async () => {
    await main((q) => q.applySettings({ demoTeammate: true, demoName: 'مصطفى' }));
    await until(async () => (await scene()).team.some((t: any) => t.name === 'مصطفى'), 5_000, 'the virtual coworker');
    const id = await main((q) => q.demoId());
    await main(new Function('q', `return q.push({ kind: 'drinkReceived', fromId: '${id}', fromName: 'مصطفى', drink: 'tea' })`) as any);
    await until(async () => ((await scene()).sayed.bubble ?? '').includes('مصطفى'), 5_000, 'Uncle Abdo to name the sender');
    await until(async () => (await scene()).me.glass, 25_000, 'the glass to reach you');
    await until(async () => !(await scene()).me.glass, 30_000, 'you to finish drinking');
  });

  test('you type a message to a teammate and they answer', async () => {
    const mostafa = (await scene()).team.find((t: any) => t.name === 'مصطفى');
    await click(mostafa.box);
    await expect(overlay.locator('#menu .compose input')).toBeVisible();
    await overlay.locator('#menu .compose input').click();
    await overlay.keyboard.type('يلا نتغدى بدري');
    await overlay.keyboard.press('Enter');
    await until(async () => (await scene()).me.bubble === 'يلا نتغدى بدري', 3_000, 'your message bubble');
    await until(async () => !!(await scene()).team.find((t: any) => t.name === 'مصطفى').bubble, 10_000, 'their reply');
    expect((await scene()).typing).toBe(false);
  });

  test('you send tea to a teammate: Uncle Abdo carries it over and they drink it', async () => {
    await until(async () => !(await scene()).menuOpen, 5_000, 'menu closed');
    const mostafa = (await scene()).team.find((t: any) => t.name === 'مصطفى');
    await click(mostafa.box);
    await overlay.locator('#menu .grid button', { hasText: 'قهوة مظبوط' }).click();
    await until(async () => (await scene()).team.find((t: any) => t.name === 'مصطفى').glass, 30_000, 'the glass to reach them');
    await until(async () => !(await scene()).team.find((t: any) => t.name === 'مصطفى').glass, 30_000, 'them to finish');
  });

  test('bad requests from the page are ignored and nothing breaks', async () => {
    const id = await main((q) => q.demoId());
    await overlay.evaluate((demo) => {
      const amm = (window as any).amm;
      amm.sendDrink('not-a-teammate', 'tea');
      amm.sendDrink(demo, 'beer');
      amm.sendMessage(demo, 999);
      amm.sendText(demo, '<img src=x onerror=alert(1)>'.repeat(40));
      amm.savePositions({ cartX: 'left', meX: -5 });
    }, id);
    await new Promise((r) => setTimeout(r, 500));
    const pos = await main((q) => q.data().settings.positions);
    expect(pos.meX === null || (pos.meX >= 0 && pos.meX <= 1)).toBe(true);
    expect((await scene()).sayed.name).toBe('عم عبده');
  });

  test('settings are still there after a restart', async () => {
    await app.close();
    await launch();
    expect(await main((q) => q.data().settings.name)).toBe('عمر');
    expect(await main((q) => q.data().settings.teamCode)).toBe('E2E-TEA');
    expect(await main((q) => q.data().settings.demoTeammate)).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    expect(app.windows().some((p) => p.url().includes('settings.html'))).toBe(false);
  });
});
