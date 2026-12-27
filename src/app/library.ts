import { coded } from '../contracts/index.ts';
import { hostOf, isShare, isUsb, nasKey, NAS_ROOT, sortNasEntries, type NasEntry, type NasServer, type NasVideo } from '../contracts/nas.ts';
import { randomBelow } from '../media/shuffle.ts';
import { findNas, listNas } from '../platform/nas-client.ts';
import { nasShare } from '../platform/nas-share.ts';
import type { NasRecent, NasStore } from '../platform/nas-store.ts';
import { ownAddress } from '../platform/samsung.ts';
import { usb } from '../platform/usb.ts';
import { clockTime } from '../ui/dom.ts';
import { t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { openNasPlayer, type NasRun } from './nas-player.ts';
import type { ResourceOwner } from './resource-owner.ts';
import type { TvShell } from './tv-shell.ts';
/** What the pages share while the app runs. */
export interface App { shell: TvShell; store: NasStore; playable: boolean; searched: boolean; /** Plugged in when last looked. */ drives?: NasServer[]; readonly listings: Map<string, Listing>; say(text: string): void }
export interface Listing { folder: string; entries: NasEntry[] }
const KEEP_LISTINGS = 40, VIDEOS = /^(视频|影片|影像|videos?|movies?)$/i, BY_FOLDER = /^(文件夹|資料夾|folders?|by folder)$/i;
const key = (device: NasServer, folder: string) => `${device.base}|${folder}`;
/** What to tell the viewer; `usb`: the drive is most likely gone. */
export function trouble(error: unknown, device: NasServer): string {
  const words: Partial<Record<string, Word>> = { login: 'errLogin', permission: 'errPermission', timeout: 'errTimeout', unsupported: 'errUnsupported' }; return t(isUsb(device) ? 'usbGone' : words[coded(error)] ?? 'errNetwork');
}
/** The name on the card. Several drives are told apart by a number. */
export function deviceName(device: NasServer, drives: readonly NasServer[] = []): string {
  if (!isUsb(device)) return device.name; const at = drives.findIndex(d => d.base === device.base); return drives.length > 1 && at >= 0 ? t('usbNumber', at + 1) : t('usb');
}
/** One folder. A media server opens on lists by music, date and title: its first page goes straight to the video folders. */
export async function list(app: App, device: NasServer, folder: string, signal: AbortSignal, progress?: (read: number, total: number) => void): Promise<Listing> {
  let at = folder, entries = await listNas(device, folder || (device.base.startsWith('http:') ? NAS_ROOT : ''), signal, progress);
  if (!folder && device.base.startsWith('http:')) for (let depth = 0; depth < 5; depth++) {
    const next = entries.find(e => e.kind === 'folder' && (depth === 0 && VIDEOS.test(e.title) || depth > 0 && BY_FOLDER.test(e.title))) ?? (entries.length === 1 && entries[0]!.kind === 'folder' ? entries[0] : undefined); if (!next) break;
    at = next.id; entries = await listNas(device, at, signal, progress);
  }
  const listing = { folder: at, entries }; app.listings.delete(key(device, folder)); app.listings.set(key(device, folder), listing); if (app.listings.size > KEEP_LISTINGS) app.listings.delete(app.listings.keys().next().value!); return listing;
}
export const known = (app: App, device: NasServer, folder: string): Listing | undefined => app.listings.get(key(device, folder));
/** Asks every address of the TV's own network once. Media servers and shared folders are two ways into the same device. */
export async function search(signal: AbortSignal, progress: (percent: number) => void): Promise<NasServer[]> {
  const own = await ownAddress(); if (!own || signal.aborted) return [];
  // A failed search of one kind never hides what the other one found.
  const [media, shares] = await Promise.all([findNas(own, signal, progress).catch(() => []), nasShare().find(own, signal).catch(() => [])]); return [...media, ...shares];
}
export const kindOf = (device: NasServer): string => t(isUsb(device) ? 'usbNote' : isShare(device) ? 'share' : 'library');
export const filmsOf = (entries: readonly NasEntry[]): NasVideo[] => entries.filter((e): e is NasVideo => e.kind === 'video');
export const sorted = (app: App, entries: readonly NasEntry[]): NasEntry[] => sortNasEntries([...entries], app.store.view().order === 'date');
function play(app: App, video: NasVideo, run: NasRun, device: NasServer, closed: () => void, from?: number): void {
  if (!app.playable) { app.say(t('noPlayer')); return; } openNasPlayer(app.shell, video, run, { from, store: app.store, device, closed });
}
function folderRun(folder: string, films: readonly NasVideo[], first: NasVideo): NasRun {
  let at = films.indexOf(first);
  return { get label() { return films.length > 1 ? `${at + 1} / ${films.length}` : ''; }, resume: true, step: async direction => { const next = films[at + direction]; if (next) at += direction; return next; }, list: { folder, videos: films, at: () => at, choose: index => films[at = index]! } };
}
/** A video of a folder; the next ones follow in the order on the screen. */
export function playVideo(app: App, device: NasServer, folder: string, films: readonly NasVideo[], video: NasVideo, closed: () => void): void {
  const run = folderRun(folder, films, video), { at } = app.store.progress(video);
  if (app.store.view().resume !== 'ask' || !at) { play(app, video, run, device, closed); return; }
  choose(app.shell, 'resume', video.title, t('resumeAsk'), [[t('resumeFrom', clockTime(at / 1000)), () => play(app, video, run, device, closed, at)], [t('resumeStart'), () => play(app, video, run, device, closed, 0)]]);
}
/** Goes on with a half-watched video. Its folder is read again first: the address may have changed, and the next episode comes from it.
 * A USB drive may come back under another name, so every drive with that folder is asked. False: the video is gone. */
export async function playRecent(app: App, item: NasRecent, signal: AbortSignal, closed: () => void): Promise<boolean> {
  const drives = isUsb(item.device) ? await usb().drives() : [], places = isUsb(item.device) ? drives.sort((a, b) => Number(b.base === item.device.base) - Number(a.base === item.device.base)) : [item.device]; let failure: unknown, read = false;
  for (const device of places) try {
    const films = filmsOf(sorted(app, await listNas(device, item.folder, signal))), video = films.find(film => nasKey(film) === nasKey(item.video)); if (signal.aborted) return true; read = true;
    if (video) { play(app, video, folderRun(item.folder, films, video), device, closed, app.store.progress(video).at); return true; }
  } catch (error) { failure = error; }
  if (!read && (failure || !places.length)) throw failure ?? new Error('no drive');
  app.store.drop(item.video); return false;
}
/** Random picks from this folder and everything below it. False: there is nothing to pick. */
export async function playRandom(app: App, owner: ResourceOwner, device: NasServer, listing: Listing, signal: AbortSignal, closed: () => void): Promise<boolean> {
  const read = new Map<string, Promise<NasEntry[]>>([[listing.folder, Promise.resolve(listing.entries)]]), played = new Set<string>(), history: NasVideo[] = []; let at = -1;
  // The player outlives the button that started it; its reads end with the page.
  const open = (folder: string) => { let value = read.get(folder); if (!value) { value = listNas(device, folder, owner.signal).catch((error: unknown) => { if (coded(error) === 'permission') return []; throw error; }); value.catch(() => read.delete(folder)); read.set(folder, value); } return value; };
  const step = async (direction: 1 | -1): Promise<NasVideo | undefined> => {
    if (direction < 0) return at > 0 ? history[--at] : undefined; if (at + 1 < history.length) return history[++at];
    const next = await randomBelow(listing.folder, open, played) as NasVideo | undefined; if (next) { played.add(next.id); history.push(next); at = history.length - 1; } return next;
  };
  const first = await step(1); if (signal.aborted) return true; if (first) play(app, first, { get label() { return t('random'); }, resume: false, step }, device, closed); return !!first;
}
/** Also its password, unless the same machine is still listed another way. */
export async function forget(app: App, device: NasServer): Promise<void> { app.store.forget(device); app.listings.clear(); if (isShare(device)) await nasShare().logins.forget(hostOf(device.base)); }
