import { expect, type Page } from '@playwright/test';
import { photo } from '../photo-sample.ts';
import { unlockService } from '../unlock-service.ts';
export const BASE = 'http://192.168.1.20:8200', HOUR = 3600000;
const element = (id: number[], body: number[]): number[] => [...id, 0x40 | body.length >> 8, body.length & 255, ...body], words = (s: string) => [...Buffer.from(s)];
const entry = (number: number, type: number, codec: string, name: string, language = '') => element([0xae], [...element([0xd7], [number]), ...element([0x83], [type]), ...element([0x86], words(codec)), ...element([0x53, 0x6e], words(name)), ...(language ? element([0x22, 0xb5, 0x9c], words(language)) : [])]);
const mkv = (sound: string) => [...element([0x1a, 0x45, 0xdf, 0xa3], [1]), ...element([0x18, 0x53, 0x80, 0x67], element([0x16, 0x54, 0xae, 0x6b], [...entry(1, 2, sound, '', 'chi'), ...entry(2, 2, 'A_AAC', '', 'eng'), ...entry(3, 17, 'S_TEXT/UTF8', '', 'chi')]))];
const SRT = words('1\n00:00:00,000 --> 00:59:00,000\n旁边的字幕\n');
/** A drive with a series, a film with its own subtitle file, and one whose sound the TV cannot play. */
export const DRIVE = { 示例剧集: { '第10集.mkv': mkv('A_AC3'), '第2集.mkv': mkv('A_AC3'), '第1集.mkv': mkv('A_AC3') }, 空文件夹: {}, '一部名字特别长的示例影片，用来看两行文字放不放得下，后面还有导演剪辑版和修复版字样.mkv': mkv('A_AC3'), '电影.mp4': [0], '电影.zh.srt': SRT, '老片.mkv': mkv('A_DTS') };
const ENGLISH = { 'Sample series': { 'Episode 1.mkv': mkv('A_AC3'), 'Episode 2.mkv': mkv('A_AC3'), 'Episode 10.mkv': mkv('A_AC3') }, 'Family videos': {}, 'A day by the sea.mkv': mkv('A_AC3'), 'Birthday.mp4': [0], 'Mountain hike.mp4': [0] };
interface Options { english?: boolean; drive?: object; language?: string; usb?: boolean; address?: string | null; refuseFiles?: boolean; devices?: unknown[]; store?: Record<string, unknown> }
interface Tv { opened: string[]; state(): string; time(): number; rate(): number; closed(): number; chosen: string[]; exited: number; plug(on: boolean): void; tick(ms: number): void; end(): void; fail(): void; failPrepare(n: number): void; duration(ms: number): void; network(on: boolean): void; saver: number[]; sought: number }
/** The TV this app sees: player, drives, network and remote, all made up. */
export async function open(page: Page, options: Options = {}): Promise<string[]> {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(message.text())) errors.push(message.text()); });
  await page.addInitScript(({ drive, language, usb, address, refuseFiles, devices, store, hour }) => {
    if (!sessionStorage.getItem('made')) { sessionStorage.setItem('made', '1'); if (devices) localStorage.setItem('filmsofa.devices.v1', JSON.stringify(devices)); for (const [name, value] of Object.entries(store ?? {})) localStorage.setItem(name, JSON.stringify(value)); }
    Object.defineProperty(navigator, 'language', { get: () => language }); let plugged = usb;
    const find = (path: string) => { let node: unknown = { removable_sda1: drive }; for (const part of path.split('/')) node = (node as Record<string, unknown>)?.[part]; if (!plugged || !node) throw new Error('NotFoundError'); return node; };
    const filesystem = {
      listStorages: (done: (s: unknown[]) => void) => done(plugged ? [{ label: 'internal0', type: 'INTERNAL', state: 'MOUNTED' }, { label: 'removable_sda1', type: 'EXTERNAL', state: 'MOUNTED' }] : []),
      listDirectory(path: string, done: (n: string[]) => void, failed: () => void) { try { done(Object.keys(find(path) as object)); } catch { failed(); } }, isDirectory: (path: string) => !Array.isArray(find(path)), toURI: (path: string) => 'file:///opt/media/USBDriveA1' + path.slice('removable_sda1'.length),
      openFile(path: string) { const bytes = Uint8Array.from(find(path) as number[]); let at = 0; return { seek: (n: number, whence: string) => at = whence === 'END' ? bytes.length : n, readData: (n: number) => bytes.slice(at, at += n), readDataNonBlocking(done: (b: Uint8Array) => void, _no: unknown, n: number) { const from = at; at += n; setTimeout(() => done(bytes.slice(from, from + n)), 0); }, close() {} }; },
    };
    let state = 'NONE', ahead = 0, time = 0, duration = hour, rate = 1, fails = 0, closed = 0, network: (n: number) => void = () => {}, listener: { oncurrentplaytime?(n: number): void; onstreamcompleted?(): void; onerror?(v: unknown): void } = {};
    const tracks = [{ index: 1, type: 'AUDIO', extra_info: '{"language":"chi","fourCC":"AC3","channels":"6"}' }, { index: 2, type: 'AUDIO', extra_info: '{"language":"eng","fourCC":"AACL","channels":"2"}' }, { index: 3, type: 'TEXT', extra_info: '{"track_lang":"chi","fourCC":"text/plain"}' }];
    const tv = { opened: [] as string[], chosen: [] as string[], saver: [] as number[], exited: 0, sought: 0, state: () => state, time: () => time, rate: () => rate, closed: () => closed, plug(on: boolean) { plugged = on; }, tick(ms: number) { time = ms; listener.oncurrentplaytime?.(ms); }, end() { listener.onstreamcompleted?.(); }, fail() { listener.onerror?.('PLAYER_ERROR_CONNECTION_FAILED'); }, failPrepare(n: number) { fails = n; }, duration(ms: number) { duration = ms; }, network(on: boolean) { network(on ? 1 : 0); } };
    setInterval(() => { if (state === 'PLAYING') { time += 100 * rate; listener.oncurrentplaytime?.(time); } }, 100);
    Object.assign(globalThis, { tv, tizen: {
      filesystem, application: { getCurrentApplication: () => ({ exit() { tv.exited++; } }) }, tvinputdevice: { getSupportedKeys: () => [{ name: 'MediaPlayPause', code: 10252 }, { name: 'MediaFastForward', code: 417 }], registerKey() {} },
      systeminfo: { getPropertyValue: (name: string, ok: (v: unknown) => void, no: () => void) => name === 'WIFI_NETWORK' && address ? ok({ status: 'ON', ipAddress: address }) : no() },
    }, webapis: {
      network: { NetworkState: { GATEWAY_DISCONNECTED: 0, GATEWAY_CONNECTED: 1 }, isConnectedToGateway: () => true, addNetworkStateChangeListener(f: (n: number) => void) { network = f; return 1; } },
      appcommon: { AppCommonScreenSaverState: { SCREEN_SAVER_ON: 1, SCREEN_SAVER_OFF: 0 }, setScreenSaver(value: number, done?: () => void) { tv.saver.push(value); done?.(); } },
      avplay: {
        getState: () => state, getDuration: () => ahead ? 0 : duration, open(url: string) { ahead = 0; if (state !== 'NONE') throw new Error('a second decoder'); tv.opened.push(url); state = 'IDLE'; time = 0; rate = 1; if (refuseFiles && url.startsWith('/')) fails = 1; }, setListener(l: typeof listener) { listener = l; }, setDisplayRect() {}, setDisplayMethod(mode: string) { tv.chosen.push(mode); }, setStreamingProperty(_name: string, value: string) { ahead = Number(value); },
        prepareAsync(done: () => void, no: (e: unknown) => void) { const mine = closed; setTimeout(() => { if (closed !== mine) return; /* closed meanwhile */ if (fails > 0) { fails--; no({ name: 'NotSupportedError' }); return; } /* with a start place the TV stays IDLE and tells no time or length until it plays */ if (!ahead) state = 'READY'; done(); }, 0); }, play() { state = 'PLAYING'; if (!ahead) return; time = ahead; ahead = 0; /* it refuses that for a file it opens itself */ if (tv.opened.at(-1)!.startsWith('/')) setTimeout(() => tv.fail(), 0); }, pause() { state = 'PAUSED'; }, seekTo(ms: number, done: () => void) { tv.sought++; setTimeout(() => { time = ms; if (state === 'PLAYING' || state === 'PAUSED') listener.oncurrentplaytime?.(ms); /* the TV tells no time before it plays */ done(); }, 10); },
        setSpeed(n: number) { rate = n; }, stop() { state = 'IDLE'; }, close() { state = 'NONE'; closed++; }, getTotalTrackInfo: () => tracks, getCurrentStreamInfo: () => tracks.slice(0, 1), setSelectTrack(type: string, index: number) { tv.chosen.push(type + index); },
      },
    } });
  }, { drive: options.drive ?? (options.english ? ENGLISH : DRIVE), language: options.language ?? 'zh-CN', usb: options.usb ?? false, address: options.address ?? null, refuseFiles: options.refuseFiles ?? false, devices: options.devices, store: options.store, hour: HOUR });
  await page.goto('/'); await page.evaluate(() => { document.getElementById('av-player')!.style.visibility = 'hidden'; }); return errors;
}
export const tv = <T>(page: Page, use: (tv: Tv) => T): Promise<T> => page.evaluate(`(${use.toString()})(globalThis.tv)`) as Promise<T>;
export const at = (page: Page, id: string) => page.locator(`[data-focus-id="${id}"]`);
export const press = async (page: Page, ...keys: string[]) => { for (const key of keys) await page.keyboard.press({ ok: 'Enter', back: 'Escape', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[key] ?? key); };
/** The page for choosing what one of the first page's cards plays. */
export const choosing = async (page: Page, which: 'photos' | 'videos' | 'films') => { await at(page, 'home-set').click(); await at(page, `card-${which}`).click(); await expect(at(page, 'frame-places')).toBeVisible(); };
/** A line behind “More” of a folder. */
export const more = async (page: Page, name: string) => { await at(page, 'files-more').click(); await page.getByRole('dialog').getByRole('button', { name }).click(); };
export const playing = (page: Page) => expect.poll(() => tv(page, t => t.state())).toBe('PLAYING');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const folder = (id: string, title: string) => `<container id="${id}"><dc:title>${title}</dc:title></container>`;
const video = (id: string, title: string, date = '2026-01-01') => `<item id="${id}"><dc:title>${title}</dc:title><dc:date>${date}T08:00:00</dc:date><res protocolInfo="http-get:*:image/jpeg:DLNA.ORG_PN=JPEG_TN">${BASE}/Thumbnails/${id}.jpg</res><res duration="1:00:00.000" resolution="1920x1080" protocolInfo="http-get:*:video/mp4:*">${BASE}/MediaItems/${id}.mp4</res></item>`;
const picture = (id: string, title: string) => `<item id="${id}"><dc:title>${title}</dc:title><res protocolInfo="http-get:*:image/jpeg:*">${BASE}/MediaItems/${id}.jpg</res></item>`;
const shelves: Record<string, string[]> = { '0': [folder('1', 'Music'), folder('3', 'Pictures'), folder('2', 'Videos')], '3': [folder('32', 'Folder')], '32': [picture('p1', '合影'), picture('p2', '日出')], '2': [folder('20', 'Folder')], '20': [folder('30', '示例剧集'), folder('31', '家庭录像'), video('v9', '单独视频')], '30': [video('v10', '第10集'), video('v2', '第2集', '2026-03-01'), video('v1', '第1集')], '31': Array.from({ length: 30 }, (_, i) => video(`h${i}`, `录像 ${i + 1}`)) };
const englishShelves: typeof shelves = { ...shelves, '20': [folder('31', 'Family videos'), folder('30', 'Sample series')], '31': ['A day by the sea', 'Birthday', 'Camping', 'First snow', 'Garden party', 'Holiday, part 1', 'Holiday, part 2', 'Mountain hike', ...Array.from({ length: 22 }, (_, i) => `Trip ${i + 1}`)].map((title, i) => video(`h${i}`, title)) };
/** A media server at one address, `base`; every other address refuses. */
export async function mediaServer(page: Page, state: { down: boolean; base?: string; /** Folders that have another number now. */ numbers?: Record<string, string> } = { down: false }, english = false): Promise<string[]> {
  const asked: string[] = []; await page.route(/^http:\/\/192\.168\.1\.\d+:(8200|9000)\//, async route => {
    const url = route.request().url(), headers = { 'Access-Control-Allow-Origin': '*' }, base = state.base ?? BASE; asked.push(url); if (state.down || !url.startsWith(base)) return route.abort();
    if (/MediaItems.*jpg$/.test(url)) return route.fulfill({ headers, contentType: 'image/jpeg', body: Buffer.from(photo(1, '2024:05:03 18:20:00', url.includes('p1'))) });
    if (url.endsWith('.jpg')) { const hue = [...url].reduce((n, c) => n + c.charCodeAt(0) * 7, 0) % 360; return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="hsl(${hue} 35% 38%)"/><circle cx="240" cy="60" r="34" fill="hsl(${hue} 50% 70%)"/><path d="M0 180 110 80 200 180ZM140 180 230 110 320 180Z" fill="hsl(${hue} 40% 22%)"/></svg>` }); }
    if (url.endsWith('/rootDesc.xml')) return route.fulfill({ headers, contentType: 'text/xml', body: `<root><device><friendlyName>${english ? 'Home NAS' : '客厅 NAS'}</friendlyName><UDN>uuid:1b2c-sample</UDN><service><serviceType>urn:schemas-upnp-org:service:ContentDirectory:1</serviceType><controlURL>/ctl/ContentDir</controlURL></service></device></root>` });
    const { numbers = {} } = state, id = /<ObjectID>([^<]*)</.exec(route.request().postData() ?? '')?.[1] ?? '', rows = ((english ? englishShelves : shelves)[Object.keys(numbers).find(old => numbers[old] === id) ?? id] ?? []).map(row => row.replace(/^(<container id=")([^"]*)/, (_, start: string, old: string) => start + (numbers[old] ?? old))); return route.fulfill({ headers, contentType: 'text/xml', body: `<Result>${esc(`<DIDL-Lite>${rows.join('').split(BASE).join(base)}</DIDL-Lite>`)}</Result><NumberReturned>${rows.length}</NumberReturned><TotalMatches>${rows.length}</TotalMatches>` });
  }); return asked;
}
/** Shared folders on a computer that wants a name and a password. The real worker is tested on its own against a real server. */
export async function sharedFolders(page: Page, pc = '书房电脑'): Promise<void> {
  await page.route('**/nas-share-worker.js', route => route.fulfill({ contentType: 'text/javascript', body: `
    let signed = false; const folders = { '': [{ name: 'SampleDisk', folder: true }], SampleDisk: [{ name: '影片', folder: true }], 'SampleDisk/影片': [{ name: '影片 1.mkv', folder: false }, { name: '影片 2.mkv', folder: false }] };
    onmessage = ({ data }) => { if (data.ask) return; const reply = (value, issue) => postMessage({ id: data.id, value, issue });
      if (data.kind === 'find') reply([{ host: '192.168.1.30', name: '${pc}' }]); else if (data.kind === 'connect') { signed = data.login?.user === 'viewer' && data.login.password === 'secret'; reply('${pc}', signed ? undefined : 'signin'); }
      else if (data.kind === 'list') reply(folders[data.path], folders[data.path] ? undefined : 'missing'); else if (data.kind === 'play') reply('http://127.0.0.1:40340/' + 'a'.repeat(32) + '/video.mkv'); else if (data.kind === 'stop') reply(null); else reply(undefined, 'network'); };` }));
}
/** The app with an unlock service, which the real page names in the same three places. Call it before `open`. */
export async function shop(page: Page) {
  const address = 'https://unlock.example', state = { down: false, /** How far the service's clock is ahead. */ ahead: 0 }, service = await unlockService(() => Date.now() + state.ahead);
  await page.route('http://127.0.0.1:4183/', async route => { const answer = await route.fetch(), body = (await answer.text()).replace(/(connect-src [^;]*)/, `$1 ${address}`).replace('name="unlock-service" content=""', `name="unlock-service" content="${address}"`).replace('name="unlock-key" content=""', `name="unlock-key" content="${service.key}"`); await route.fulfill({ response: answer, body }); });
  await page.route(`${address}/**`, async route => { const request = route.request(); if (state.down) return route.abort(); await route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: await service.answer(request.method(), request.url(), request.headers()['authorization']?.replace('Bearer ', ''), request.postData() ?? '') }); });
  return Object.assign(service, { state, address });
}
/** What the app keeps when the free month is over, and nobody was told yet. */
export const MONTH_OVER = { 'filmsofa.plan.v1': { since: Date.UTC(2026, 0, 2), days: ['a', 'b', 'c'], over: true } };
