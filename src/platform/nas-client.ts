import { DomainError } from '../contracts/index.ts';
import { hostOf, isShare, isUsb, lanHosts, nasBases, nasBrowseBody, nasDescriptionUrl, nasUrl, parseNasDescription, parseNasListing, sortNasEntries, NAS_BROWSE_ACTION, NAS_XML_LIMIT, type NasEntry, type NasServer, type NasVideo } from '../contracts/nas.ts';
import { nasShare } from './nas-share.ts';
import { usb } from './usb.ts';
import { subtitleFile, type SubtitleFile } from '../media/subtitle-file.ts';
import { MatroskaSubtitles } from '../media/matroska-subtitles.ts';
import { matroskaTracks, type MatroskaTrack } from '../media/matroska-tracks.ts';
const PROBE_MS = 1500, ASK_MS = 3000, READ_MS = 20000, PARALLEL = 64, PAGE = 500, MAX_ENTRIES = 2000, HEAD = 262144, WORDS_LIMIT = 4194304;
/** One bounded read from the viewer's own network: no cookies, no redirects, no referrer. */
async function read(address: string, signal: AbortSignal, budgetMs: number, init: RequestInit = {}): Promise<string> { return new TextDecoder().decode(await readBytes(address, signal, budgetMs, NAS_XML_LIMIT, false, init)); }
/** `head`: the limit is where reading stops, not an error; a server that ignores Range is cut off there too. */
async function readBytes(address: string, signal: AbortSignal, budgetMs: number, limit: number, head: boolean, init: RequestInit, partial = false): Promise<Uint8Array> { return fetchBytes(nasUrl(address), signal, budgetMs, limit, head, init, partial); }
export async function fetchBytes(url: string, signal: AbortSignal, budgetMs: number, limit: number, head: boolean, init: RequestInit, partial = false): Promise<Uint8Array> {
  const controller = new AbortController(), abort = () => controller.abort();
  let late = false; const timer = setTimeout(() => { late = true; abort(); }, budgetMs);
  signal.addEventListener('abort', abort, { once: true }); if (signal.aborted) abort();
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!response.ok || !response.body || partial && response.status !== 206) throw new DomainError('network');
    const reader = response.body.getReader(), parts: Uint8Array[] = []; let size = 0;
    const joined = () => { const all = new Uint8Array(size); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };
    for (;;) {
      const part = await reader.read(); if (part.done) return joined();
      parts.push(part.value); size += part.value.length;
      if (size > limit) { if (!head) { abort(); throw new DomainError('unsupported'); } const all = joined().subarray(0, limit); abort(); return all; }
    }
  } catch (error) { throw signal.aborted ? new DomainError('cancelled') : late ? new DomainError('timeout') : error instanceof DomainError ? error : new DomainError('network'); }
  finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
}
/** Names of the audio and subtitle tracks of an MKV file; other formats tell AVPlay their languages. Nothing when it cannot be read. */
export async function nasTracks(video: NasVideo, signal: AbortSignal, relayed = false): Promise<MatroskaTrack[]> {
  if (video.format !== 'MKV') return [];
  try { return matroskaTracks(video.url.startsWith('smb:') || relayed ? await nasShare().head(video.url, signal) : video.url.startsWith('usb:') ? await usb().read(video.url, 0, HEAD) : await readBytes(video.url, signal, READ_MS / 2, HEAD, true, { headers: { Range: `bytes=0-${HEAD - 1}` } })); } catch { return []; }
}
/** the subtitles of an MKV that the TV's player cannot show; they are read from the file piece by piece. */
export async function nasSubtitles(video: NasVideo, signal: AbortSignal): Promise<MatroskaSubtitles | undefined> {
  if (video.format !== 'MKV') return undefined;
  // Every request to a media server costs a round trip, so it reads over the pictures; a share answers small reads quickly.
  return !video.url.startsWith('http:') ? MatroskaSubtitles.open((at, length) => part(video.url, at, length, signal))
    : MatroskaSubtitles.open((at, length) => readBytes(video.url, signal, READ_MS, length, true, { headers: { Range: `bytes=${at}-${at + length - 1}` } }, at > 0), HEAD, HEAD);
}
const part = (url: string, at: number, length: number, signal: AbortSignal) => url.startsWith('usb:') ? usb().read(url, at, length) : nasShare().read(url, at, length, signal);
/** The subtitle files that lie beside a video; one that cannot be read is left out. */
export async function besideSubtitles(video: NasVideo, signal: AbortSignal): Promise<SubtitleFile[]> {
  const found: SubtitleFile[] = [];
  for (const { url, name } of video.beside ?? []) try {
    const file = subtitleFile(await ownFile(url, WORDS_LIMIT, true, signal), name, /\b(cht|tc|big5|zh-?(tw|hk|hant))\b|繁/i.test(name));
    if (file) { const language = /(?:^|[ ._-])([a-z]{2,3})$/i.exec(name)?.[1]?.toLowerCase() ?? ''; found.push({ ...file, track: { ...file.track, language } }); }
  } catch { if (signal.aborted) break; }
  return found;
}
export const PHOTO_LIMIT = 67108864; const PHOTO_HEAD = 131072, PIECE = 4194304;
/** A whole photo, or only its start, where the camera writes its facts and a small copy. */
export async function photoBytes(url: string, signal: AbortSignal, head = false): Promise<Uint8Array> {
  const limit = head ? PHOTO_HEAD : PHOTO_LIMIT; return url.startsWith('http:') ? readBytes(url, signal, READ_MS * 2, limit, head, head ? { headers: { Range: `bytes=0-${limit - 1}` } } : {}) : ownFile(url, limit, head, signal);
}
/** Opened for this alone and closed after it, so the film that is being read keeps its own. `head`: the start is enough. */
async function ownFile(url: string, limit: number, head: boolean, signal: AbortSignal): Promise<Uint8Array> {
  if (url.startsWith('smb:')) return nasShare().file(url, limit, !head, signal);
  const file = usb().open(url);
  try {
    if (!head && file.size > limit) throw new DomainError('unsupported'); const all = new Uint8Array(Math.min(file.size, limit));
    for (let at = 0; at < all.length; at += PIECE) { if (signal.aborted) throw new DomainError('cancelled'); all.set(await file.read(at, Math.min(PIECE, all.length - at)), at); } return all;
  } finally { file.close(); }
}
async function describe(base: string, signal: AbortSignal, budgetMs: number): Promise<NasServer> { return parseNasDescription(await read(nasDescriptionUrl(base), signal, budgetMs), base); }
/** Is the device there? Asked twice, since a TV without a cable loses one question now and then. A media server answers with what it says about itself;
 * another machine that got its address is not it. */
