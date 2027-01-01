import { expect, test, type Page } from '@playwright/test';
import { at, BASE, mediaServer, open, playing, press, tv } from './tv.ts';
const NAS = { base: BASE, control: BASE + '/ctl/ContentDir', name: '客厅 NAS' }, USB = { base: 'usb://removable_sda1', control: 'usb://removable_sda1', name: 'USB' };
const title = (page: Page) => page.locator('.tv-player-title'), status = (page: Page) => page.locator('.tv-player-status'), state = (page: Page) => expect.poll(() => tv(page, t => t.state())), layers = (page: Page) => page.locator('#overlays>section');
const hide = (page: Page, hidden: boolean) => page.evaluate(hidden => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
/** The first episode plays. */
const series = async (page: Page) => { await open(page, { usb: true }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'down', 'ok'); await expect(page.locator('h1')).toHaveText('示例剧集'); await press(page, 'ok'); await playing(page); await expect(at(page, 'nas-toggle')).toBeFocused(); };
/** Back hides the controls as five quiet seconds do. */
const watch = async (page: Page) => { await expect(at(page, 'nas-toggle')).toBeEnabled(); await press(page, 'back'); await expect(page.locator('.vod-controls-hidden')).toHaveCount(1); };
/** Nothing else may happen on the next OK than a pause. */
const pauses = async (page: Page, name: string) => { await expect(at(page, 'nas-toggle')).toBeFocused(); await press(page, 'ok'); await state(page).toBe('PAUSED'); await expect(title(page)).toHaveText(name); await expect(layers(page)).toHaveCount(1); };

test('OK pauses the next episode that began by itself while the controls were hidden', async ({ page }) => { await series(page); await watch(page); await tv(page, t => t.end()); await expect(title(page)).toHaveText('第2集'); await playing(page); await pauses(page, '第2集'); });
test('OK does nothing while a video opens', async ({ page }) => {
  await series(page); await page.evaluate(() => { const p = (globalThis as any).webapis.avplay, was = p.prepareAsync; p.prepareAsync = (...all: unknown[]) => setTimeout(() => was(...all), 1500); }); await watch(page); await tv(page, t => t.end()); await expect(title(page)).toHaveText('第2集'); await expect(status(page)).toHaveText('正在打开视频');
  await press(page, 'ok'); await page.waitForTimeout(300); await expect(layers(page)).toHaveCount(1); await press(page, 'ok'); await playing(page); await expect(title(page)).toHaveText('第2集'); await pauses(page, '第2集');
});
test('OK pauses after another app was in front', async ({ page }) => {
  await series(page); await press(page, 'right', 'ok'); await expect(title(page)).toHaveText('第2集'); await playing(page); await expect(at(page, 'nas-next')).toBeFocused(); await press(page, 'left'); await watch(page);
  await hide(page, true); await state(page).toBe('NONE'); await page.waitForTimeout(400); await hide(page, false); await playing(page); await pauses(page, '第2集');
});
test('OK pauses after the connection came back', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS] }); await at(page, 'device-http-192-168-1-20-8200').click(); await page.getByRole('button', { name: /^文件夹 示例剧集/ }).click(); await expect(page.locator('h1')).toHaveText('示例剧集'); await at(page, 'file-1').click(); await playing(page); await tv(page, t => t.tick(600000)); await expect(page.locator('.tv-player-time')).toContainText('10:0');
  await watch(page); await tv(page, t => t.fail()); await expect(status(page)).toContainText('正在重新连接'); await playing(page); await pauses(page, '第2集');
});
test('at the very end OK watches again', async ({ page }) => {
  await open(page, { usb: true, drive: { 'a.mp4': [0] } }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'ok'); await playing(page); await watch(page); await tv(page, t => t.end()); await expect(status(page)).toHaveText('已全部播完'); await expect(at(page, 'nas-retry')).toBeFocused(); await press(page, 'ok'); await playing(page); await pauses(page, 'a');
});
for (const [how, pause] of [['OK', (page: Page) => press(page, 'ok')], ['the Pause key', (page: Page) => page.evaluate(() => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 10252, bubbles: true } as KeyboardEventInit)))]] as const) test(`paused by ${how}, the next OK plays on and never changes the episode`, async ({ page }) => {
  await series(page); await expect(at(page, 'nas-next')).toBeEnabled(); await press(page, 'right', 'ok'); await expect(title(page)).toHaveText('第2集'); await playing(page); await expect(at(page, 'nas-next')).toBeFocused(); await watch(page); await pause(page); await state(page).toBe('PAUSED'); await expect(at(page, 'nas-toggle')).toBeFocused(); await press(page, 'ok'); await playing(page); await expect(title(page)).toHaveText('第2集');
});
test('films from several folders: Next keeps the place of the first one, and it can be continued', async ({ page }) => {
  await open(page, { usb: true, drive: { A: { 'a.mp4': [0] }, B: { 'b.mp4': [0] } }, store: { 'filmsofa.ranges.v1': { videos: { places: ['A', 'B'].map(folder => ({ device: USB, folder, title: folder })), order: 'name' } } } }); await at(page, 'home-videos').focus(); await press(page, 'ok'); await playing(page); await expect(title(page)).toHaveText('a'); await tv(page, t => t.tick(600000)); await expect(page.locator('.tv-player-time')).toContainText('10:0');
  await press(page, 'right', 'ok'); await expect(title(page)).toHaveText('b'); await playing(page); expect(await page.evaluate(() => JSON.parse(localStorage['filmsofa.recent.v1']).find((r: { video: { title: string } }) => r.video.title === 'a').folder)).toBe('A');
  await press(page, 'back', 'back'); await expect(layers(page)).toHaveCount(0); await page.locator('.frame', { hasText: 'a' }).first().click(); await playing(page); await expect(title(page)).toHaveText('a'); await expect(status(page)).toContainText('已从 10:0');
});
const broken = (page: Page) => tv(page, t => t.failPrepare(99));
test('the last video cannot be played: the reason stays, and nothing is promised', async ({ page }) => {
  await open(page, { usb: true, drive: { 'a.mp4': [0], 'b.mp4': [0] } }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await broken(page); await at(page, 'file-1').click(); await expect(status(page)).toHaveText('电视放不了这个视频的格式，请换一个视频'); await expect(at(page, 'nas-retry')).toBeFocused(); await page.waitForTimeout(4600); await expect(status(page)).toHaveText('电视放不了这个视频的格式，请换一个视频');
  await press(page, 'back'); await expect(layers(page)).toHaveCount(0); await at(page, 'file-0').click(); await expect(status(page)).toHaveText('电视放不了这个视频的格式，请换一个视频。马上播放下一个'); await expect(title(page)).toHaveText('b'); await expect(status(page)).toHaveText('电视放不了这个视频的格式，请换一个视频');
});
test('shuffle finds nothing after a video that cannot be played: the reason is said again, not that all were played', async ({ page }) => {
  await open(page, { usb: true, drive: { A: { 'a.mp4': [0] } } }); await press(page, 'ok'); await broken(page); await at(page, 'files-random').click(); await expect(status(page)).toContainText('马上播放下一个'); await expect(status(page)).toHaveText('电视放不了这个视频的格式，请换一个视频', { timeout: 6000 }); await expect(at(page, 'nas-retry')).toBeFocused();
});
test('in kids mode a video that cannot be played closes by itself, also the last one', async ({ page }) => {
  await open(page, { usb: true, drive: { A: { 'a.mp4': [0] } }, store: { 'filmsofa.kids.v1': true, 'filmsofa.ranges.v1': { kids: { places: [{ device: USB, folder: 'A', title: 'A' }] } } } }); await broken(page); await at(page, 'kids-0').click(); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'ok');
  await expect(page.locator('.vod-panel > .status')).toHaveClass(/sorry/); await expect(status(page)).not.toContainText('马上播放下一个'); await expect(layers(page)).toHaveCount(0, { timeout: 7000 });
});
/** Every list of the media server takes its time from now on. */
const slowly = (page: Page, ms: number) => page.route(BASE + '/ctl/ContentDir', async route => { await new Promise(done => setTimeout(done, ms)); await route.fallback(); });
test('a video that is opened during the search for a random one stays alone', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS] }); await at(page, 'device-http-192-168-1-20-8200').click(); await expect(at(page, 'file-0')).toBeVisible(); const before = await page.locator('.status').textContent(); await slowly(page, 1200); await page.evaluate(() => { Math.random = () => 0.5; });
  await at(page, 'files-random').click(); await expect(page.locator('.status')).not.toHaveText(before!); await page.getByRole('button', { name: /^单独视频/ }).click(); await playing(page); await page.waitForTimeout(2800); expect(await tv(page, t => t.opened)).toEqual([`${BASE}/MediaItems/v9.mp4`]); await expect(page.locator('.tv-player')).toHaveCount(1);
  await press(page, 'back', 'back'); await expect(page.locator('.tv-player')).toHaveCount(0); await expect(page.locator('.status')).toHaveText(before!);
});
test('Back on the first page ends the search, and no video starts after it', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS] }); await slowly(page, 700); const status = page.locator('.status').first(); await at(page, 'home-videos').click(); await expect(status).toContainText('正在'); await press(page, 'back'); await expect(status).toHaveText(''); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(3500); expect(await tv(page, t => t.opened)).toEqual([]); await expect(at(page, 'home-videos')).toBeFocused(); await press(page, 'back'); await expect(page.getByRole('dialog')).toContainText('退出 FilmSofa？');
});
test('the photo frame does not begin a video while another app is in front', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS], store: { 'filmsofa.frame.v1': { places: [{ device: NAS, folder: '31', title: 'x' }], kinds: 'both', order: 'name', seconds: 5 } } }); await slowly(page, 800); await at(page, 'home-frame').click(); await expect(page.locator('.photos')).toHaveCount(1);
  await hide(page, true); await page.waitForTimeout(2500); expect(await tv(page, t => t.opened)).toEqual([]); await hide(page, false); await playing(page);
});
test('a drive that was pulled out: Retry says so and waits, and never goes on to other episodes', async ({ page }) => {
  await series(page); const first = (await tv(page, t => t.opened)).length; await tv(page, t => t.tick(600000)); await tv(page, t => { t.plug(false); t.failPrepare(99); t.fail(); }); await expect(at(page, 'nas-retry')).toBeFocused();
  await press(page, 'ok'); await expect(page.locator('.tv-player-status')).toContainText('找不到这个 U 盘'); await page.waitForTimeout(5000); await expect(at(page, 'nas-retry')).toBeFocused(); expect(new Set((await tv(page, t => t.opened)).slice(first - 1).map(url => url.split('/').pop())).size).toBe(1);
  await tv(page, t => { t.plug(true); t.failPrepare(0); }); await press(page, 'ok'); await playing(page); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(590000);
});
const children = (place: object) => ({ 'filmsofa.kids.v1': true, 'filmsofa.ranges.v1': { kids: { places: [place] } } });
test('children: Back ends the search for a video', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS], store: children({ device: NAS, folder: '30', title: '示例剧集' }) }); await slowly(page, 900);
  await at(page, 'kids-pick').click(); await expect(page.locator('.kids .busy')).toHaveCount(1); await press(page, 'back'); await expect(page.locator('.kids .busy')).toHaveCount(0); await page.waitForTimeout(2500); expect(await tv(page, t => t.opened)).toEqual([]); await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('children: with the drive gone the player says so and closes by itself', async ({ page }) => {
  await open(page, { usb: true, store: children({ device: USB, folder: '示例剧集', title: '示例剧集' }) }); await at(page, 'kids-0').click(); await at(page, 'file-0').click(); await playing(page);
  const count = async () => (await tv(page, t => t.opened)).length, before = await count(); await tv(page, t => { t.plug(false); t.failPrepare(99); t.fail(); }); await expect(status(page)).toContainText('找不到这个 U 盘'); await expect(page.locator('.tv-player')).toHaveCount(0, { timeout: 8000 }); expect(await count() - before).toBeLessThan(2);
});
test('a private folder that is gone from the media server is told, and nothing else opens in its place', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS], store: { 'filmsofa.ranges.v1': { private: { places: [{ device: NAS, folder: '31', title: '旧片', above: ['20', '2', '0'], path: ['旧片', 'Folder', 'Videos'] }] } } } });
  await at(page, 'home-private').click(); for (let twice = 0; twice < 2; twice++) for (const digit of '1357') await at(page, `pin-${digit}`).click(); await at(page, 'private-0').click(); await expect(page.locator('.status')).toHaveText('这个文件夹已经不在原来的地方了'); await expect(page.locator('h1')).toHaveText('私密内容');
});
