import { coded, DomainError } from '../contracts/index.ts';
import { hostOf, inside, isShare, isUsb, NAS_ROOT, sameVideo, sortNasEntries, type NasEntry, type NasPhoto, type NasServer, type NasVideo, type Where } from '../contracts/nas.ts';
import { randomBelow } from '../media/shuffle.ts';
import { findNas, listNas } from '../platform/nas-client.ts';
import { nasShare } from '../platform/nas-share.ts';
import type { Book, FramePlace, NasRecent, NasStore } from '../platform/nas-store.ts';
import type { Pin } from '../platform/pin.ts';
import type { PlanStore } from '../platform/plan-store.ts';
import type { Presence } from '../platform/presence.ts';
import { ownAddress } from '../platform/samsung.ts';
import type { Unlock } from '../platform/unlock.ts';
import { usb } from '../platform/usb.ts';
import { clockTime } from '../ui/dom.ts';
import { t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { openNasPlayer, type NasRun } from './nas-player.ts';
import type { ResourceOwner } from './resource-owner.ts';
import type { TvShell } from './tv-shell.ts';
/** What the pages share while the app runs. */
export interface App { shell: TvShell; store: NasStore; pin: Pin; plan: PlanStore; unlock: Unlock; /** Is the TV on a network? */ readonly connected: boolean; presence: Presence; /** Which folder of a media server lies in which, and its title. */ readonly above: Map<string, { folder: string; title: string }>; playable: boolean; searched: boolean; /** Plugged in when last looked. */ drives?: NasServer[]; readonly listings: Map<string, Listing>; say(text: string): void }
export interface Listing { folder: string; entries: NasEntry[] }
const KEEP_LISTINGS = 40, VIDEOS = /^(视频|影片|影像|v[ií]deos?|vidéos?|movies?|films?|pel[ií]culas?|ビデオ|動画|비디오|동영상)$/i, PHOTOS = /^(图片|照片|相片|圖片|pictures?|photos?|fotos?|images?|im[aá]genes|写真|画像|사진|이미지)$/i, FILMS = /^(电影|電影|movies?|films?|pel[ií]culas?|映画|영화)$/i, BY_FOLDER = /^(文件夹|資料夾|folders?|by folder|browse folders|carpetas?|por carpetas?|dossiers?|フォルダー?|폴더)$/i;
const key = (device: NasServer, folder: string) => `${device.base}|${folder}`;
/** A folder with what is known about the folders over it. */
export function whereIs(app: App, device: NasServer, folder: string): Where {
  const above: string[] = [], path: string[] = []; for (let at = app.above.get(key(device, folder)); at && above.length < 64 && !above.includes(at.folder); at = app.above.get(key(device, at.folder))) { above.push(at.folder); path.push(at.title); } return { device, folder, ...(above.length ? { above } : {}), ...(above.at(-1) === NAS_ROOT ? { path } : {}) };
}
/** One folder from the device; for a media server it is kept what lies in it. */
async function look(app: App, device: NasServer, folder: string, signal: AbortSignal, progress?: (read: number, total: number) => void): Promise<NasEntry[]> {
  const entries = await listNas(device, folder, signal, progress); if (device.base.startsWith('http:')) for (const entry of entries) if (entry.kind === 'folder') app.above.set(key(device, entry.id), { folder, title: entry.title }); return entries;
}
/** Where a chosen folder is now. A media server that was set up anew has other numbers, so once a session the folder is looked for by its names. Undefined: it is gone. */
export async function present<T extends Where>(app: App, place: T, signal: AbortSignal): Promise<T | undefined> {
  const { device, path } = place, now = whereIs(app, device, place.folder); if (!path || now.path && inside(now, place) && inside(place, now)) return place;
  let folder = NAS_ROOT; const find = (title: string) => [...app.above].find(([id, at]) => at.folder === folder && at.title === title && id.startsWith(`${device.base}|`))?.[0].slice(device.base.length + 1);
  for (const title of [...path].reverse()) { let next = find(title); if (next === undefined) { await readFolder(app, device, folder, signal); next = find(title); } if (next === undefined) return undefined; folder = next; }
  const at = whereIs(app, device, folder); app.store.meet([at]); return { ...place, ...at };
}
/** What to tell the viewer; `usb`: the drive is most likely gone. */
export function trouble(error: unknown, device: NasServer): string {
  const words: Partial<Record<string, Word>> = { login: 'errLogin', permission: 'errPermission', timeout: 'errTimeout', unsupported: 'errUnsupported' }; return t(isUsb(device) ? 'usbGone' : words[coded(error)] ?? 'errNetwork');
}
/** The name on the card. Several drives are told apart by a number. */
export function deviceName(device: NasServer, drives: readonly NasServer[] = []): string {
  if (!isUsb(device)) return device.name; const at = drives.findIndex(d => d.base === device.base); return drives.length > 1 && at >= 0 ? t('usbNumber', at + 1) : t('usb');
}
/** Reads one folder. A device that does not answer is told within seconds; `pressed`: the viewer asks for it now, so one that was gone is asked anew. */
export async function readFolder(app: App, device: NasServer, folder: string, signal: AbortSignal, pressed = false): Promise<NasEntry[]> { return reading(app, device, pressed, () => look(app, device, folder, signal)); }
async function reading<T>(app: App, device: NasServer, pressed: boolean, read: () => Promise<T>): Promise<T> {
  if (!await app.presence.here(device, pressed && app.presence.away(device) ? 0 : undefined)) throw new DomainError('network'); const found = await read(); app.presence.heard(device); return found;
}
/** From a media server's first page to the real folders of one kind. */
async function enter(app: App, device: NasServer, kind: RegExp, signal: AbortSignal, progress?: (read: number, total: number) => void): Promise<Listing> {
  let at = NAS_ROOT, entries = await look(app, device, at, signal, progress);
  for (let depth = 0; depth < 5; depth++) {
    const next = entries.find(e => e.kind === 'folder' && (depth === 0 && kind.test(e.title) || depth > 0 && BY_FOLDER.test(e.title))) ?? (entries.length === 1 && entries[0]!.kind === 'folder' ? entries[0] : undefined); if (!next) break;
    at = next.id; entries = await look(app, device, at, signal, progress);
  }
  return { folder: at, entries };
}
/** Where a media server keeps its photos; undefined when it has no place for them. */
export async function photoFolder(app: App, device: NasServer, signal: AbortSignal): Promise<string | undefined> { const { folder } = await enter(app, device, PHOTOS, signal); return folder === NAS_ROOT ? undefined : folder; }
/** Every device once: a media server and the shared folders of the same machine hold the same files, so the folders are asked only when the server has nothing.
 * When only one of the two has private folders, only that one counts, or the other would show them. `lost`: the first device that could not be read. */
async function everywhere(app: App, signal: AbortSignal, find: (device: NasServer) => Promise<FramePlace[]>): Promise<{ places: FramePlace[]; lost?: { device: NasServer; error: unknown } }> {
  const secret = app.store.range('private').places.map(p => p.device.base), ways = [...await usb().drives(), ...app.store.devices()].filter(d => secret.includes(d.base) || !secret.some(base => hostOf(base) === hostOf(d.base))); let lost: { device: NasServer; error: unknown } | undefined;
  const ask = async (device: NasServer) => { if (signal.aborted) return []; try { if (!await app.presence.here(device)) throw new DomainError('network'); return await find(device); } catch (error) { lost ??= { device, error }; return []; } };
  const places = (await Promise.all(ways.filter(d => !isShare(d)).map(ask))).flat(), hosts = places.map(p => hostOf(p.device.base));
  for (const device of ways) if (isShare(device) && !hosts.includes(hostOf(device.base))) places.push(...await ask(device)); return { places, ...(lost ? { lost } : {}) };
}
/** All photos, all videos or both, for a viewer who chose nothing. */
export const everything = (app: App, photos: boolean, videos: boolean, signal: AbortSignal) => everywhere(app, signal, async device => {
  if (!device.base.startsWith('http:')) return [{ device, folder: '', title: device.name }];
  const folders = [photos ? await photoFolder(app, device, signal) : undefined, videos ? (await list(app, device, '', signal)).folder : undefined]; return folders.flatMap(folder => folder === undefined ? [] : [{ ...whereIs(app, device, folder), title: device.name }]);
});
/** Folders that are named after films, at the top of a device or one step below. */
export const filmFolders = (app: App, signal: AbortSignal) => everywhere(app, signal, async device => {
  const named = ({ entries }: Listing) => entries.flatMap(e => e.kind === 'folder' && FILMS.test(e.title) ? [{ ...whereIs(app, device, e.id), title: e.title }] : []).filter(p => !app.store.hidden(p));
  const top = await list(app, device, '', signal), found = named(top); if (found.length) return found;
  for (const entry of top.entries.filter(e => e.kind === 'folder').slice(0, 30)) { if (signal.aborted) break; try { found.push(...named(await list(app, device, entry.id, signal))); } catch { /* a folder this user may not open */ } } return found;
});
/** One folder. A media server opens on lists by music, date and title: its first page goes straight to the video folders. */
export async function list(app: App, device: NasServer, folder: string, signal: AbortSignal, progress?: (read: number, total: number) => void): Promise<Listing> {
  const listing = await reading(app, device, true, async () => !folder && device.base.startsWith('http:') ? enter(app, device, VIDEOS, signal, progress) : { folder, entries: await look(app, device, folder, signal, progress) }); app.listings.delete(key(device, folder)); app.listings.set(key(device, folder), listing); if (device.base.startsWith('http:')) app.store.meet([listing.folder, ...listing.entries.map(e => e.id)].map(id => whereIs(app, device, id)).filter(where => where.path)); if (app.listings.size > KEEP_LISTINGS) app.listings.delete(app.listings.keys().next().value!); return listing;
}
/** Read before; not for a drive: another one in the same port has the same name. */
export const known = (app: App, device: NasServer, folder: string): Listing | undefined => isUsb(device) ? undefined : app.listings.get(key(device, folder));
/** Asks every address of the TV's own network once. Media servers and shared folders are two ways into the same device. */
export async function search(signal: AbortSignal, progress: (percent: number) => void): Promise<NasServer[]> {
  const own = await ownAddress(); if (!own || signal.aborted) return [];
  // A failed search of one kind never hides what the other one found.
  const [media, shares] = await Promise.all([findNas(own, signal, progress).catch(() => []), nasShare().find(own, signal).catch(() => [])]); return [...media, ...shares];
}
export const kindOf = (device: NasServer): string => t(isUsb(device) ? 'usbNote' : isShare(device) ? 'share' : 'library');
export const filmsOf = (entries: readonly NasEntry[]): NasVideo[] => entries.filter((e): e is NasVideo => e.kind === 'video');
export const photosOf = (entries: readonly NasEntry[]): NasPhoto[] => entries.filter((e): e is NasPhoto => e.kind === 'photo');
export const sorted = (app: App, entries: readonly NasEntry[]): NasEntry[] => sortNasEntries([...entries], app.store.view().order === 'date');
export function play(app: App, video: NasVideo, run: NasRun, closed: () => void, from?: number): void {
  if (!app.playable) { app.say(t('noPlayer')); return; } openNasPlayer(app.shell, video, run, { from, store: app.store, closed, here: url => { const device = app.store.devices().find(d => d.base.split(':')[0] === url.split(':')[0] && hostOf(d.base) === hostOf(url)); return device ? app.presence.here(device, 0) : Promise.resolve(true); } });
}
function folderRun(where: Where, films: readonly NasVideo[], first: NasVideo): NasRun {
  let at = films.indexOf(first);
  return { get label() { return films.length > 1 ? `${at + 1} / ${films.length}` : ''; }, resume: true, where: () => where, step: async direction => { const next = films[at + direction]; if (next) at += direction; return next; }, list: { folder: where.folder, videos: films, at: () => at, choose: index => films[at = index]! } };
}
/** A video of a folder; the next ones follow in the order on the screen. */
export function playVideo(app: App, device: NasServer, folder: string, films: readonly NasVideo[], video: NasVideo, closed: () => void): void {
  const run = folderRun(whereIs(app, device, folder), films, video), { at } = app.store.progress(video);
  if (app.store.view().resume !== 'ask' || !at || app.store.kids) { play(app, video, run, closed); return; }
  choose(app.shell, 'resume', video.title, t('resumeAsk'), [[t('resumeFrom', clockTime(at / 1000)), () => play(app, video, run, closed, at)], [t('resumeStart'), () => play(app, video, run, closed, 0)]]);
}
/** Goes on with a half-watched video. Its folder is read again first: the address may have changed, and the next episode comes from it.
 * A USB drive may come back under another name, so every drive with that folder is asked. False: the video is gone. */
export async function playRecent(app: App, item: NasRecent, signal: AbortSignal, closed: () => void, book?: Book): Promise<boolean> {
  const drives = isUsb(item.device) ? await usb().drives() : [], places = isUsb(item.device) ? drives.sort((a, b) => Number(b.base === item.device.base) - Number(a.base === item.device.base)) : [item.device]; let failure: unknown, read = false;
  for (const device of places) try {
    const where = await present<Where>(app, { ...item, device }, signal); if (!where) { read = true; continue; } const films = filmsOf(sorted(app, await readFolder(app, device, where.folder, signal, true))).filter(film => !app.store.kids || app.store.forKids(where, film)), video = films.find(film => sameVideo(film, item.video)); if (signal.aborted) return true; read = true;
    if (video) { play(app, video, folderRun(where, films, video), closed, app.store.progress(video).at); return true; }
  } catch (error) { failure = error; }
  if (!read && (failure || !places.length)) throw failure ?? new Error('no drive');
  app.store.drop(item.video, book); return false;
}
/** Random picks from this folder and everything below it, but not from private folders in it. False: there is nothing to pick. */
export async function playRandom(app: App, owner: ResourceOwner, device: NasServer, listing: Listing, signal: AbortSignal, closed: () => void): Promise<boolean> {
  const secret = app.store.range('private').places, inPrivate = app.store.hidden(whereIs(app, device, listing.folder), secret), films = (entries: readonly NasEntry[]) => entries.filter(e => e.kind === 'video' || e.kind === 'folder' && (inPrivate || !app.store.hidden(whereIs(app, device, e.id), secret))), read = new Map<string, Promise<NasEntry[]>>([[listing.folder, Promise.resolve(films(listing.entries))]]), played = new Set<string>(), history: NasVideo[] = []; let at = -1;
  // The player outlives the button that started it; its reads end with the page.
  const open = (folder: string) => { let value = read.get(folder); if (!value) { value = readFolder(app, device, folder, owner.signal).then(films).catch((error: unknown) => { if (coded(error) === 'permission') return []; throw error; }); value.catch(() => read.delete(folder)); read.set(folder, value); } return value; };
  const step = async (direction: 1 | -1): Promise<NasVideo | undefined> => {
    if (direction < 0) return at > 0 ? history[--at] : undefined; if (at + 1 < history.length) return history[++at];
    const next = await randomBelow(listing.folder, open, played) as NasVideo | undefined; if (next) { played.add(next.id); history.push(next); at = history.length - 1; } return next;
  };
  const first = await step(1); if (signal.aborted) return true; if (first) play(app, first, { get label() { return t('random'); }, resume: false, step }, closed); return !!first;
}
/** Opens a chosen folder. A drive may have come back under another label. False: it is gone. */
export async function openPlace(app: App, place: FramePlace, signal: AbortSignal): Promise<boolean> {
  const at = await present(app, place, signal); if (signal.aborted) return true; if (!at) return false; const { device, folder, title } = at;
  // shortcut: with several drives it is the first one that is plugged in; look for the folder in each when somebody uses two.
  const drives = isUsb(device) ? await usb().drives() : [], now = drives.find(d => d.base === device.base) ?? drives[0] ?? device; if (!signal.aborted) await app.shell.navigate({ page: 'files', device: now, folder, title }); return true;
}
/** Also its password, unless the same machine is still listed another way. */
export async function forget(app: App, device: NasServer): Promise<void> { app.store.forget(device); app.listings.clear(); if (isShare(device)) await nasShare().logins.forget(hostOf(device.base)); }
