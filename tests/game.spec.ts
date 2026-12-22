import { test, expect } from '@playwright/test';
test('Ice Courier loads cleanly', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => (window as unknown as { __ICE_COURIER__?: { state: string } }).__ICE_COURIER__?.state === 'MENU', { timeout: 12_000 });
  const box = await page.locator('canvas').boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height * 0.58);
  await page.waitForFunction(() => (window as unknown as { __ICE_COURIER__?: { state: string } }).__ICE_COURIER__?.state === 'PLAYING');
  expect(errs).toEqual([]);
});
