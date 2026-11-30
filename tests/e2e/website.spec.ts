import { test, expect, _electron as electron } from '@playwright/test';
import { join } from 'node:path';

test('the website loads cleanly, the video plays, and the menu answers', async () => {
  const app = await electron.launch({ args: [join(__dirname, 'site-host.cjs'), ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] });
  const page = await app.firstWindow();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/fonts\.googleapis|fonts\.gstatic|ERR_/.test(m.text()) && errors.push(m.text()));
  await page.waitForLoadState('load');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('اشرب شاي وروق');
  // the demo video is on the first screen, without scrolling
  const video = page.locator('video');
  const box = await video.boundingBox();
  expect(box && box.y + box.height).toBeLessThanOrEqual(900);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.5);

  await page.getByRole('button', { name: 'ينسون' }).click();
  await expect(page.locator('#menuLine')).toContainText('ينسون');
  await page.getByText('محتاج إنترنت؟').click();
  await expect(page.getByText('نسخة جديدة وينزّلها')).toBeVisible();

  await expect(page.locator('a[href*="releases/latest/download"]')).toHaveCount(4);
  expect(errors).toEqual([]);
  await app.close();
});
