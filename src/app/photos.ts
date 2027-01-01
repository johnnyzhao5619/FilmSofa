import { DomainError, coded } from '../contracts/index.ts';
import { isUsb, type NasPhoto, type NasServer, type NasVideo, type RangeKind, type Where } from '../contracts/nas.ts';
import { PhotoWalk, type Shown } from '../media/photo-walk.ts';
import { photoBytes } from '../platform/nas-client.ts';
import { FRAME_SECONDS, type Frame, type FramePlace } from '../platform/nas-store.ts';
import { keepAwake } from '../platform/samsung.ts';
import { usb } from '../platform/usb.ts';
import { button, el } from '../ui/dom.ts';
import { formats, screenPhoto } from '../ui/photo-canvas.ts';
import { dated, t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { present, readFolder, trouble, type App } from './library.ts';
import { onScreen, openNasPlayer } from './nas-player.ts';
const BAR_MS = 5000, RETRY_MS = 30000, SLOW_MS = 700, BLACK_MS = 8000, MAX_LOST = 3, MAX_BAD = 200, SWAP_AFTER = 5;
/** What follows what. A folder goes round; a show only has what it already showed before it. */
export interface PhotoRun { readonly round: boolean; /** Named when nothing can be read. */ readonly device: NasServer | undefined; item(index: number): Promise<Shown | undefined>; label(index: number): string; /** Look for everything anew, after a device was gone. */ again?(index: number): void; end?(): void; /** See `waits`. */ go?(): void; /** Reads one after the other: the app holds one connection to one computer. */ readonly only: <T>(job: () => Promise<T>) => Promise<T> }
function inTurn(): PhotoRun['only'] { let turn: Promise<unknown> = Promise.resolve(); return job => { const mine = turn.then(job); turn = mine.catch(() => {}); return mine; }; }
/** One folder, in the order on the screen. */
export function folderPhotos(device: NasServer, album: string, photos: readonly NasPhoto[]): PhotoRun {
  const at = (index: number) => (index % photos.length + photos.length) % photos.length;
  return { round: true, device, only: inTurn(), item: async index => ({ entry: photos[at(index)]!, device, album }), label: index => `${at(index) + 1} / ${photos.length}` };
}
/** The photo frame, a slideshow of one folder, or videos one after the other: the viewer's choices say what comes and in which order. Private folders are left out,
 * unless the show was started inside one. */
export function framePhotos(app: App, places: readonly FramePlace[], { order, kinds, waits = false }: Pick<Frame, 'order' | 'kinds'> & { waits?: boolean } = app.store.frame(), skip?: (video: NasVideo) => boolean): PhotoRun {
  const { store } = app, secret = store.range('private').places, inPrivate = store.open && places.every(p => store.hidden(p, secret)), closed = (where: Where) => !inPrivate && store.hidden(where, secret), only = inTurn(), one = inTurn(), items: Shown[] = [], closing = new AbortController(); let walk: PhotoWalk | undefined;
  const list = (device: NasServer, folder: string) => only(() => readFolder(app, device, folder, closing.signal));
  /** A drive may come back under another name: the one that has the folder is meant. */
  async function found(place: FramePlace): Promise<FramePlace | undefined> {
    if (!isUsb(place.device)) return only(() => present(app, place, closing.signal)).catch(() => place); const drives = (await usb().drives()).sort((a, b) => Number(b.base === place.device.base) - Number(a.base === place.device.base));
    for (const device of drives) try { await list(device, place.folder); return { ...place, device }; } catch { /* another drive */ } return place;
  }
  const wanted = (entry: NasPhoto | NasVideo) => entry.kind === 'photo' ? kinds !== 'videos' && !formats.refused(entry.format) : kinds !== 'photos' && app.playable && !skip?.(entry);
  return {
    round: false, device: places[0]?.device, only, label: () => '', end() { closing.abort(); walk?.stop(); }, go() { walk?.go(); }, again(index) { walk?.stop(); walk = undefined; items.length = Math.min(items.length, Math.max(0, index)); },
    item: index => one(async () => {
      while (index >= 0 && items.length <= index) {
        walk ??= new PhotoWalk((await Promise.all(places.filter(p => !closed(p)).map(found))).filter((p): p is FramePlace => !!p), list, { order, wanted, closed, waits }); const next = await walk.next(); if (!next) { const { failure } = walk; walk = undefined; if (failure) throw failure; return undefined; } items.push(next);
      }
      return items[index];
    }),
  };
}
export type Row = { id: string; name: Word; keys: readonly Partial<Frame>[]; label(value: Partial<Frame>): string; show?: true };
export const rowsOf = (kind: RangeKind): readonly Row[] => kind === 'photos' ? FRAME_ROWS : [VIDEO_ORDER];
const time = (seconds: number) => seconds < 60 ? t('seconds', seconds) : t('minutes', seconds / 60);
const row = <K extends keyof Frame>(id: string, name: Word, key: K, options: readonly (readonly [Frame[K], () => string])[], show?: true): Row => ({ id, name, keys: options.map(([value]) => ({ [key]: value }) as Partial<Frame>), label: value => options.find(([v]) => v === (value as Frame)[key])![1](), ...(show ? { show } : {}) });
const say = (word: Word) => () => t(word);
/** In order goes on where the viewer stopped; at random starts every video at its beginning. */
const VIDEO_ORDER = row('order', 'frameOrder', 'order', [['shuffle', say('orderShuffle')], ['name', say('orderNext')]]);
/** Every choice of the photo frame. `show`: also offered while photos are on the screen. */
export const FRAME_ROWS: readonly Row[] = [
  row('kinds', 'frameKinds', 'kinds', [['photos', say('photosTitle')], ['both', say('kindsBoth')], ['videos', say('kindsVideos')]]),
  row('order', 'frameOrder', 'order', [['shuffle', say('orderShuffle')], ['albums', say('orderAlbums')], ['name', say('orderName')]]),
  row('seconds', 'frameSeconds', 'seconds', [...FRAME_SECONDS].sort((a, b) => a - b).map(s => [s, () => time(s)] as const), true),
  row('fit', 'frameFit', 'fill', [[false, say('fitWhole')], [true, say('pictureFill')]], true),
  row('words', 'frameWords', 'words', [['both', say('wordsBoth')], ['clock', say('wordsClock')], ['photo', say('wordsPhoto')], ['none', say('wordsNone')]], true),
];
export function chooseRow(app: App, { id, name, keys, label }: Row, changed: () => void, kind: RangeKind = 'photos'): void {
  const frame = app.store.range(kind), now = keys.findIndex(value => label(value) === label(frame)); choose(app.shell, `frame-${id}`, t(name), '', keys.map(value => [label(value), () => { app.store.keepRange(kind, value); changed(); }] as const), now, now);
}
type Shot = { found: Shown; canvas?: HTMLCanvasElement; taken?: Date | undefined; problem?: string; lost?: boolean };
/** Photos over the whole screen. Left and Right change them, OK starts and stops the show, Down opens its options. */
export function openPhotos(app: App, run: PhotoRun, start: number, playing: boolean): void {
  const { shell, store } = app;
  shell.openModal('photos', owner => {
    const panel = el('section', 'photos'), stage = el('div', 'photo-stage'), message = el('p', 'photo-message'), bar = el('div', 'photo-bar'), name = el('p', 'photo-name'), facts = el('p', 'photo-facts'), hint = el('p', 'photo-hint'), over = el('div', 'photo-over'), clock = el('p', 'photo-clock'), about = el('p', 'photo-about'), focus = button('photo-screen', '', () => {});
    focus.className = 'vod-wake'; name.setAttribute('role', 'status'); message.setAttribute('role', 'alert'); message.hidden = true; bar.append(name, facts, hint); over.append(clock, about); panel.append(stage, over, bar, message, focus);
    let index = start, turn = 0, away = false, shots = 0, shot: Shot | undefined, ahead: { index: number; fill: boolean; shot: Promise<Shot | undefined>; stop(): void } | undefined, advance: ReturnType<typeof setTimeout> | undefined, barTimer: ReturnType<typeof setTimeout> | undefined, slow: ReturnType<typeof setTimeout> | undefined;
    const gone = () => owner.signal.aborted, tell = (text = '') => { clearTimeout(slow); message.textContent = text; message.hidden = !text; };
    async function load(at: number, signal: AbortSignal, fill: boolean): Promise<Shot | undefined> {
      const found = await run.item(at); if (!found || found.entry.kind === 'video') return found && { found }; const { url, format } = found.entry, unknown = () => ({ found, problem: t(formats.doubtful(format) ? 'photoFormat' : 'photoFailed', format) });
      if (formats.refused(format)) return unknown(); let bytes: Uint8Array;
      try { bytes = await run.only(() => signal.aborted ? Promise.reject(new DomainError('cancelled')) : photoBytes(url, signal)); } catch (error) { return coded(error) === 'unsupported' ? { found, problem: t('photoFailed') } : { found, problem: trouble(error, found.device), lost: true }; }
      try { return { found, ...await screenPhoto(bytes, fill) }; } catch { formats.failed(format, bytes); return unknown(); }
    }
    /** The one that comes next is ready before its time. */
    function get(at: number): Promise<Shot | undefined> {
      const { fill } = store.frame(); if (ahead?.index === at && ahead.fill === fill) return ahead.shot; ahead?.stop();
      const reading = new AbortController(), mine = load(at, reading.signal, fill); mine.catch(() => {}); ahead = { index: at, fill, shot: mine, stop: () => reading.abort() }; return mine;
    }
    const later = (ms: number, to: number, step: 1 | -1 = 1) => { clearTimeout(advance); if (playing && !away) advance = setTimeout(() => { if (panel.inert) later(1000, to, step); else void go(to, step); }, ms); };
    async function go(to: number, step: 1 | -1): Promise<void> {
      if (to < 0 && !run.round) return; const mine = ++turn, other = () => mine !== turn || gone(); clearTimeout(advance); clearTimeout(slow);
      // The show itself never says that it is loading: the last photo stays. Only a screen that is still black after a while gets a word.
      if (!playing) slow = setTimeout(() => tell(t(shot || run.round ? 'photoOpening' : 'photoSearch')), SLOW_MS); else { if (message.textContent === t('photoOpening')) tell(); if (!shot) slow = setTimeout(() => tell(t('photoSearch')), BLACK_MS); }
      let lost = 0, next: Shot | undefined;
      for (let bad = 0; ; to += step) {
        try { next = await get(to); } catch (error) { if (other()) return; tell(shot || !run.device ? t('photoLost') : trouble(error, run.device)); run.again?.(to); ahead = undefined; later(RETRY_MS, to); return; }
        if (other()) return;
        if (!next) { tell(t(formats.any ? 'photoFormats' : store.frame().kinds === 'photos' ? 'noPhotos' : 'empty')); ahead = undefined; later(RETRY_MS, to); return; }
        if (!next.problem || !playing || to < 1 && step < 0) break;
        if (next.lost && ++lost >= MAX_LOST) { tell(t('photoLost')); run.again?.(to); ahead = undefined; later(RETRY_MS, to); return; }
        if (!next.lost && ++bad >= MAX_BAD) { tell(t('photoFormats')); ahead = undefined; later(RETRY_MS, to + step); return; }
      }
      if (next.lost) ahead = undefined; // asking for it again reads it again
      index = to; shot = next; if (next.found.entry.kind === 'video') { tell(); await film(next.found.entry, to); return; }
      show(next); if (playing) keepAwake(true); later(store.frame().seconds * 1000, to + 1); if (!next.lost && (step > 0 || playing)) void get(to + 1).catch(() => {}); else if (run.round || to > 0) void get(to - 1).catch(() => {});
    }
    function show(next: Shot): void {
      tell(next.problem); const { entry, album } = next.found, day = next.taken && dated(next.taken, { year: 'numeric', month: 'long', day: 'numeric' }), before = [...stage.children];
      name.textContent = entry.title; facts.textContent = [day, album, run.label(index)].filter(Boolean).join(' · '); about.textContent = [day, album].filter(Boolean).join(' · '); focus.setAttribute('aria-label', [entry.title, day, album].filter(Boolean).join(', '));
      if (next.canvas) { stage.append(next.canvas); void next.canvas.offsetWidth; next.canvas.classList.add('on'); }
      // The old one stays below until the new one covers it.
      setTimeout(() => { for (const old of before) if (old !== next.canvas) old.remove(); }, next.canvas ? 1300 : 0);
      over.classList.toggle('right', Math.floor(shots++ / SWAP_AFTER) % 2 === 1); words();
    }
    function words(): void {
      const { words: choice } = store.frame(); clock.textContent = dated(new Date(), { hour: 'numeric', minute: '2-digit' }); clock.hidden = choice === 'photo'; about.hidden = choice === 'clock' || !about.textContent; over.hidden = !playing || choice === 'none' || !bar.hidden || !message.hidden;
      hint.textContent = t(playing ? 'photoPlaying' : 'photoPaused');
    }
    function reveal(): void { bar.hidden = false; words(); clearTimeout(barTimer); barTimer = setTimeout(() => { bar.hidden = true; words(); }, BAR_MS); }
    /** The player shows a video and gives the screen back at its end. The viewer's own Back ends the whole show. */
    async function film(video: NasVideo, at: number): Promise<void> {
      stage.replaceChildren(); bar.hidden = true; words(); while ((panel.inert || away) && !gone()) await new Promise(done => setTimeout(done, 100)); if (gone() || index !== at) return; let ended = false;
      panel.classList.add('filming');
      await run.only(() => new Promise<void>(done => openNasPlayer(shell, video, { label: '', resume: false, step: async () => undefined }, { store, from: 0, finished: () => { ended = true; }, closed: done })));
      if (!ended) { void shell.closeOwnedBranch(owner); return; } while (panel.inert && !gone()) await new Promise(done => setTimeout(done, 20)); if (gone()) return; panel.classList.remove('filming'); onScreen.player = mine; await go(at + 1, 1);
    }
    /** A show that is still looking for its first photo cannot be paused: it would stay black. */
    function toggle(): void { if (playing && !shot) { reveal(); return; } playing = !playing; keepAwake(playing); if (playing) void go(index + 1, 1); else { turn++; clearTimeout(advance); clearTimeout(slow); } reveal(); }
    function options(): void {
      const frame = store.frame(), rows = FRAME_ROWS.filter(r => r.show);
      choose(shell, 'photo-options', t('photoOptions'), '', rows.map(r => [`${t(r.name)} · ${r.label(frame)}`, () => chooseRow(app, r, () => { words(); if (r.id === 'fit') void go(index, 1); else later(store.frame().seconds * 1000, index + 1); })] as const));
    }
    const move = (step: 1 | -1) => { reveal(); void go(index + step, step); };
    shell.modalInput(owner, {
      back: () => false,
      key(event) {
        const is = (code: number, ...names: string[]) => event.keyCode === code || names.includes(event.key);
        if (is(37, 'ArrowLeft', 'Left')) move(-1); else if (is(39, 'ArrowRight', 'Right')) move(1); else if (event.repeat) return true; else if (is(13, 'Enter')) toggle(); else if (is(40, 'ArrowDown', 'Down')) options(); else if (is(38, 'ArrowUp', 'Up')) reveal(); else return false; return true;
      },
      media(command) {
        if (panel.inert) return true;
        if (command === 'stop') void shell.closeOwnedBranch(owner); else if (command === 'forward') move(1); else if (command === 'rewind') move(-1); else if (command === 'play-pause' || (command === 'play') !== playing) toggle(); return true;
      },
    });
    /** Something else is in front: the photo stays, and the show goes on afterwards. */
    const mine = { leave() { away = true; clearTimeout(advance); keepAwake(false); }, back() { away = false; words(); if (playing) { keepAwake(true); later(shot ? store.frame().seconds * 1000 : 0, shot ? index + 1 : index); } } }; onScreen.player = mine;
    const minute = setInterval(words, 10000); document.body.classList.add('showing-photos');
    owner.add('photos', () => { if (onScreen.player === mine) delete onScreen.player; run.end?.(); ahead?.stop(); for (const timer of [advance, barTimer, slow]) clearTimeout(timer); clearInterval(minute); keepAwake(false); document.body.classList.remove('showing-photos'); });
    panel.dataset.initialFocusId = 'photo-screen'; reveal(); void go(start, 1); return panel;
  });
}
