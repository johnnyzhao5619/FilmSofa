import { DomainError } from './index.ts';
import { MAX_MEDIA_MS } from './media-limits.ts';
/** Where videos and photos come from: a media server or a shared folder on the viewer's own network, or a USB drive. Network addresses are private
 * IPv4 hosts only, media servers one of two fixed ports, and everything a device sends is plain data: bounded, never markup. */
const DESCRIPTIONS: Readonly<Record<string, string>> = { 8200: '/rootDesc.xml', 9000: '/dev0/desc.xml' };
export const NAS_PORTS = Object.keys(DESCRIPTIONS).map(Number);
export const NAS_ROOT = '0';
export const NAS_XML_LIMIT = 8 * 1024 * 1024;
export interface NasServer { base: string; control: string; name: string; /** A media server's own number: it stays when the address changes. */ id?: string }
export interface NasFolder { kind: 'folder'; id: string; title: string; }
/** A picture file; photos have it, and videos when one lies beside them. */
export interface Art { url: string; format: string }
export interface NasVideo { kind: 'video'; id: string; title: string; url: string; durationMs: number; /** Of the file in bytes, when the server tells it. */ size?: number; resolution: string; format: string; /** Cover address, or nothing. */ picture: string; /** When the file was added, sortable text, or nothing. */ date: string; /** Subtitle files that lie beside it; `name` is what their name adds to the video's. */ beside?: { url: string; name: string }[]; /** The picture named after it, and the one of its whole folder. */ cover?: Art; poster?: Art; }
export interface NasPhoto { kind: 'photo'; id: string; title: string; url: string; format: string; /** Address of a small copy, or nothing. */ picture: string; date: string; }
export type NasEntry = NasFolder | NasVideo | NasPhoto;
export interface NasListing { entries: NasEntry[]; returned: number; total: number; }
function privateHost(host: string): boolean {
  const parts = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) ? host.split('.').map(Number) : [];
  if (parts.length !== 4 || parts.some(n => n > 255)) return false;
  const [a, b] = parts as [number, number];
  return a === 10 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31;
}
/** The only addresses this app may open; returns the normalized URL. */
export function nasUrl(value: string, base?: string): string {
  if (base && !base.startsWith('http:')) return fileUrl(value, base);
  let url: URL; try { url = new URL(value, base); } catch { throw new DomainError('invalid'); }
  if (value.length > 2048 || url.protocol !== 'http:' || url.username || url.password || !privateHost(url.hostname) || !(url.port in DESCRIPTIONS)) throw new DomainError('invalid');
  if (base !== undefined && url.hostname !== new URL(base).hostname) throw new DomainError('invalid');
  return url.href;
}
/** What the viewer typed: an address alone, or with one of the two ports. Answers the servers to try. */
export function nasBases(typed: string): string[] {
  const match = /^(?:http:\/\/)?([\d.]{7,15})(?::(\d{4}))?\/?$/i.exec(typed.trim());
  if (!match || !privateHost(match[1]!) || match[2] && !(match[2] in DESCRIPTIONS)) throw new DomainError('invalid');
  return (match[2] ? [match[2]] : NAS_PORTS).map(port => `http://${match[1]}:${port}`);
}
/** Every other address of the TV's own /24, the usual size of a home network. */
export function lanHosts(address: string): string[] {
  if (!privateHost(address)) return [];
  const own = address.split('.').map(Number), prefix = own.slice(0, 3).join('.');
  return Array.from({ length: 254 }, (_, i) => i + 1).filter(n => n !== own[3]).map(n => `${prefix}.${n}`);
}
/** A file in a shared folder (`smb://address/folder/file`) or on a USB drive (`usb://drive/folder/file`): this app's own notation.
 * It is taken apart here, because browsers before Chrome 130 do not understand such addresses. */