export async function askNas(server: NasServer): Promise<NasServer | undefined> {
  if (isUsb(server)) return server;
  for (let i = 0; i < 2; i++) {
    if (isShare(server)) { if (await nasShare().answers(hostOf(server.base))) return server; continue; }
    try { const found = await describe(server.base, new AbortController().signal, ASK_MS); return server.id && server.id !== found.id && server.name !== found.name ? undefined : found; } catch { /* once more */ }
  }
  return undefined;
}
/** The first service that answers at a typed address; the ports are asked in preference order. */
export async function connectNas(typed: string, signal: AbortSignal): Promise<NasServer> {
  const answers = await Promise.allSettled(nasBases(typed).map(base => describe(base, signal, READ_MS / 2)));
  const found = answers.find(a => a.status === 'fulfilled'); if (found) return found.value;
  throw (answers[0] as PromiseRejectedResult).reason;
}
/** Asks every address of the TV's own /24 once, only when the viewer presses 查找. One entry per device. */
export async function findNas(address: string, signal: AbortSignal, progress: (percent: number) => void): Promise<NasServer[]> {
  const hosts = lanHosts(address), found = new Map<string, NasServer>(); let next = 0, done = 0;
  await Promise.all(Array.from({ length: PARALLEL / 2 }, async () => {
    while (next < hosts.length && !signal.aborted) {
      const host = hosts[next++]!, answers = await Promise.allSettled(nasBases(host).map(base => describe(base, signal, PROBE_MS)));
      const server = answers.find(a => a.status === 'fulfilled'); if (server) found.set(host, server.value);
      progress(Math.floor(++done * 100 / hosts.length));
    }
  }));
  if (signal.aborted) throw new DomainError('cancelled');
  return [...found.values()];
}
export async function listNas(server: NasServer, id: string, signal: AbortSignal, progress?: (read: number, total: number) => void): Promise<NasEntry[]> {
  if (isUsb(server)) return sortNasEntries(await usb().list(server, id));
  if (isShare(server)) return sortNasEntries(await nasShare().list(server, id, signal));
  const entries: NasEntry[] = [];
  // shortcut: the first 2000 rows of one folder, add a search box if a flat folder ever holds more.
  for (let start = 0; start < MAX_ENTRIES;) {
    const page = parseNasListing(await read(server.control, signal, READ_MS, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPACTION: NAS_BROWSE_ACTION }, body: nasBrowseBody(id, start, PAGE) }), server.base);
    entries.push(...page.entries); start += page.returned;
    if (!page.returned || start >= page.total) break;
    progress?.(start, page.total);
  }
  return sortNasEntries(entries);
}
