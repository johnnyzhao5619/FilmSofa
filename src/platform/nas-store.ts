import { DomainError, type Language } from '../contracts/index.ts';
import { MAX_MEDIA_MS } from '../contracts/media-limits.ts';
import { VOD_RATES, type VodRate } from '../contracts/rates.ts';
import { hostOf, inside, isList, nasKey, parseNasServer, parseNasVideo, plainKey, RANGES_OF, sameVideo, type ListKind, type NasServer, type NasVideo, type RangeKind, type Where } from '../contracts/nas.ts';
const DEVICES = 'filmsofa.devices.v1', VIEW = 'filmsofa.view.v1', FRAME = 'filmsofa.frame.v1', RANGES = 'filmsofa.ranges.v1', KIDS = 'filmsofa.kids.v1', KIDS_TIME = 'filmsofa.kids-time.v1', CARDS = 'filmsofa.cards.v1', KIDS_TIME_STEP_MS = 5000;
/** What was watched, apart for everybody, for private folders and for kids mode. */
const BOOKS = { home: ['filmsofa.positions.v1', 'filmsofa.recent.v1'], private: ['filmsofa.private-positions.v1', 'filmsofa.private-recent.v1'], kids: ['filmsofa.kids-positions.v1', 'filmsofa.kids-recent.v1'] } as const;
export type Book = keyof typeof BOOKS;
export const MAX_SHIFT_MS = 60000, MAX_LISTS = 12, MAX_NAME = 30;
const KEEP_DEVICES = 24, /* shortcut: 200 ticked folders each, raise it when somebody has more */ KEEP_PLACES = 200, KEEP = 500, RECENTS = 12, NEAR_END_MS = 60000, MIN_MS = 30000;
type StorageApi = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** Languages a viewer can ask for, by the codes the files use. */
export const TRACK_LANGUAGES = ['zh', 'en', 'fr', 'ja', 'ko', 'de', 'es', 'it', 'pt', 'ru'] as const;
export type TrackLanguage = typeof TRACK_LANGUAGES[number];
/** How long children may watch at one time; 0 is without a limit. */
export const KIDS_MINUTES = [0, 15, 30, 45, 60, 90, 120] as const;
export type KidsMinutes = typeof KIDS_MINUTES[number];
/** What was watched today, and the limit if this time has its own. */
interface KidsTime { day: string; ms: number; limit?: KidsMinutes }
export type CaptionSize = 'small' | 'medium' | 'large';
/** What happens with a half-watched video: go on, ask first, start again (still recording), or record nothing. */
export type NasResume = 'continue' | 'ask' | 'start' | 'off';
export interface NasView { order: 'name' | 'date'; caption: CaptionSize; resume: NasResume; language: 'auto' | Language; /** How every video starts; what is changed while one plays is for that time only. */ rate: VodRate; sound: 'auto' | TrackLanguage; subtitles: 'auto' | 'off' | TrackLanguage; kidsMinutes: KidsMinutes; }
/** A chosen folder; with `film` only this one video of it. */
export interface FramePlace extends Where { title: string; film?: NasVideo }
export interface Range { places: FramePlace[]; order: 'shuffle' | 'albums' | 'name'; /** Of a playlist. */ name?: string }
/** What the first page starts with one press: the three that are always there, and the viewer's own playlists. */
export type CardKind = 'photos' | 'videos' | 'films' | ListKind;
export const FRAME_SECONDS = [10, 5, 30, 60, 300, 1800] as const;
export type FrameSeconds = typeof FRAME_SECONDS[number];
/** `order`: everything together at random, one random folder after the other, or by name. */
export interface Frame extends Range { kinds: 'photos' | 'both' | 'videos'; seconds: FrameSeconds; fill: boolean; words: 'both' | 'clock' | 'photo' | 'none' }
const one = <T extends string | number>(value: unknown, of: readonly T[]): T => of.includes(value as T) ? value as T : of[0]!;
/** Half-watched videos with their device and folder, so the next episode is still known. */
export interface NasRecent extends Where { video: NasVideo }
const samePlace = (a: FramePlace, b: FramePlace) => a.device.base === b.device.base && a.folder === b.folder && (a.film && b.film ? sameVideo(a.film, b.film) : a.film === b.film);
function place(value: Partial<Where> | null | undefined): Where {
  const device = parseNasServer(value?.device), { folder, above, path } = value!, id = (s: unknown): s is string => typeof s === 'string' && s.length <= 1024; if (!id(folder)) throw new DomainError('invalid');
  return { folder, device, ...(Array.isArray(above) && above.length <= 64 && above.every(id) ? { above } : {}), ...(Array.isArray(path) && path.length <= 64 && path.every(id) ? { path } : {}) };
}
function places(value: unknown): FramePlace[] {
  return (Array.isArray(value) ? value : []).slice(0, KEEP_PLACES).flatMap((p: Partial<FramePlace> | null) => { try { const where = place(p), { title, film } = p!; return typeof title === 'string' && title.length <= 300 ? [{ ...where, title, ...(film ? { film: parseNasVideo(film, where.device.base) } : {}) }] : []; } catch { return []; } });
}
/** Which devices this TV uses and where each video stopped. Kept on the TV only; passwords are not here. */
export class NasStore {
  /** The right PIN was entered and the viewer has not left the private pages since. */
  open = false;
  /** A grown-up changes what children may watch, without leaving kids mode. */
  tending = false;
  constructor(private readonly storage: StorageApi | undefined, private readonly now: () => number = Date.now) {}
  /** Devices on the network; USB drives are only shown while they are plugged in. */
  devices(): NasServer[] { const rows = this.read(DEVICES); return Array.isArray(rows) ? rows.slice(0, KEEP_DEVICES).flatMap(row => { try { return [parseNasServer(row)]; } catch { return []; } }) : []; }
  remember(...found: NasServer[]): boolean { const known = this.devices(); return this.write(DEVICES, [...known, ...found.filter(d => !known.some(k => k.base === d.base))].slice(0, KEEP_DEVICES)); }
  /** Also drops its half-watched videos and its chosen folders. What was private stays so: taking a device out and adding it again must not open it. */
  forget(device: NasServer): void { this.write(DEVICES, this.devices().filter(d => d.base !== device.base)); for (const book of Object.keys(BOOKS) as Book[]) this.write(BOOKS[book][1], this.recents(book).filter(r => r.device.base !== device.base)); for (const kind of this.kinds()) if (kind !== 'private') this.keepRange(kind, { places: this.range(kind).places.filter(p => p.device.base !== device.base) }); }
  /** What a media server says about itself: devices were once kept without its number, and setting it up anew changes it. */
  learn({ base, name, id }: NasServer): void { const known = this.devices(); if (id && known.some(d => d.base === base && d.name === name && d.id !== id)) this.write(DEVICES, known.map(d => d.base === base ? { ...d, id } : d)); }
  /** The same device at a new address: its folders in every set, also the private ones, and what was watched of it go along. */
  move(from: NasServer, to: NasServer): void {
    const url = (text: string) => text.replace(`//${hostOf(from.base)}`, `//${hostOf(to.base)}`), film = (v: NasVideo): NasVideo => ({ ...v, url: url(v.url), picture: url(v.picture), ...(v.cover ? { cover: { ...v.cover, url: url(v.cover.url) } } : {}) }), mine = (w: Where) => w.device.base === from.base;
    const known = this.devices(), twice = known.some(d => d.base === to.base); this.write(DEVICES, known.flatMap(d => d.base !== from.base ? [d] : twice ? [] : [to]));
    for (const kind of this.kinds()) this.keepRange(kind, { places: this.range(kind).places.map(p => mine(p) ? { ...p, device: to, ...(p.film ? { film: film(p.film) } : {}) } : p) });
    for (const book of Object.keys(BOOKS) as Book[]) this.write(BOOKS[book][1], this.recents(book).map(r => mine(r) ? { ...r, device: to, video: film(r.video) } : r));
  }
  private get mine(): Book { return this.kids ? 'kids' : 'home'; }
  /** Where to continue, how long the video is when that is known, and whether it was seen to its end. */
  progress(video: NasVideo): { at: number; length: number; done: boolean } {
    const found = this.view().resume === 'off' ? undefined : (this.open && this.position(video, 'private')) || this.position(video, this.mine); return { at: found?.[1] ?? 0, length: video.durationMs || found?.[2] || 0, done: found?.[1] === 0 };
  }
  /** The first half minute and the last minute are no place to continue from; the last minute counts as seen. */
  observe(video: NasVideo, timeMs: number, durationMs: number, folder: string, device: NasServer, above?: string[], path?: string[]): void {
    if (this.view().resume === 'off') return; const where = { folder, device, ...(above ? { above } : {}), ...(path ? { path } : {}) }, book = this.hidden(where) ? 'private' : this.mine, [positions, recent] = BOOKS[book];
    const at = Math.floor(timeMs), key = nasKey(video), done = at >= durationMs - NEAR_END_MS; if (at < MIN_MS && !done) return;
    this.write(positions, [[key, done ? 0 : at, Math.floor(durationMs)], ...this.positions(book).filter(p => p[0] !== key && p[0] !== plainKey(video))].slice(0, KEEP));
    this.write(recent, [...(done ? [] : [{ video, ...where }]), ...this.recents(book).filter(r => !sameVideo(r.video, video))].slice(0, RECENTS));
  }
  recent(book = this.mine): NasRecent[] { return this.view().resume === 'off' ? [] : this.recents(book); }
  private recents(book: Book): NasRecent[] {
    const rows = this.read(BOOKS[book][1]); return Array.isArray(rows) ? rows.slice(0, RECENTS).flatMap((row: Partial<NasRecent> | null) => {
      try { const where = place(row); return [{ video: parseNasVideo(row!.video, where.device.base), ...where }]; } catch { return []; }
    }) : [];
  }
  /** Every position and the half-watched videos; devices and settings stay. */
  clearRecords(...books: Book[]): void { for (const name of books.flatMap(book => BOOKS[book])) try { this.storage?.removeItem(name); } catch { /* nothing kept */ } }
  /** For a video that is no longer where it was. */
  drop(video: NasVideo, book = this.mine): void { this.write(BOOKS[book][1], this.recents(book).filter(r => !sameVideo(r.video, video))); }
  /** Nothing is left of having watched it. */
  erase(video: NasVideo, book: Book): void { this.drop(video, book); this.write(BOOKS[book][0], this.positions(book).filter(p => p[0] !== nasKey(video) && p[0] !== plainKey(video))); }
  view(): NasView {
    const v = this.read(VIEW) as Partial<NasView> | null;
    return { order: one(v?.order, ['name', 'date']), caption: one(v?.caption, ['medium', 'small', 'large']), resume: one(v?.resume, ['continue', 'ask', 'start', 'off']), language: one(v?.language, ['auto', 'en', 'zh', 'es', 'fr', 'ja', 'ko']), rate: one(v?.rate, [1, ...VOD_RATES]), sound: one(v?.sound, ['auto', ...TRACK_LANGUAGES]), subtitles: one(v?.subtitles, ['auto', 'off', ...TRACK_LANGUAGES]), kidsMinutes: one(v?.kidsMinutes, KIDS_MINUTES) };
  }
  keepView(change: Partial<NasView>): void { this.write(VIEW, { ...this.view(), ...change }); }
  frame(): Frame {
    const v = this.read(FRAME) as Partial<Frame> | null;
    return { places: places(v?.places), kinds: one(v?.kinds, ['photos', 'both', 'videos']), order: one(v?.order, ['shuffle', 'albums', 'name']), seconds: one(v?.seconds, FRAME_SECONDS), fill: v?.fill === true, words: one(v?.words, ['both', 'clock', 'photo', 'none']) };
  }
  keepFrame(change: Partial<Frame>): boolean { return this.write(FRAME, { ...this.frame(), ...change }); }
  range(kind: RangeKind): Range {
    if (kind === 'photos') return this.frame(); const v = (this.read(RANGES) as Partial<Record<RangeKind, Partial<Range>>> | null)?.[kind];
    return { places: places(v?.places), order: one(v?.order, ['shuffle', 'name']), ...(isList(kind) ? { name: typeof v?.name === 'string' ? v.name.slice(0, MAX_NAME) : '' } : {}) };
  }
  keepRange(kind: RangeKind, change: Partial<Range>): boolean { return kind === 'photos' ? this.keepFrame(change) : this.write(RANGES, { ...this.read(RANGES) as object | null, [kind]: { ...this.range(kind), ...change } }); }
  /** The viewer's own playlists, the oldest first. */
  lists(): ListKind[] { return Object.keys(this.read(RANGES) as object | null ?? {}).filter(isList).slice(0, MAX_LISTS); }
  private kinds(): RangeKind[] { return [...RANGES_OF, ...this.lists()]; }
  /** Nothing when there are too many already, or the TV's storage is full. */
  addList(name: string): ListKind | undefined {
    const lists = this.lists(); let n = 1; while (lists.includes(`list-${n}`)) n++; const kind: ListKind = `list-${n}`; return lists.length < MAX_LISTS && this.keepRange(kind, { name, order: 'name' }) ? kind : undefined;
  }
  dropList(kind: ListKind): void { const { [kind]: _gone, ...rest } = this.read(RANGES) as Record<string, unknown>; this.write(RANGES, rest); this.showCard(kind, true); }
  private layout(): { order: unknown[]; hidden: unknown[] } { const v = this.read(CARDS) as { order?: unknown; hidden?: unknown } | null, list = (value: unknown): unknown[] => Array.isArray(value) ? value : []; return { order: list(v?.order), hidden: list(v?.hidden) }; }
  /** The cards of the first page in the viewer's order; a new playlist comes last. */
  cards(): CardKind[] { const all: CardKind[] = ['photos', 'videos', 'films', ...this.lists()], order = [...new Set(this.layout().order)].filter((kind): kind is CardKind => all.includes(kind as CardKind)); return [...order, ...all.filter(kind => !order.includes(kind))]; }
  shown(kind: CardKind): boolean { return !this.layout().hidden.includes(kind); }
  showCard(kind: CardKind, on: boolean): void { const { hidden } = this.layout(); this.write(CARDS, { order: this.cards(), hidden: [...hidden.filter(k => k !== kind), ...(on ? [] : [kind])] }); }
  /** Puts a card right after another one, or first. */
  placeCard(kind: CardKind, after?: CardKind): void { const order = this.cards().filter(k => k !== kind); order.splice(after ? order.indexOf(after) + 1 : 0, 0, kind); this.write(CARDS, { ...this.layout(), order }); }
  chosen(kind: RangeKind, place: FramePlace): boolean { return this.range(kind).places.some(p => samePlace(p, place)); }
  /** Ticks a folder or video, or takes the tick away; tells whether it is ticked now. What lies in a newly ticked folder needs no tick of its own any more. */
  tick(kind: RangeKind, place: FramePlace): boolean {
    const { places: before } = this.range(kind), had = before.some(p => samePlace(p, place));
    this.keepRange(kind, { places: had ? before.filter(p => !samePlace(p, place)) : [...before.filter(p => place.film || !inside(p, place)), place] });
    const now = this.chosen(kind, place); if (kind === 'private' && now) this.hide(place); return now; // read back: storage may be full
  }
  /** What becomes private leaves every other set, and what was watched of it goes to the private records. */
  private hide(place: Where): void {
    for (const kind of this.kinds()) if (kind !== 'private') this.keepRange(kind, { places: this.range(kind).places.filter(p => !inside(p, place)) });
    for (const book of ['home', 'kids'] as const) for (const item of this.recents(book).filter(r => inside(r, place)).reverse()) {
      const kept = this.position(item.video, book); this.erase(item.video, book); this.drop(item.video, 'private');
      this.write(BOOKS.private[1], [item, ...this.recents('private')].slice(0, RECENTS)); if (kept) this.write(BOOKS.private[0], [kept, ...this.positions('private').filter(p => p[0] !== kept[0])].slice(0, KEEP));
    }
  }
  /** Folders as they are now. What was chosen before names were kept gets its name, and a folder that has another number now gets that one. */
  meet(seen: readonly Where[]): void {
    for (const kind of this.kinds()) {
      const { places } = this.range(kind), now = places.map(p => { const at = seen.find(s => s.device.base === p.device.base && (p.path ? inside(s, p) && inside(p, s) : s.folder === p.folder && (!!p.film || s.path?.[0] === p.title))); return at && (!p.path || at.folder !== p.folder) ? { ...p, ...at } : p; });
      if (now.some((p, i) => p !== places[i])) this.keepRange(kind, { places: now });
    }
  }
  hidden(where: Where, secret = this.range('private').places): boolean { return secret.some(p => inside(where, p)); }
  /** Children see only what was ticked for them, and never what is private. */
  forKids(where: Where, video?: NasVideo): boolean { return !this.hidden(where) && this.range('kids').places.some(p => p.film ? !!video && inside(p, where) && inside(where, p) && sameVideo(p.film, video) : inside(where, p)); }
  get kids(): boolean { return this.read(KIDS) === true; }
  setKids(on: boolean): boolean { return this.write(KIDS, on); }
  private spent: KidsTime | undefined;
  private used(): KidsTime {
    const day = new Date(this.now()).toDateString(), kept = this.spent ?? this.read(KIDS_TIME) as Partial<KidsTime> | null; if (kept?.day !== day) return this.spent = { day, ms: 0 };
    return this.spent = { day, ms: Number.isFinite(kept.ms) ? kept.ms! : 0, ...(KIDS_MINUTES.includes(kept.limit!) ? { limit: kept.limit! } : {}) };
  }
  /** What is left of the time children may watch. It stays used up after a restart, until `giveKids` or the next day. */
  kidsLeft(): number { const minutes = this.used().limit ?? this.view().kidsMinutes; return minutes ? Math.max(0, minutes * 60000 - this.used().ms) : Infinity; }
  spendKids(ms: number): void { const left = this.kidsLeft(); if (left === Infinity) return; const used = this.used(), before = used.ms; used.ms += ms; if (left <= ms || Math.floor(before / KIDS_TIME_STEP_MS) !== Math.floor(used.ms / KIDS_TIME_STEP_MS)) this.write(KIDS_TIME, { ...used, ms: Math.round(used.ms) }); }
  /** The time begins anew: the usual one, or only this once so many minutes, 0 without a limit. */
  giveKids(limit?: KidsMinutes): void { this.spent = { day: this.used().day, ms: 0, ...(limit === undefined ? {} : { limit }) }; this.write(KIDS_TIME, this.spent); }
  /** The usual time. It also holds from now on, unless this time has its own. */
  keepKidsMinutes(kidsMinutes: KidsMinutes): void { this.keepView({ kidsMinutes }); if (this.used().limit === undefined) this.giveKids(); }
  private position(video: NasVideo, book: Book) { const all = this.positions(book), of = (key: string) => all.find(p => p[0] === key); return of(nasKey(video)) ?? of(plainKey(video)); }
  private positions(book: Book): [string, number, number?][] {
    const value = this.read(BOOKS[book][0]), time = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= MAX_MEDIA_MS;
    return Array.isArray(value) ? value.slice(0, KEEP).filter((p): p is [string, number, number?] => Array.isArray(p) && typeof p[0] === 'string' && time(p[1]) && (p[2] === undefined || time(p[2]))) : [];
  }
  private read(name: string): unknown { try { return JSON.parse(this.storage?.getItem(name) ?? 'null'); } catch { return null; } }
  private write(name: string, value: unknown): boolean { try { this.storage!.setItem(name, JSON.stringify(value)); return true; } catch { return false; } }
}
export function nasStore(): NasStore { try { return new NasStore(globalThis.localStorage); } catch { return new NasStore(undefined); } }