function own(value: string): { kind: string; host: string; path: string } {
  const [, kind, host, path = ''] = /^(smb|usb):\/\/([A-Za-z0-9_.-]{1,64})(\/[^?#]*)?$/.exec(value) ?? [];
  try { if (kind && (kind === 'usb' || privateHost(host!)) && !/(^|\/)\.{1,2}(\/|$)/.test(decodeURIComponent(path))) return { kind, host: host!, path }; } catch { /* a broken escape */ }
  throw new DomainError('invalid');
}
export function fileUrl(value: string, base?: string): string {
  const { kind, host } = own(value); if (base !== undefined) { const of = own(base); if (kind !== of.kind || host !== of.host) throw new DomainError('invalid'); }
  return value;
}
export const isShare = (server: Pick<NasServer, 'base'>): boolean => server.base.startsWith('smb:');
export const isUsb = (server: Pick<NasServer, 'base'>): boolean => server.base.startsWith('usb:');
/** What was chosen to play, one set for each: photos (the photo frame), videos, films, what children may watch, and what is private. */
export const RANGES_OF = ['photos', 'videos', 'films', 'kids', 'private'] as const;
/** A playlist the viewer made and named. */
export type ListKind = `list-${number}`;
export type RangeKind = typeof RANGES_OF[number] | ListKind;
export const isList = (kind: string): kind is ListKind => /^list-\d{1,3}$/.test(kind);
export const isRange = (kind: string): kind is RangeKind => isList(kind) || (RANGES_OF as readonly string[]).includes(kind);
/** Where a folder is. A media server numbers its folders, and a number does not say what it lies in: `above` lists the folders over it. Set up anew it numbers them anew:
 * `path` has the titles, from the folder itself up to the server's first page. */
export interface Where { device: NasServer; folder: string; above?: string[]; path?: string[] }
/** Is it this folder, or one somewhere in it? The same name is enough for the device: a drive comes back under another label, a computer under another address. */
export function inside({ device, folder, above, path }: Where, outer: Where): boolean {
  const kind = (server: NasServer) => server.base.split(':')[0]; if (device.base !== outer.device.base && (kind(device) !== kind(outer.device) || device.name !== outer.device.name)) return false;
  if (path && outer.path) { const over = path.slice(-outer.path.length); return over.length === outer.path.length && over.every((title, i) => title === outer.path![i]); }
  return folder === outer.folder || (device.base.startsWith('http:') ? !!above?.includes(outer.folder) : !outer.folder || folder.startsWith(`${outer.folder}/`));
}
/** The address of a network device, or the drive's own label. */
export const hostOf = (address: string): string => address.startsWith('http:') ? new URL(address).hostname : own(address).host;
export function shareServer(host: string, name: string): NasServer { return parseNasServer({ base: `smb://${host}`, control: `smb://${host}`, name: plain(name, 80) || host }); }
export function usbServer(label: string): NasServer { return parseNasServer({ base: `usb://${label}`, control: `usb://${label}`, name: 'USB' }); }
/** `share/folder/file` of an address. */
export const sharePath = (url: string): string => own(url).path.slice(1).split('/').map(decodeURIComponent).join('/');
const FILMS = /\.(mp4|m4v|mov|mkv|webm|avi|ts|m2ts|mts|mpg|mpeg|wmv|flv|rmvb|rm|vob|3gp)$/i;
const WORDS = /^(.*?)\.(srt|ass|ssa)$/i, MAX_BESIDE = 8;
export const PHOTOS = /\.(jpe?g|jpe|jfif|png|gif|webp|bmp|heic|heif|avif)$/i;
/** Posters and the like that film libraries put beside their films. */
const ARTWORK = /(^|[-._ ])(poster|fanart|backdrop|banner|landscape|thumb|clearlogo|clearart|disc)\d*\.\w+$|^(folder|cover|logo)\.\w+$/i;
const OF_VIDEO = /[-._ ](thumb|poster|cover|landscape|fanart)$/, OF_FOLDER = /^(poster|folder|cover)\.\w+$/i;
/** Folders, videos and photos of one folder, each video with the subtitle files named after it; everything else, and the system's own folders, stay out. */
export function parseShareEntries(rows: unknown, base: string, folder: string): NasEntry[] {
  if (!Array.isArray(rows)) throw new DomainError('invalid');
  const files = rows.flatMap((row: { name?: unknown; folder?: unknown } | null) => { const name = row?.name; return typeof name !== 'string' || !name || name.length > 255 || /[/\\\u0000]/.test(name) || /^([@#$.]|System Volume Information$)/.test(name) ? [] : [{ name, folder: row!.folder === true }]; });
  const address = (id: string) => fileUrl(`${base}/${id.split('/').map(encodeURIComponent).join('/')}`, base), films = files.some(f => !f.folder && (FILMS.test(f.name) || /\.nfo$/i.test(f.name)));
  const art = files.filter(f => !f.folder && PHOTOS.test(f.name)), artOf = (f: { name: string } | undefined): Art | undefined => f && { url: address(folder ? `${folder}/${f.name}` : f.name), format: PHOTOS.exec(f.name)![1]!.toUpperCase() }, poster = artOf(art.find(f => OF_FOLDER.test(f.name)));
  // Each name is looked at once, whatever the folder holds: a subtitle file belongs to the longest film name it begins with, so the second part keeps its own.
  const stems = new Map<string, { name: string }[]>(), covers = new Map<string, { name: string }>(), stemOf = (name: string) => name.replace(FILMS, '').toLowerCase(), single = files.filter(f => !f.folder && FILMS.test(f.name)).length === 1; for (const f of files) if (!f.folder && FILMS.test(f.name)) stems.set(stemOf(f.name), []);
  for (const f of files) if (!f.folder && WORDS.test(f.name)) { const text = f.name.toLowerCase(); for (let end = text.length - 1; end > 0; end--) { const of = /[ ._-]/.test(text[end]!) && stems.get(text.slice(0, end)); if (of) { if (of.length < MAX_BESIDE) of.push(f); break; } } }
  for (const f of art) { const text = f.name.replace(PHOTOS, '').toLowerCase(); for (const stem of [text, text.replace(OF_VIDEO, '')]) if (!covers.has(stem)) covers.set(stem, f); }
  return files.flatMap(({ name, folder: inner }): NasEntry[] => {
    const id = folder ? `${folder}/${name}` : name, title = plain(name, 300); if (id.length > 1024 || !title) return [];
    if (inner) return [{ kind: 'folder', id, title }];
    if (!folder && base.startsWith('smb:')) return []; const photo = PHOTOS.exec(name)?.[1];
    if (photo) return films && ARTWORK.test(name) ? [] : [{ kind: 'photo', id, title: title.slice(0, -photo.length - 1) || title, url: address(id), format: photo.toUpperCase(), picture: '', date: '' }];
    const type = FILMS.exec(name)?.[1]; if (!type) return [];
    const stem = stemOf(name), beside = stems.get(stem)!
      .map(f => ({ url: address(folder ? `${folder}/${f.name}` : f.name), name: plain(WORDS.exec(f.name)![1]!.slice(stem.length).replace(/^[ ._-]+/, ''), 60) }));
    const cover = artOf(covers.get(stem)) ?? (single ? poster : undefined);
    return [{ kind: 'video', id, title: title.slice(0, -type.length - 1) || title, url: address(id), durationMs: 0, resolution: '', format: type.toUpperCase(), picture: '', date: '', ...(beside.length ? { beside } : {}), ...(cover ? { cover } : {}), ...(poster ? { poster } : {}) }];
  });
}
export function nasDescriptionUrl(base: string): string { const port = new URL(nasUrl(base)).port; return nasUrl(DESCRIPTIONS[port]!, base); }
const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function decode(value: string): string {
  return value.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos));/gi, (all, dec: string, hex: string, name: string) => {
    if (name) return NAMED[name.toLowerCase()]!;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : all;
  });
}
const plain = (value: string, max: number) => decode(value).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const tag = (xml: string, name: string) => new RegExp(`<${name}(?:\\s[^>]*)?>([^<]*)</${name}>`).exec(xml)?.[1];
const attribute = (tagText: string, name: string) => { const raw = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tagText)?.[1]; return raw === undefined ? undefined : decode(raw); };
function bounded(xml: string): string { if (typeof xml !== 'string' || !xml || xml.length > NAS_XML_LIMIT) throw new DomainError('invalid'); return xml; }
export function parseNasDescription(xml: string, base: string): NasServer {
  const service = [...bounded(xml).matchAll(/<service>([\s\S]*?)<\/service>/g)].map(m => m[1]!).find(s => /service:ContentDirectory:/.test(tag(s, 'serviceType') ?? ''));
  const control = service && tag(service, 'controlURL');
  if (!control) throw new DomainError('unsupported');
  return parseNasServer({ base, control: nasUrl(plain(control, 512), nasDescriptionUrl(base)), name: plain(tag(xml, 'friendlyName') ?? '', 80) || 'NAS', id: plain(tag(xml, 'UDN') ?? '', 200) });
}
/** Also guards the copy kept on the TV. */
export function parseNasServer(value: unknown): NasServer {
  const v = value as Partial<NasServer> | null;
  if (!v || typeof v !== 'object' || typeof v.base !== 'string' || typeof v.control !== 'string' || typeof v.name !== 'string' || !v.name || v.name.length > 80) throw new DomainError('invalid');
  if (!v.base.startsWith('http:')) { const { kind, host, path } = own(v.base), base = `${kind}://${host}`; if (path.length > 1 || v.control !== base) throw new DomainError('invalid'); return { base, control: base, name: v.name }; }
  const base = nasUrl(v.base).replace(/\/$/, ''), control = nasUrl(v.control, base);
  if (new URL(base).origin !== base || new URL(control).origin !== base) throw new DomainError('invalid');
  return { base, control, name: v.name, ...(typeof v.id === 'string' && /^[\w:.-]{1,128}$/.test(v.id) ? { id: v.id } : {}) };
}
const escape = (value: string) => value.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const NAS_BROWSE_ACTION = '"urn:schemas-upnp-org:service:ContentDirectory:1#Browse"';
export function nasBrowseBody(id: string, start: number, count: number): string {
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:Browse xmlns:u="urn:schemas-upnp-org:service:ContentDirectory:1"><ObjectID>${escape(id)}</ObjectID><BrowseFlag>BrowseDirectChildren</BrowseFlag><Filter>dc:title,dc:date,res,res@size,res@duration,res@resolution</Filter><StartingIndex>${start}</StartingIndex><RequestedCount>${count}</RequestedCount><SortCriteria></SortCriteria></u:Browse></s:Body></s:Envelope>`;
}
function duration(value: string | undefined): number {
  const m = /^(\d{1,3}):(\d{1,2}):(\d{1,2})(?:\.\d+)?$/.exec(value ?? '');
  const ms = m ? (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 : 0;
  return ms <= MAX_MEDIA_MS ? ms : 0;
}
const FORMATS: Readonly<Record<string, string>> = { 'x-matroska': 'MKV', 'x-msvideo': 'AVI', 'vnd.rn-realvideo': 'RMVB', quicktime: 'MOV', 'x-ms-wmv': 'WMV', mpeg: 'MPG', 'x-flv': 'FLV' };
/** One Browse reply. A row without a usable video or photo address is left out; `returned` still counts it for paging. */
export function parseNasListing(xml: string, base: string): NasListing {
  const result = /<Result(?:\s[^>]*)?>([^<]*)<\/Result>/.exec(bounded(xml))?.[1];
  if (result === undefined) throw new DomainError('invalid');
  const count = (name: string) => { const n = Number(tag(xml, name)); return Number.isSafeInteger(n) && n >= 0 ? n : 0; };
  const entries: NasEntry[] = [];
  for (const [, kind, head, body] of decode(result).matchAll(/<(container|item)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const id = attribute(head!, 'id'), title = plain(tag(body!, 'dc:title') ?? '', 300);
    if (!id || id.length > 512 || !title) continue;
    if (kind === 'container') { entries.push({ kind: 'folder', id, title }); continue; }
    const images: { url: string; small: boolean; pixels: number; type: string }[] = []; let video: NasVideo | undefined;
    const date = /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d)?/.exec(tag(body!, 'dc:date') ?? '')?.[0] ?? '';
    for (const [, res, address] of body!.matchAll(/<res\b([^>]*)>([^<]*)<\/res>/g)) {
      const [, sort, name] = /^http-get:[^:]*:(video|image)\/([\w.+-]{1,40})/i.exec(attribute(res!, 'protocolInfo') ?? '') ?? [], mime = name?.toLowerCase();
      if (!mime || sort!.toLowerCase() === 'video' && video) continue;
      let url: string; try { url = nasUrl(decode(address!).trim(), base); } catch { continue; }
      const size = /^\d{2,5}x\d{2,5}$/.exec(attribute(res!, 'resolution') ?? '')?.[0], bytes = Number(attribute(res!, 'size'));
      if (sort!.toLowerCase() === 'image') { const [wide = 0, high = 0] = size?.split('x').map(Number) ?? []; images.push({ url, small: /DLNA\.ORG_PN=\w+_(TN|SM)\b/.test(attribute(res!, 'protocolInfo')!), pixels: wide * high, type: mime.toUpperCase().slice(0, 12) }); continue; }
      video = { kind: 'video', id, title, url, durationMs: duration(attribute(res!, 'duration')), ...(Number.isSafeInteger(bytes) && bytes > 0 ? { size: bytes } : {}), resolution: size?.replace('x', '×') ?? '', format: FORMATS[mime] ?? mime.replace(/^(x-|vnd\.)/, '').toUpperCase().slice(0, 12), picture: '', date };
    }
    if (video) { entries.push({ ...video, picture: images[0]?.url ?? '' }); continue; }
    // Music has pictures too: its cover is not a photo.
    const large = images.filter(i => !i.small).sort((a, b) => b.pixels - a.pixels)[0]; if (large && !/http-get:[^:]*:audio\//i.test(body!)) entries.push({ kind: 'photo', id, title, url: large.url, format: large.type, picture: images.find(i => i.small)?.url ?? '', date });
  }
  return { entries, returned: count('NumberReturned'), total: count('TotalMatches') };
}
/** What stays after a rescan on the NAS, which renumbers the ids. Title and length alone are the same for the first episodes of two series. */
export const nasKey = (video: NasVideo): string => plainKey(video) + (video.size ? `|${video.size}` : '');
/** As it was kept before the size was known. */
export const plainKey = (video: NasVideo): string => `${video.title}|${video.durationMs || video.id}`;
export const sameVideo = (a: NasVideo, b: NasVideo): boolean => plainKey(a) === plainKey(b) && (!a.size || !b.size || a.size === b.size);
/** A video kept on the TV, checked again like one the server just sent. */
export function parseNasVideo(value: unknown, base: string): NasVideo {
  const v = value as Partial<NasVideo> | null, text = (raw: unknown, max: number) => { if (typeof raw !== 'string' || raw.length > max) throw new DomainError('invalid'); return raw; };
  if (!v || typeof v !== 'object' || !v.id || !v.title || !Number.isSafeInteger(v.durationMs) || v.durationMs! < 0 || v.durationMs! > MAX_MEDIA_MS) throw new DomainError('invalid');
  return { kind: 'video', id: text(v.id, 1024), title: text(v.title, 300), url: nasUrl(text(v.url, 8192), base), durationMs: v.durationMs!, ...(Number.isSafeInteger(v.size) && v.size! > 0 ? { size: v.size! } : {}), resolution: text(v.resolution, 16), format: text(v.format, 16), picture: v.picture ? nasUrl(text(v.picture, 2048), base) : '', date: text(v.date, 32), ...(v.cover ? { cover: { url: nasUrl(text(v.cover.url, 8192), base), format: text(v.cover.format, 16) } } : {}) };
}
const RANK = { folder: 0, video: 1, photo: 2 };
/** Folders first, then videos, then photos, each in the order a person expects (第2集 before 第10集). */
export function sortNasEntries(entries: readonly NasEntry[], newestFirst = false): NasEntry[] {
  const order = new Intl.Collator(['zh-CN', 'en'], { numeric: true });
  return [...entries].sort((a, b) => a.kind !== b.kind ? RANK[a.kind] - RANK[b.kind] : newestFirst && a.kind !== 'folder' && b.kind !== 'folder' && a.date !== b.date ? (a.date < b.date ? 1 : -1) : order.compare(a.title, b.title));
}
