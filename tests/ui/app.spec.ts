import { expect, test, type Page } from '@playwright/test';
import { at, BASE, HOUR, mediaServer, more, open, playing, press, sharedFolders, tv } from './tv.ts';
const NAS = { base: BASE, control: BASE + '/ctl/ContentDir', name: '客厅 NAS' }, PC = { base: 'smb://192.168.1.30', control: 'smb://192.168.1.30', name: '书房电脑' };
const recent = (title: string, extra: object = {}) => ({ kind: 'video', id: 'x', title, url: `${BASE}/MediaItems/x.mp4`, durationMs: HOUR, resolution: '1920×1080', format: 'MP4', picture: '', date: '', ...extra });
const opened = (page: Page) => tv(page, t => t.opened);

test('with nothing at home the first page says what to do, and Back asks before the app ends', async ({ page }) => {
  const errors = await open(page); await expect(page.getByText('插上 U 盘或移动硬盘')).toBeVisible(); await expect(at(page, 'device-add')).toBeFocused();
  await press(page, 'back'); await expect(page.getByRole('dialog')).toContainText('退出 FilmSofa？'); expect(await tv(page, t => t.exited)).toBe(0);
  await press(page, 'back'); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(at(page, 'device-add')).toBeFocused();
  await press(page, 'back', 'down', 'ok'); await expect(page.getByRole('dialog')).toHaveCount(0); expect(await tv(page, t => t.exited)).toBe(0);
  await press(page, 'back', 'ok'); await expect.poll(() => tv(page, t => t.exited)).toBe(1); expect(errors).toEqual([]);
});
test('a plugged-in drive appears by itself; three presses play, one press continues, and Back returns to the same file', async ({ page }) => {
  const errors = await open(page); await expect(at(page, 'device-add')).toBeFocused(); await tv(page, t => t.plug(true)); await expect(at(page, 'device-removable_sda1')).toBeFocused(); await expect(page.locator('.hints')).toBeHidden();
  await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await expect(page.locator('.status')).toHaveText('2 个文件夹 · 3 个视频'); await expect(page.locator('.row-name').first()).toHaveText('空文件夹');
  await press(page, 'down', 'ok'); await expect(page.locator('h1')).toHaveText('示例剧集'); await expect(page.locator('.row-name')).toHaveText(['第1集', '第2集', '第10集']); await expect(at(page, 'file-0')).toBeFocused();
  await press(page, 'ok'); await playing(page); expect(await opened(page)).toEqual(['/opt/media/USBDriveA1/示例剧集/第1集.mkv']); await expect(at(page, 'nas-toggle')).toBeFocused(); expect(await tv(page, t => t.saver.at(-1))).toBe(0);
  await tv(page, t => t.tick(600000)); await expect(page.locator('.tv-player-time')).toContainText('10:0'); await press(page, 'back', 'back'); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(at(page, 'file-0')).toBeFocused(); await expect(at(page, 'file-0')).toContainText('看到 10:0');
  await press(page, 'back'); await expect(at(page, 'file-1')).toBeFocused(); await press(page, 'back'); await expect(at(page, 'device-removable_sda1')).toBeFocused();
  await press(page, 'up', 'up'); await expect(at(page, 'recent-0')).toBeFocused(); await expect(at(page, 'recent-0')).toContainText('第1集'); await press(page, 'ok'); await playing(page); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(600000); await expect(page.locator('.tv-player-status')).toContainText('已从 10:0');
  await tv(page, t => t.end()); await expect(page.locator('.tv-player-title')).toHaveText('第2集'); await playing(page); await press(page, 'back', 'back'); await expect(at(page, 'recent-0')).toBeFocused(); expect(errors).toEqual([]);
});
test('a drive that is pulled out disappears, and an open folder says what to do', async ({ page }) => {
  await open(page, { usb: true }); await expect(at(page, 'device-removable_sda1')).toBeFocused(); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await tv(page, t => t.plug(false));
  await more(page, '刷新'); await expect(page.locator('.status')).toContainText('请重新插好'); await expect(at(page, 'files-again')).toBeFocused();
  await tv(page, t => t.plug(true)); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await tv(page, t => t.plug(false)); await press(page, 'back'); await expect(at(page, 'device-add')).toBeFocused(); await expect(at(page, 'device-removable_sda1')).toHaveCount(0);
});
test('a file the TV refuses, and DTS sound, come through the app instead', async ({ page }) => {
  await sharedFolders(page); await open(page, { usb: true, refuseFiles: true }); await press(page, 'ok'); await page.getByRole('button', { name: /^电影/ }).click(); await playing(page);
  expect(await opened(page)).toEqual(['/opt/media/USBDriveA1/电影.mp4', `http://127.0.0.1:40340/${'a'.repeat(32)}/video.mkv`]);
});
test('DTS on a drive goes through the app at once', async ({ page }) => {
  await sharedFolders(page); await open(page, { usb: true }); await press(page, 'ok'); await page.getByRole('button', { name: /^老片/ }).click(); await playing(page); expect(await opened(page)).toEqual([`http://127.0.0.1:40340/${'a'.repeat(32)}/video.mkv`]);
});
test('the subtitle file beside a video is shown and moved in time from the settings', async ({ page }) => {
  await open(page, { usb: true }); await press(page, 'ok'); await page.getByRole('button', { name: /^电影/ }).click(); await playing(page); await expect(page.locator('.nas-subs')).toContainText('旁边的字幕');
  await at(page, 'player-more').focus(); await press(page, 'ok'); await expect(at(page, 'nas-rate')).toBeFocused(); const shift = at(page, 'nas-subtitle-shift'); await expect(shift).toHaveText('字幕早晚：‹ 准时 ›');
  await shift.focus(); await press(page, 'right', 'right'); await expect(shift).toHaveText('字幕早晚：‹ 晚 1 秒 ›'); await press(page, 'left', 'left', 'left'); await expect(shift).toHaveText('字幕早晚：‹ 早 0.5 秒 ›'); await press(page, 'ok'); await expect(shift).toHaveText('字幕早晚：‹ 准时 ›');
  await press(page, 'back'); await at(page, 'nas-subtitles').focus(); await press(page, 'ok'); await expect(page.locator('.vod-picker button')).toHaveText(['不显示字幕', '中文', '中文 · zh']); await at(page, 'nas-track-off').focus(); await press(page, 'ok'); await expect(page.locator('.nas-subs')).toBeEmpty();
});
test('the first start finds the devices at home, opens their videos and keeps every place on the way back', async ({ page }) => {
  await sharedFolders(page); const asked = await mediaServer(page), errors = await open(page, { address: '192.168.1.7' }); await expect(page.locator('.device .row-name')).toHaveText(['客厅 NAS', '书房电脑', '添加设备'], { timeout: 20000 }); await expect(page.locator('.device').first()).toBeFocused();
  await press(page, 'ok'); await expect(page.locator('.tile .row-name')).toHaveText(['单独视频']); await expect(page.locator('.tile-folder .row-name')).toHaveText(['家庭录像', '示例剧集']); await expect(at(page, 'file-0')).toBeFocused();
  await press(page, 'ok'); await expect(page.locator('.tile')).toHaveCount(30); await press(page, 'down', 'down', 'right'); await expect(at(page, 'file-9')).toBeFocused(); await press(page, 'ok'); await playing(page); await expect(page.locator('.tv-player-badge')).toHaveText('10 / 30'); expect(await opened(page)).toEqual([`${BASE}/MediaItems/h9.mp4`]);
  await press(page, 'back', 'back'); await expect(at(page, 'file-9')).toBeFocused(); await press(page, 'back'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'right', 'ok'); await expect(page.locator('.tile .row-name')).toHaveText(['第1集', '第2集', '第10集']);
  await at(page, 'files-order').focus(); await press(page, 'ok'); await expect(page.locator('.tile .row-name').first()).toHaveText('第2集'); await expect(at(page, 'files-order')).toBeFocused(); await expect(at(page, 'files-order')).toHaveText('最新的在前');
  expect(asked.every(url => /^http:\/\/192\.168\.1\.\d+:(8200|9000)\//.test(url))).toBe(true); expect(errors).toEqual([]);
});
test('a shared folder asks for its password only when it has to, and does not ask twice', async ({ page }) => {
  await sharedFolders(page); await open(page, { devices: [PC] }); await expect(at(page, 'device-smb-192-168-1-30')).toBeFocused(); await press(page, 'ok'); await expect(at(page, 'sign-in-user')).toBeFocused();
  await at(page, 'sign-in-user').fill('viewer'); await at(page, 'sign-in-password').fill('wrong'); await at(page, 'sign-in-connect').click(); await expect(page.locator('.form [role=status]')).toHaveText('用户名或密码不对');
  await at(page, 'sign-in-password').fill('secret'); await at(page, 'sign-in-connect').click(); await expect(page.locator('.row-name')).toHaveText(['SampleDisk']); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'ok'); await expect(page.locator('.row-name')).toHaveText(['影片']); await press(page, 'ok'); await expect(page.locator('.row-name')).toHaveText(['影片 1', '影片 2']); await expect(at(page, 'file-0')).toBeFocused();
  await press(page, 'ok'); await playing(page); await press(page, 'back', 'back'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'back', 'back', 'back'); await expect(page.locator('.home')).toBeVisible(); await at(page, 'device-smb-192-168-1-30').focus(); await press(page, 'ok'); await expect(page.locator('.row-name')).toHaveText(['SampleDisk']); await expect(page.getByRole('dialog')).toHaveCount(0); expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('secret');
});
test('a typed address is the way out when a device is not found', async ({ page }) => {
  await sharedFolders(page); await mediaServer(page); await open(page); await press(page, 'ok'); await expect(page.locator('.status')).toContainText('没有找到设备'); await expect(at(page, 'add-missing')).toBeFocused(); await press(page, 'ok'); await expect(at(page, 'manual-address')).toBeFocused();
  await at(page, 'manual-address').fill('8.8.8.8'); await at(page, 'manual-connect').click(); await expect(page.locator('.form [role=status]')).toContainText('请输入家里网络的地址'); await at(page, 'manual-address').fill('192.168.1.20'); await at(page, 'manual-connect').click();
  await expect(page.locator('.row-note')).toHaveText(['视频库', '共享文件夹']); await press(page, 'ok'); await expect(page.locator('h1')).toHaveText('客厅 NAS'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'back'); await expect(page.locator('.device .row-name')).toHaveText(['客厅 NAS', '添加设备']);
});
test('the settings: language, half-watched videos, clearing, devices, about', async ({ page }) => {
  await open(page, { devices: [NAS, PC], store: { 'filmsofa.recent.v1': [{ video: recent('看了一半'), folder: '20', device: NAS }], 'filmsofa.positions.v1': [[`看了一半|${HOUR}`, 900000, HOUR]] } });
  await expect(at(page, 'recent-0')).toContainText('还剩 45:00'); await press(page, 'up', 'right', 'ok'); await expect(page.locator('.row')).toHaveCount(11); await expect(at(page, 'settings-full')).toBeFocused(); await press(page, 'down'); await expect(at(page, 'settings-language')).toBeFocused();
  await press(page, 'ok', 'down', 'down', 'ok'); await expect(page.locator('h1')).toHaveText('Settings'); await expect(at(page, 'settings-language')).toBeFocused(); expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  await press(page, 'down', 'ok', 'down', 'ok'); await expect(at(page, 'settings-resume')).toContainText('Ask me each time'); await at(page, 'settings-clear').focus(); await press(page, 'ok'); await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused(); await press(page, 'down', 'ok'); await expect(page.locator('#feedback')).toHaveText('Watch history cleared');
  await press(page, 'down', 'ok', 'ok', 'down', 'ok'); await expect(at(page, 'settings-devices')).toContainText('1'); await press(page, 'down', 'ok'); await expect(page.getByRole('dialog')).toContainText('collects no data'); await press(page, 'back', 'back'); await expect(page.locator('.film')).toBeHidden(); await expect(page.locator('.device .row-name')).toHaveText(['书房电脑', 'Add device']);
});
test('asking first offers both places', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS], store: { 'filmsofa.view.v1': { resume: 'ask' }, 'filmsofa.positions.v1': [[`单独视频|${HOUR}`, 900000, HOUR]] } }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await at(page, 'file-2').click(); await expect(page.locator('.vod-picker button')).toHaveText(['从 15:00 继续', '从头播放']);
  await press(page, 'down', 'ok'); await playing(page); expect(await tv(page, t => t.time())).toBeLessThan(5000);
});
test('pages cover the video plane, the player leaves it open', async ({ page }) => {
  // On the TV everything behind the player element is cut out, so the page itself must be painted.
  const page0 = () => page.evaluate(() => { const s = getComputedStyle(document.getElementById('pages')!); return [s.backgroundColor, s.visibility]; });
  await open(page, { usb: true }); expect(await page0()).toEqual(['rgb(12, 21, 36)', 'visible']); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await page.getByRole('button', { name: /^电影/ }).click(); await playing(page); expect((await page0())[1]).toBe('hidden');
});
test('losing the network is said at once and does not stop a drive', async ({ page }) => {
  await open(page, { usb: true }); await expect(page.locator('#notice')).toBeHidden(); await tv(page, t => t.network(false)); await expect(page.locator('#notice')).toContainText('电视没有连上网络'); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await tv(page, t => t.network(true)); await expect(page.locator('#notice')).toBeHidden();
});
const hide = (page: Page, hidden: boolean) => page.evaluate(hidden => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
test('plugging in a drive during a video: the TV shows its own page, then the video goes on from the same place', async ({ page }) => {
  await open(page, { usb: true }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await page.getByRole('button', { name: /^电影/ }).click(); await playing(page); await tv(page, t => t.tick(600000));
  await hide(page, true); await expect.poll(() => tv(page, t => t.state())).toBe('NONE'); await page.waitForTimeout(400); expect(await tv(page, t => t.opened.length)).toBe(1);
  await hide(page, false); await playing(page); expect(await tv(page, t => t.opened.length)).toBe(2); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(599000); expect(await tv(page, t => t.time())).toBeLessThan(620000);
  // Paused stays paused, and two quick changes never open a second decoder.
  await expect(at(page, 'nas-toggle')).toBeEnabled(); await page.evaluate(() => (document.querySelector('[data-focus-id=nas-toggle]') as HTMLButtonElement).click()); await expect.poll(() => tv(page, t => t.state())).toBe('PAUSED');
  await hide(page, true); await hide(page, false); await hide(page, true); await hide(page, false); await expect.poll(() => tv(page, t => t.opened.length)).toBeGreaterThan(2); await expect(at(page, 'nas-toggle')).toBeEnabled(); await expect(at(page, 'nas-toggle')).toHaveAttribute('aria-label', '播放'); await expect(page.locator('.tv-player-time')).toContainText('10:0');
  await at(page, 'player-timeline').focus(); await press(page, 'right'); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(608000); await expect(page.locator('.tv-player-time')).toContainText('10:1');
  await page.waitForTimeout(400); expect(await tv(page, t => t.state())).not.toBe('PLAYING'); await page.evaluate(() => (document.querySelector('[data-focus-id=nas-toggle]') as HTMLButtonElement).click()); await playing(page); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(599000);
  // Back leaves as always, and the place is kept.
  await press(page, 'back', 'back'); await expect.poll(() => tv(page, t => t.state())).toBe('NONE'); await expect(page.getByRole('button', { name: /^电影/ })).toContainText('看到 10:');
  await hide(page, true); await hide(page, false); await expect(page.getByRole('button', { name: /^电影/ })).toBeVisible(); expect(await tv(page, t => t.state())).toBe('NONE');
});
test('a NAS video left paused can be moved before it plays again', async ({ page }) => {
  await mediaServer(page); await open(page, { devices: [NAS] }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await page.getByRole('button', { name: /^单独视频/ }).click(); await playing(page); await tv(page, t => t.tick(600000));
  const toggle = () => page.evaluate(() => (document.querySelector('[data-focus-id=nas-toggle]') as HTMLButtonElement).click()); await expect(at(page, 'nas-toggle')).toBeEnabled(); await toggle(); await expect.poll(() => tv(page, t => t.state())).toBe('PAUSED');
  await hide(page, true); await expect.poll(() => tv(page, t => t.state())).toBe('NONE'); await hide(page, false); const time = page.locator('.tv-player-time'); await expect(time).toContainText('10:0'); await expect(time).toContainText('/ 1:00:00'); await expect(at(page, 'nas-toggle')).toBeEnabled();
  await at(page, 'player-timeline').focus(); await press(page, 'right'); await expect(time).toContainText('10:1'); await expect(at(page, 'nas-toggle')).toHaveAttribute('aria-label', '播放'); expect(await tv(page, t => t.state())).not.toBe('PLAYING');
  await expect(at(page, 'nas-toggle')).toBeEnabled(); await toggle(); await playing(page); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(609000);
});
test('the time never drops to 0:00 while a video opens again; from the start does show the start', async ({ page }) => {
  const watch = () => page.evaluate(() => { const g = globalThis as unknown as { times: string[] }; g.times = []; new MutationObserver(() => { const text = document.querySelector('.tv-player-time')?.textContent; if (text && g.times.at(-1) !== text) g.times.push(text); }).observe(document.body, { subtree: true, childList: true, characterData: true }); }), times = () => page.evaluate(() => (globalThis as unknown as { times: string[] }).times);
  const steady = async () => { await expect.poll(async () => (await times()).length).toBeGreaterThan(1); for (const text of await times()) expect(text).toMatch(/^10:0\d \/ 1:00:00$/); };
  await mediaServer(page); await open(page, { usb: true, devices: [NAS] }); await at(page, 'device-removable_sda1').focus(); await press(page, 'ok'); await page.getByRole('button', { name: /^电影/ }).click(); await playing(page); await tv(page, t => t.tick(600000)); await expect(page.locator('.tv-player-time')).toContainText('10:0');
  await watch(); await hide(page, true); await expect.poll(() => tv(page, t => t.state())).toBe('NONE'); await hide(page, false); await playing(page); await steady();
  await expect(at(page, 'nas-restart')).toBeEnabled(); await page.evaluate(() => (document.querySelector('[data-focus-id=nas-restart]') as HTMLButtonElement).click()); await expect(page.locator('.tv-player-time')).toContainText(/^0:0\d /);
  await press(page, 'back', 'back', 'back'); await expect(at(page, 'device-removable_sda1')).toBeVisible(); await page.locator('.device').filter({ hasText: '客厅 NAS' }).click(); const film = page.getByRole('button', { name: /^单独视频/ }); await film.click(); await playing(page); await tv(page, t => t.tick(600000)); await expect(page.locator('.tv-player-time')).toContainText('10:0');
  await press(page, 'back', 'back'); await expect(film).toContainText('看到 10:0'); await watch(); await film.click(); await playing(page); await steady();
});
test('a file whose length is not known yet opens with the place it goes on from, never with 0:00', async ({ page }) => {
  await open(page, { usb: true }); await press(page, 'ok'); const film = page.getByRole('button', { name: /^电影/ }).first(); await film.click(); await playing(page); await tv(page, t => t.tick(600000)); await expect(page.locator('.tv-player-time')).toContainText('10:0'); await press(page, 'back', 'back'); await expect(film).toContainText('看到 10:0');
  await page.evaluate(() => { const g = globalThis as unknown as { times: string[] }; g.times = []; new MutationObserver(() => { const text = document.querySelector('.tv-player-time')?.textContent; if (text && g.times.at(-1) !== text) g.times.push(text); }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
  await film.click(); await playing(page); await expect(page.locator('.tv-player-time')).toHaveText(/^10:0\d \/ 1:00:00$/); const times = await page.evaluate(() => (globalThis as unknown as { times: string[] }).times); expect(times[0]).toMatch(/^10:0\d$/); for (const text of times) expect(text).toMatch(/^10:0\d( \/ 1:00:00)?$/);
});
test('a USB video that comes through the app never waits in the TV\'s own seek', async ({ page }) => {
  await sharedFolders(page); await open(page, { usb: true }); await press(page, 'ok'); await page.getByRole('button', { name: /^老片/ }).click(); await playing(page); await tv(page, t => t.tick(600000)); await expect(at(page, 'nas-toggle')).toBeEnabled();
  await at(page, 'player-timeline').focus(); await press(page, 'right'); await expect.poll(() => tv(page, t => t.opened.length)).toBe(2); await playing(page); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(609000); expect(await tv(page, t => t.sought)).toBe(0);
});
test('a moved subtitle stays moved after another app was in front', async ({ page }) => {
  await open(page, { usb: true }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await page.getByRole('button', { name: /^电影/ }).click(); await playing(page); const shift = at(page, 'nas-subtitle-shift');
  await at(page, 'player-more').focus(); await press(page, 'ok'); await expect(shift).toBeEnabled(); await shift.focus(); await press(page, 'right', 'right'); await expect(shift).toHaveText('字幕早晚：‹ 晚 1 秒 ›');
  await hide(page, true); await expect.poll(() => tv(page, t => t.state())).toBe('NONE'); await hide(page, false); await playing(page); await expect(shift).toHaveText('字幕早晚：‹ 晚 1 秒 ›');
});
test('the player: main row, seeking, sound, speed, playlist, failure and the media keys', async ({ page }) => {
  const errors = await open(page, { usb: true }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await press(page, 'down', 'ok'); await expect(page.locator('h1')).toHaveText('示例剧集'); await press(page, 'ok'); await playing(page);
  await expect(page.locator('.tv-player-primary button:visible')).toHaveCount(6); await expect.poll(() => page.locator('.tv-player-primary button:visible').evaluateAll(all => all.map(b => b.getAttribute('aria-label')))).toEqual(['上一个', '暂停', '下一个', '字幕', '声音', '设置']);
  await press(page, 'up', 'right', 'right'); await expect(page.locator('.tv-player-preview')).toBeVisible(); await press(page, 'ok', 'down'); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(19000); await expect(at(page, 'nas-toggle')).toBeFocused();
  await press(page, 'ok'); await expect.poll(() => tv(page, t => t.state())).toBe('PAUSED'); await press(page, 'ok'); await playing(page);
  await at(page, 'nas-audio').focus(); await press(page, 'ok'); await expect(page.locator('.vod-picker button')).toHaveText(['中文 · 环绕声', '英语']); await press(page, 'down', 'ok'); expect(await tv(page, t => t.chosen)).toContain('AUDIO2');
  await at(page, 'player-more').focus(); await press(page, 'ok', 'ok'); await at(page, 'vod-rate-1_5').focus(); await press(page, 'ok'); await expect(at(page, 'nas-rate')).toHaveText('播放速度：1.5×'); expect(await tv(page, t => t.rate())).toBe(1.5);
  await at(page, 'nas-playlist').focus(); await press(page, 'ok'); await expect(at(page, 'nas-play-0')).toBeFocused(); await press(page, 'down', 'down', 'ok'); await expect(page.locator('.tv-player-title')).toHaveText('第10集'); await playing(page); await expect(page.locator('#overlays>section')).toHaveCount(1); expect(await tv(page, t => t.rate())).toBe(1.5);
  await tv(page, t => t.tick(900000)); await tv(page, t => t.fail()); await expect(page.locator('.tv-player-status')).toContainText('播放断开了'); await expect(at(page, 'nas-retry')).toBeFocused(); await press(page, 'ok'); await playing(page); await expect.poll(() => tv(page, t => t.time())).toBeGreaterThan(890000); await expect(at(page, 'nas-retry')).toBeHidden(); await expect(at(page, 'nas-toggle')).toBeEnabled(); await expect(at(page, 'nas-toggle')).toHaveAttribute('aria-label', '暂停');
  await page.evaluate(() => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 10252, bubbles: true } as KeyboardEventInit))); await expect.poll(() => tv(page, t => t.state())).toBe('PAUSED'); expect(errors).toEqual([]);
});
test('speed, sound and subtitles changed in the player are for this time only, unless kept for every video', async ({ page }) => {
  const errors = await open(page, { usb: true }), chosen = () => tv(page, t => t.chosen), start = async () => { await at(page, 'file-1').click(); await playing(page); }, leave = async () => { await press(page, 'back'); if (await page.locator('.tv-player').count()) await press(page, 'back'); await expect(page.locator('.tv-player')).toHaveCount(0); };
  const change = async () => { await at(page, 'nas-audio').click(); await expect(at(page, 'nas-track-1')).toHaveText('英语'); await at(page, 'nas-track-1').click(); await expect(page.locator('#overlays>section')).toHaveCount(1); await at(page, 'nas-subtitles').click(); await at(page, 'nas-track-off').click(); await expect(page.locator('#overlays>section')).toHaveCount(1); await at(page, 'player-more').click(); await at(page, 'nas-rate').click(); await at(page, 'vod-rate-1_25').click(); await expect(at(page, 'nas-keep')).toHaveText('以后的视频都这样放'); };
  await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await page.getByRole('button', { name: '文件夹 示例剧集' }).click(); await expect(page.locator('h1')).toHaveText('示例剧集'); await start(); await at(page, 'player-more').click(); await expect(at(page, 'nas-keep')).toHaveText('以后的视频都这样放：是'); await press(page, 'back'); await expect(page.locator('#overlays>section')).toHaveCount(1); await change(); await press(page, 'back'); await leave();
  await start(); expect(await tv(page, t => t.rate())).toBe(1); await change(); await at(page, 'nas-keep').click(); await expect(at(page, 'nas-keep')).toHaveText('以后的视频都这样放：是'); await press(page, 'back'); await leave();
  await page.reload(); await at(page, 'home-settings').click(); await expect(at(page, 'settings-rate')).toContainText('1.25×'); await expect(at(page, 'settings-sound')).toContainText('英语'); await expect(at(page, 'settings-subtitles')).toContainText('不显示字幕'); await press(page, 'back'); await at(page, 'device-removable_sda1').click(); await page.getByRole('button', { name: '文件夹 示例剧集' }).click(); await expect(page.locator('h1')).toHaveText('示例剧集');
  await start(); await expect.poll(() => tv(page, t => t.rate())).toBe(1.25); await expect.poll(chosen).toContain('AUDIO2'); await at(page, 'nas-subtitles').click(); await expect(at(page, 'nas-track-off')).toHaveAttribute('aria-pressed', 'true'); expect(errors).toEqual([]);
});
test('shuffle plays from every folder below', async ({ page }) => {
  await open(page, { usb: true }); await press(page, 'ok'); await expect(at(page, 'file-0')).toBeFocused(); await at(page, 'files-random').click(); await playing(page); await expect(page.locator('.tv-player-badge')).toHaveText('随机播放'); await expect(at(page, 'nas-toggle')).toBeFocused(); await press(page, 'right', 'ok'); await expect.poll(async () => new Set(await opened(page)).size).toBe(2);
});
for (const language of ['zh-CN', 'en-US', 'es-US', 'fr-FR', 'ja-JP', 'ko-KR']) test(`every control has a name to read aloud and fits the screen (${language})`, async ({ page }) => {
  await mediaServer(page); await sharedFolders(page); await open(page, { language, usb: true, devices: [NAS, PC], address: '192.168.1.7', store: { 'filmsofa.recent.v1': [{ video: recent('看了一半'), folder: '20', device: NAS }], 'filmsofa.positions.v1': [[`看了一半|${HOUR}`, 900000, HOUR]] } });
  const look = async (where: string) => { const wrong = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-focus-id]')].filter(e => e.getClientRects().length && !e.closest('[inert]')).flatMap(e => { const r = e.getBoundingClientRect(), name = e.getAttribute('aria-label') ?? e.textContent ?? ''; return [...(name.trim() ? [] : ['no name']), ...(e.tagName === 'BUTTON' && !e.closest('.row,.tile,.frame') && !e.classList.contains('vod-wake') && e.scrollWidth > e.clientWidth + 1 ? ['cut off'] : []), ...(r.width && (r.left < 0 || r.right > 1920) && !e.closest('.strip,.devices') ? ['outside'] : [])].map(what => `${what}: ${e.dataset.focusId}`); })); expect(wrong, where).toEqual([]); };
  await expect(page.locator('.device')).toHaveCount(4); await look('home'); await at(page, 'home-set').click(); await expect(at(page, 'card-photos')).toBeFocused(); await look('cards'); await press(page, 'ok'); await expect(at(page, 'frame-places')).toBeVisible(); await look('frame'); for (const id of ['kinds', 'order', 'seconds', 'fit', 'words', 'at', 'places']) { await at(page, `frame-${id}`).click(); await expect(page.getByRole('dialog')).toBeVisible(); await look(id); await press(page, 'back'); await expect(page.getByRole('dialog')).toHaveCount(0); } await press(page, 'back', 'back'); await at(page, 'home-settings').click(); await look('settings'); for (const id of ['language', 'resume', 'rate', 'sound', 'subtitles', 'clear', 'devices', 'about']) { await at(page, `settings-${id}`).click(); await look(id); await press(page, 'back'); await expect(page.getByRole('dialog')).toHaveCount(0); }
  await press(page, 'back'); await at(page, 'device-add').click(); await expect(at(page, 'add-found-0')).toBeVisible({ timeout: 20000 }); await look('add'); await at(page, 'add-missing').click(); await look('address'); await press(page, 'back', 'back', 'back'); await at(page, 'device-removable_sda1').click(); await expect(at(page, 'file-2')).toBeVisible(); await look('files'); await at(page, 'files-more').click(); await look('more'); await press(page, 'back'); await at(page, 'file-2').click(); await playing(page); await look('player'); await at(page, 'player-more').click(); await look('player settings');
});
