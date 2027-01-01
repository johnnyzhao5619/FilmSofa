import { expect, test } from '@playwright/test';
import { photo } from '../photo-sample.ts';
import { at, open, press, tv } from './tv.ts';
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } }); // a TV shows them
const names = (page: import('@playwright/test').Page) => page.locator('.row-name');
test('a page and a panel that go on below show a bar at the side, short ones do not', async ({ page }) => {
  const bar = (where: string) => page.evaluate(where => { const e = document.querySelector<HTMLElement>(where)!; return e.offsetWidth - e.clientWidth; }, where);
  await open(page, { usb: true, drive: { 长: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`影片 ${i + 1}.mp4`, [0]])), 短: { 'a.mp4': [0] } } }); await press(page, 'ok'); await expect(names(page)).toHaveText(['短', '长']); expect(await bar('#pages')).toBe(0);
  await at(page, 'file-1').click(); await expect(names(page)).toHaveCount(40); expect(await bar('#pages')).toBeGreaterThan(5); if (process.env.SHOTS) await page.screenshot({ path: 'dist/shots/zh-CN-long-list.png' });
  await at(page, 'file-0').click(); await expect(at(page, 'nas-toggle')).toBeEnabled(); await at(page, 'player-more').click(); await at(page, 'nas-playlist').click(); await expect(at(page, 'nas-play-0')).toBeFocused(); expect(await bar('.nas-playlist')).toBeGreaterThan(5); if (process.env.SHOTS) await page.screenshot({ path: 'dist/shots/zh-CN-long-panel.png' });
});
test('another drive in the same port shows its own files and pictures', async ({ page }) => {
  await open(page, { usb: true, drive: { 相册: { '1.jpg': photo(1) }, 'a.mp4': [0] } }); await press(page, 'ok'); await at(page, 'file-0').click(); await expect(page.locator('.photo-tile canvas')).toHaveCount(1); const look = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.photo-tile canvas')!; return c.toDataURL(); }), first = await look(); await press(page, 'back'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'back'); await expect(at(page, 'device-removable_sda1')).toBeFocused();
  await page.evaluate(other => { const f = (globalThis as any).tizen.filesystem, was = f.openFile; f.listDirectory = (path: string, done: (n: string[]) => void) => done(path.endsWith('相册') ? ['1.jpg'] : ['相册', 'b.mp4']); f.isDirectory = (path: string) => path.endsWith('相册'); f.openFile = (path: string) => { if (!path.endsWith('1.jpg')) return was(path); const bytes = Uint8Array.from(other); let at = 0; return { seek: (n: number, whence: string) => at = whence === 'END' ? bytes.length : n, readData: (n: number) => bytes.slice(at, at += n), readDataNonBlocking(done: (b: Uint8Array) => void, _no: unknown, n: number) { const from = at; at += n; setTimeout(() => done(bytes.slice(from, from + n)), 0); }, close() {} }; }; }, photo(2));
  await tv(page, t => t.plug(false)); await expect(at(page, 'device-removable_sda1')).toHaveCount(0); await tv(page, t => t.plug(true)); await at(page, 'device-removable_sda1').click(); await expect(names(page)).toHaveText(['相册', 'b']); await at(page, 'file-0').click(); await expect(page.locator('.photo-tile canvas')).toHaveCount(1); expect(await look()).not.toBe(first);
});
