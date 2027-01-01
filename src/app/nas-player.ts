import { DomainError } from '../contracts/index.ts';
import { hostOf, type NasVideo, type Where } from '../contracts/nas.ts';
import type { MediaFailure } from '../contracts/media-failure.ts';
import { VOD_RATES, type VodRate } from '../contracts/rates.ts';
import type { MatroskaSubtitles, SubtitleTrack } from '../media/matroska-subtitles.ts';
import { OverlayMotionClock } from '../media/overlay-clock.ts';
import { SubtitleFeed } from '../media/subtitle-feed.ts';
import type { SubtitleFile } from '../media/subtitle-file.ts';
import type { MatroskaTrack } from '../media/matroska-tracks.ts';
import { MediaSession } from '../media/session.ts';
import { SeekPreview } from '../media/seek-preview.ts';
import { SeekGesture } from '../media/seek-acceleration.ts';
import type { AvplayBackend, FileTrack, TrackType } from '../platform/avplay.ts';
import { MAX_SHIFT_MS, TRACK_LANGUAGES, type CaptionSize, type NasStore, type NasView } from '../platform/nas-store.ts';
import { nasShare } from '../platform/nas-share.ts';
import { besideSubtitles, nasSubtitles, nasTracks } from '../platform/nas-client.ts';
import { usb } from '../platform/usb.ts';
import { createNasPlayer } from '../platform/samsung.ts';
import { button as makeButton, clockTime } from '../ui/dom.ts';
import { setDisabled, setHidden, setText } from '../ui/dom-write.ts';
import { SubtitleView } from '../ui/subtitle-view.ts';
import { tell } from '../ui/kids-art.ts';
import { inLanguage, languageName, t } from '../ui/words.ts';
import { ICONS, openPlayerSettings, PlayerPresentation, setIcon, setLabel } from './player-presentation.ts';
import { openRatePicker, rateName } from './rate-picker.ts';
import type { TvShell } from './tv-shell.ts';
import { VodControls } from './vod-controls.ts';
/** What plays before and after the current file: a folder in order, or random picks. */
export interface NasRun {
  readonly label: string;
  /** Continues and records where each file stopped, or starts at the beginning and records nothing, as random picks do. */
  readonly resume: boolean;
  /** The folder of the current file, for the record. */
  where?(): Where;
  /** The current file really plays now. */
  started?(): void;
  step(direction: 1 | -1): Promise<NasVideo | undefined>;
  /** The whole folder, for the playlist; random picks have none. */
  readonly list?: { readonly folder: string; readonly videos: readonly NasVideo[]; at(): number; choose(index: number): NasVideo };
}
/** `from`: where the first video starts, when the viewer already chose; later ones follow the setting. */
export interface NasPlayerServices { from?: number | undefined; store: NasStore; closed?(): void; /** Does the device of this address answer? */ here?(url: string): Promise<boolean>; /** For one video between photos: called at its end or when it cannot be played; the player then closes itself. */ finished?(): void; }
const JUMP_MS = 10000, AUTO_SEEK_MS = 1200, SKIP_MS = 4000, MAX_SKIPS = 3, LOST_STEP_MS = 3000, LOST_MS = 90000;
const SIZES: readonly CaptionSize[] = ['small', 'medium', 'large'], SIZE_SCALE = { small: 0.8, medium: 1, large: 1.3 };
const SHIFT_MS = 500, SILENT = /^(?:a_)?(dts|dca|true-?hd|mlp)/i;
/** Whether the TV's player opens files on a USB drive by itself. Samsung does not say so; once it refuses one, the rest of this run goes through the app. */
let usbDirect = true;
/** The player on the screen, for when the TV puts something else in front, such as its own page for a drive just plugged in. */
export const onScreen: { player?: { leave(): void; back(): void; playing?(): boolean; /** Of the open video. */ left?(): number } } = {};
export function failureText(failure: MediaFailure | undefined): string {
  return t(failure?.reason === 'unsupported' ? 'failUnsupported' : failure?.reason === 'login' || failure?.reason === 'permission' ? 'failPermission' : failure?.reason === 'timeout' ? 'failTimeout' : 'failOther');
}
/** A track as the viewer reads it: the file's own name for it, when the file has one. */
export type NamedTrack = FileTrack & { name?: string };
/** The file header lists every track, AVPlay only those it can use: no DTS sound, and SRT subtitles but not ASS or pictures. Names are used only when both lists match. */
export function nameTracks(tracks: readonly FileTrack[], header: readonly MatroskaTrack[], type: TrackType): { tracks: NamedTrack[]; hidden: number } {
  const all = header.filter(t => t.type === type), usable = type === 'AUDIO' && all.length === tracks.length ? all : all.filter(t => type === 'TEXT' ? t.codec === 'S_TEXT/UTF8' : !SILENT.test(t.codec)), same = usable.length === tracks.length;
  return { tracks: tracks.map((track, i) => same ? { ...track, language: track.language || usable[i]!.language.toLowerCase(), name: usable[i]!.name } : track), hidden: Math.max(0, all.length - tracks.length) };
}
export function trackLabel(track: { language: string; name?: string; codec: string; channels: number }, position: number): string {
  const words = [...new Set([languageName(track.language), track.name])].filter(Boolean), label = [...(words.length ? words : [t('track', position + 1)]), track.channels >= 6 ? t('surround') : ''].filter(Boolean).join(' · ');
  return SILENT.test(track.codec) ? t('maySilent', label) : label;
}
/** Without a choice of the viewer: their language first, or the one `wanted` for every video, then the file's own default. */
export function usualSubtitle(tracks: readonly SubtitleTrack[], wanted?: string): SubtitleTrack | undefined { return tracks.find(track => inLanguage(track, wanted)) ?? tracks.find(track => track.usual) ?? tracks[0]; }
function sameTrack<T extends { language: string; name?: string }>(tracks: readonly T[], wanted: { language: string; name: string; position: number }): T | undefined { return tracks.find(t => t.name && t.name === wanted.name && t.language === wanted.language) ?? tracks.find(t => t.language && t.language === wanted.language) ?? tracks[wanted.position]; }
/** Subtitle rows may carry simple markup; only their words are shown. */
export function subtitleText(raw: string): string { return raw.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>|\{\\[^}]*\}/g, '').trim().slice(0, 500); }
export function openNasPlayer(shell: TvShell, first: NasVideo, run: NasRun, services: NasPlayerServices): void {
  shell.openModal('nas-player', owner => {
    const { store } = services;
    const panel = document.createElement('section'), title = document.createElement('h2'), timeline = document.createElement('p'), status = document.createElement('p'), controls = document.createElement('div'), content = document.createElement('div'), caption = document.createElement('p');
    panel.className = 'media-panel vod-panel'; timeline.setAttribute('role', 'timer'); status.setAttribute('role', 'status'); caption.className = 'nas-caption'; caption.hidden = true;
    let video = first, session: MediaSession | undefined, backend: AvplayBackend | undefined;
    let busy = true, blocked = false, automatic = true, subtitles = store.view().subtitles !== 'off', rateNow: VodRate = store.view().rate, header: MatroskaTrack[] = [], fill = false, failed = false, wokeUp = false, relayed = false, reached = 0, skips = 0, note = '', terminal = '', reason = '', silent = '', tracksRead = false, fileRead = false, savedAt = 0, choices = 0, shift = 0, kept = 0, known = 0;
    /** `lost`: when and where the connection broke. `resting`: the viewer had paused. */
    let lost: { since: number; at: number } | undefined, waiting = false, resting = false;
    /** `away`: until the app is in front again. `cut`: what was stopped for that. `begun`: the open video has told its time. */
    let away: Promise<void> | undefined, arrive = () => {}, cut: { paused: boolean; shift: number } | undefined, held = false, begun = false;
    /** The viewer's track choice goes on to the next episode: same language, else same place in the list. */
    const wantedTracks: Partial<Record<TrackType, { language: string; name: string; position: number }>> = {};
    /** The file's own subtitles: read ahead by `feed`, drawn by `view`. `texts` ends every read of this file. */
    const view = new SubtitleView(), clock = new OverlayMotionClock(); let texts = new AbortController(), file: MatroskaSubtitles | undefined, own: SubtitleTrack | undefined, feed: SubtitleFeed | undefined, beside: SubtitleFile[] = [];
    const show = (track: SubtitleTrack | undefined) => { choices++; if (track !== own) shift = 0; feed?.close(); own = track; const source = beside.find(b => b.track === track) ?? file; feed = track && source && new SubtitleFeed(source, track); view.clear(); };
    let captionTimer: ReturnType<typeof setTimeout> | undefined, skipTimer: ReturnType<typeof setTimeout> | undefined, autoSeek: ReturnType<typeof setTimeout> | undefined;
    const media = () => session?.snapshot(), length = () => media()?.durationMs || (held ? known : 0);
    const ready = () => { const s = media(); return !busy && !terminal && !!s && !s.seeking && ['playing', 'paused'].includes(s.state); };
    /** A video tells no time before it plays: until then it stands where it was opened. One opened paused has no length either, and a jump opens it anew. */
    const place = () => media()?.timeMs || (begun ? 0 : reached);
    const preview = new SeekPreview(length, place), gesture = new SeekGesture(AUTO_SEEK_MS), stepMs = () => gesture.next(JUMP_MS);
    const disarm = () => { clearTimeout(autoSeek); autoSeek = undefined; gesture.reset(); };
    const clearCaption = () => { clearTimeout(captionTimer); caption.hidden = true; caption.textContent = ''; };
    const quiet = () => { texts.abort(); show(undefined); file = undefined; beside = []; clearTimeout(skipTimer); disarm(); preview.cancel(); clearCaption(); };
    const jump = (ms: number) => { clearCaption(); if (held) { const moved = kept || shift; void open(video, ms, true); kept = moved; return; } void session?.seek(ms).catch(() => {}); };
    const commit = () => { disarm(); if (preview.targetMs !== undefined && ready()) void preview.confirm(async ms => { jump(ms); }); else preview.cancel(); update(); };
    const move = (delta: number) => { if (!ready() || !length()) return false; preview.move(delta); clearTimeout(autoSeek); autoSeek = setTimeout(commit, AUTO_SEEK_MS); update(); return true; };
    const resumeAt = () => run.resume && store.view().resume !== 'start' ? store.progress(video).at : 0;
    /** One decoder at a time: the next file opens only after the previous one confirmed it is closed. */
    async function open(next: NasVideo, from?: number, paused = false): Promise<void> {
      busy = true; cut = undefined; kept = 0; begun = false; quiet(); terminal = ''; note = ''; silent = ''; tracksRead = fileRead = failed = false; if (next !== video) { wokeUp = false; lost = undefined; } update();
      if (session && !(await session.close()).closed) { blocked = true; terminal = t('notClosed'); update(); return; }
      await away; if (owner.signal.aborted) return;
      texts = new AbortController(); if (next !== video) known = 0; video = next; savedAt = 0; header = []; backend = undefined; relayed = false;
      const where = run.where?.(), at = reached = from ?? resumeAt(); if (at) note = t('continued', clockTime(at / 1000));
      /** A media server's own address; a shared file, and a USB file the TV cannot open or whose DTS sound it cannot play, come through the app. */
      const address = async (signal: AbortSignal): Promise<string> => {
        if (next.url.startsWith('http:')) return next.url;
        if (next.url.startsWith('usb:') && usbDirect && !(await nasTracks(next, signal)).some(track => /^A_DTS/.test(track.codec))) return usb().path(next.url);
        relayed = true; return nasShare().play(next.url, signal);
      };
      const current: MediaSession = new MediaSession({
        run: (signal, start) => new Promise((resolve, reject) => { signal.addEventListener('abort', () => resolve(), { once: true }); address(signal).then(url => { if (!signal.aborted) start({ url, kind: 'vod' }); }, reject); }),
        close: async () => { usb().release(); if (relayed) await nasShare().stop(); },
      }, source => { backend = createNasPlayer(source.url, relayed && next.url.startsWith('usb:')); if (backend) backend.onSubtitle = showCaption; return backend; }, (outcome, closure, failure) => {
        if (current !== session) return;
        if (owner.signal.aborted) return;
        const moved = kept || shift; quiet(); let skipping = false; const told = () => { update(); if (failed && !skipping) layer.reveal('nas-retry'); };
        if (!closure.closed) { blocked = true; terminal = t('notClosed'); }
        else if (outcome === 'ended' && services.finished) { finish(); return; }
        else if (outcome === 'ended') { terminal = t('ended'); if (automatic) { void go(1, true); return; } }
        else if (next.url.startsWith('usb:') && !relayed && reached === at) { usbDirect = false; void open(next, at); return; }
        else if (failure?.reason === 'timeout' && reached === at && !wokeUp) { wokeUp = true; void open(next, at).then(() => { note = t('waking'); }); return; }
        else if (services.finished) { usbDirect = true; finish(); return; }
        else if (failure?.reason !== 'unsupported' && !next.url.startsWith('usb:') && (lost ? Date.now() - lost.since < LOST_MS : Math.abs(reached - at) > 5000)) { void reconnect(next, moved); return; }
        else if (failure?.reason !== 'unsupported' && (lost || Math.abs(reached - at) > 5000)) { lost = undefined; failed = true; terminal = t('interrupted', clockTime(reached / 1000)); }
        else {
          usbDirect = true; /* the app's own way failed too: the file was at fault, not the TV */
          const broken = () => { failed = true; terminal = reason = failureText(failure); const more = !run.list || run.list.at() + 1 < run.list.videos.length; if (automatic && ++skips < MAX_SKIPS && (more || store.kids)) { if (more) terminal = t('failNext', terminal); skipping = true; skipTimer = setTimeout(() => { void go(1, true); }, SKIP_MS); } told(); };
          if (!next.url.startsWith('usb:')) { broken(); return; }
          // Without its drive no other episode can be read either. Children need not do anything: their page comes back.
          void usb().drives().then(drives => { if (current !== session || owner.signal.aborted) return; if (drives.some(d => hostOf(d.base) === hostOf(next.url))) { broken(); return; } failed = true; terminal = reason = t('usbGone'); if (store.kids) { skipping = true; skipTimer = setTimeout(() => { void shell.closeOwnedBranch(owner); }, SKIP_MS); } told(); }); return;
        }
        told();
      }, 13000, seen => {
        if (seen.timeMs > 0) { reached = seen.timeMs; if (!begun && seen.reason === 'tick') { begun = true; run.started?.(); } if (lost && seen.reason === 'tick' && seen.timeMs > lost.at + 5000) lost = undefined; } if (seen.durationMs) known = seen.durationMs; if (seen.timeMs > 5000) skips = 0;
        if (run.resume && where && seen.durationMs && (seen.reason !== 'tick' || Math.abs(seen.timeMs - savedAt) >= 10000)) { savedAt = seen.timeMs; const { folder, device, above, path } = where; /* the run may already stand at the next one */ store.observe(next, seen.timeMs, seen.durationMs, folder, device, above, path); }
      });
      session = current; busy = false; held = paused; current.start(at, paused, rateNow); update();
    }
    /** The device went away in the middle: the player waits for it and goes on from the same place by itself. */
    async function reconnect(next: NasVideo, moved: number): Promise<void> {
      const mine = lost ??= { since: Date.now(), at: reached }, paused = resting; busy = waiting = true; begun = false; update();
      for (;;) {
        await new Promise(done => setTimeout(done, LOST_STEP_MS)); if (owner.signal.aborted) return; const here = await (services.here?.(next.url) ?? true); if (owner.signal.aborted) return;
        if (here) { waiting = false; void open(next, reached, paused); kept = moved; return; }
        if (Date.now() - mine.since >= LOST_MS) break;
      }
      lost = undefined; busy = waiting = false; failed = true; terminal = t('interrupted', clockTime(reached / 1000)); update(); layer.reveal('nas-retry');
    }
    const finish = () => { services.finished!(); void shell.closeOwnedBranch(owner); }; let bare = !!services.finished;
    /** Another app must get the decoder; the player itself stays and goes on from the same place. */
    function leave(): void {
      if (away) return; away = new Promise(done => { arrive = done; }); const state = media()?.state; if (terminal || !session || state === 'closing' || state === 'closed') return; // an `open` on its way waits by itself
      cut = { paused: state === 'paused' || held && state !== 'playing', shift: kept || shift }; begun = false; quiet(); void session.close(); update();
    }
    function back(): void { away = undefined; arrive(); goOn(); }
    function goOn(): void { const was = cut; if (!was || away || busy || terminal || owner.signal.aborted) return; void open(video, reached, was.paused); kept = was.shift; }
    async function go(direction: 1 | -1, byItself = false): Promise<void> {
      if (busy || blocked || owner.signal.aborted) return;
      if (store.kids && store.kidsLeft() <= 0) { void shell.restart(); return; } // the time was up, only this video was still to end
      busy = true; clearTimeout(skipTimer); update();
      let next: NasVideo | undefined, unread = false;
      try { next = await run.step(direction); } catch { unread = true; }
      if (owner.signal.aborted) return;
      busy = false;
      if (next) { if (!byItself) skips = 0; await open(next); return; }
      if (byItself && !unread && store.kids) { void shell.closeOwnedBranch(owner); return; }
      const text = t(unread ? 'notReadable' : direction < 0 ? 'noPrevious' : 'noNext');
      if (byItself) terminal = unread ? text : failed ? reason : t('allEnded'); else note = text;
      update(); if (byItself) layer.reveal('nas-retry'); goOn();
    }
    function showCaption(raw: string, durationMs: number): void {
      clearCaption(); const text = subtitleText(raw); if (!text || !subtitles || own || owner.signal.aborted) return;
      caption.textContent = text; caption.hidden = false; captionTimer = setTimeout(clearCaption, Math.max(500, Math.min(durationMs || 4000, 15000) / (media()?.acceptedRate ?? 1)));
    }
    const named = (type: TrackType) => nameTracks(backend?.fileTracks(type) ?? [], header, type);
    /** What the TV shows itself, then what only the app can show. */
    const ownTracks = () => [...(file?.tracks ?? []).filter(t => t.kind !== 'text' || !named('TEXT').tracks.length), ...beside.map(b => b.track)];
    /** The TV cannot move its own captions in time; for an MKV the app can read and draw the same track. */
    const shownByTv = () => Math.max(0, named('TEXT').tracks.findIndex(t => t.selected)); // unless told otherwise the TV shows the first
    const twin = (at: number) => { const texts = (file?.tracks ?? []).filter(t => t.kind === 'text'); return texts.length === named('TEXT').tracks.length ? texts[at] : undefined; };
    /** `step`: −1 earlier, 1 later, 0 back to how it was written. */
    function retime(step: -1 | 0 | 1): void {
      const next = step && Math.max(-MAX_SHIFT_MS, Math.min(MAX_SHIFT_MS, shift + step * SHIFT_MS)); if (next === shift) return;
      if (!own) { const track = twin(shownByTv()); if (!track) return; clearCaption(); show(track); }
      shift = next; update();
    }
    function pick(type: TrackType): void {
      const { tracks, hidden: missing } = named(type), more = type === 'TEXT' ? ownTracks() : [], hidden = Math.max(0, missing - more.length + (type === 'TEXT' ? beside.length : 0));
      if (type === 'TEXT' ? !tracks.length && !more.length && !fileRead : !tracks.length) { note = t(type === 'TEXT' ? 'subtitlesReading' : hidden ? 'soundMissing' : 'soundNone'); update(); return; }
      shell.openModal('nas-tracks', () => {
        const node = document.createElement('section'), heading = document.createElement('h2'), others = document.createElement('p'), grid = document.createElement('div'); node.className = 'vod-picker'; grid.className = 'vod-grid vod-rate-list'; heading.textContent = t(type === 'TEXT' ? 'subtitles' : 'sound');
        others.textContent = hidden ? t(type === 'TEXT' ? 'hiddenSubtitles' : 'hiddenSound', hidden) : type === 'TEXT' && !tracks.length && !more.length ? t('subtitlesNone') : ''; others.hidden = !others.textContent;
        const seen = new Map<string, number>(), label = (track: { language: string; name?: string; codec: string; channels: number }, at: number) => { const text = trackLabel(track, at), times = (seen.get(text) ?? 0) + 1; seen.set(text, times); return times > 1 ? `${text} (${times})` : text; };
        const choose = (track: NamedTrack | undefined) => () => {
          const result = track ? backend?.selectTrack(type, track.index) ?? 'failed' : 'accepted';
          if (track && result === 'accepted') wantedTracks[type] = { language: track.language, name: track.name ?? '', position: tracks.indexOf(track) };
          if (type === 'TEXT' && result === 'accepted') { subtitles = !!track; clearCaption(); show(undefined); }
          note = result === 'accepted' ? '' : t(result === 'busy' ? 'switchBusy' : 'switchRefused'); void shell.back();
        };
        const buttons = tracks.map((track, i) => { const b = makeButton(`nas-track-${i}`, label(track, i), choose(track)); b.setAttribute('aria-pressed', String(type === 'AUDIO' ? track.selected : subtitles && (own ? own === twin(i) : track.selected))); return b; });
        buttons.push(...more.map((track, i) => { const at = tracks.length + i, b = makeButton(`nas-track-${at}`, label({ language: track.language, name: track.name, codec: '', channels: 0 }, at), () => { wantedTracks.TEXT = { language: track.language, name: track.name, position: at }; subtitles = true; clearCaption(); show(track); note = ''; void shell.back(); }); b.setAttribute('aria-pressed', String(subtitles && track === own)); return b; }));
        if (type === 'TEXT') { const off = makeButton('nas-track-off', t('subtitlesOff'), choose(undefined)); off.setAttribute('aria-pressed', String(!subtitles)); buttons.unshift(off); }
        node.dataset.initialFocusId = (buttons.find(b => b.getAttribute('aria-pressed') === 'true') ?? buttons[0]!).dataset.focusId!;
        grid.append(...buttons); node.append(heading, others, grid); return node;
      });
    }
    /** Once per file, after the picture runs: the names for the lists, then the viewer's usual tracks. */
    async function readTracks(current: NasVideo): Promise<void> {
      const { signal } = texts, [read, found, files] = await Promise.all([nasTracks(current, owner.signal, relayed), nasSubtitles(current, signal).catch(() => undefined), besideSubtitles(current, signal)]); if (owner.signal.aborted || signal.aborted || video !== current) return;
      if (!ready()) { tracksRead = false; return; } // a seek is running: ask again after it
      header = read; file = found; beside = files; fileRead = true; if (note === t('subtitlesReading')) note = ''; keepTracks();
      if (kept) { const track = own ?? twin(shownByTv()); if (track && !own) { clearCaption(); show(track); } if (track) shift = kept; kept = 0; }
      const codecs = header.some(t => t.type === 'AUDIO') ? header.filter(t => t.type === 'AUDIO') : backend?.fileTracks('AUDIO') ?? []; // the app turns DTS in an MKV that comes through it into AC-3, so this list no longer shows it there
      const convertible = video.format === 'MKV' && !relayed && codecs.some(track => /^A_DTS/.test(track.codec));
      silent = codecs.length > 0 && codecs.every(track => SILENT.test(track.codec)) ? t(convertible ? 'noSoundShare' : 'noSound') : ''; update();
    }
    function keepTracks(): void {
      const { sound, subtitles: caption } = store.view(), language = caption === 'auto' || caption === 'off' ? undefined : caption;
      for (const type of ['AUDIO', 'TEXT'] as const) {
        const wanted = wantedTracks[type], { tracks } = named(type), mine = type === 'TEXT' ? ownTracks() : [];
        if (type === 'TEXT') { const choice = wanted ? sameTrack([...tracks, ...mine], wanted) : beside.length ? usualSubtitle(beside.map(b => b.track), language) : tracks.length ? undefined : usualSubtitle(mine, language), track = mine.find(m => m === choice); if (track) { if (subtitles) { clearCaption(); show(track); } continue; } }
        const track = wanted ? sameTrack(tracks, wanted) : type === 'TEXT' ? tracks.find(track => inLanguage(track, language)) : sound === 'auto' ? undefined : tracks.find(track => inLanguage(track, sound)); if (track && !track.selected) backend?.selectTrack(type, track.index);
      }
    }
    /** Closes whatever is open over the player. */
    async function toPlayer(): Promise<void> { while (panel.inert && !owner.signal.aborted) await shell.back(); }
    function playlist(): void {
      const list = run.list!; if (busy || blocked) return;
      shell.openModal('nas-playlist', () => {
        const node = document.createElement('section'), heading = document.createElement('h2'), grid = document.createElement('div'); node.className = 'vod-picker nas-playlist'; grid.className = 'vod-grid vod-rate-list'; heading.textContent = t('playlistAt', list.at() + 1, list.videos.length);
        grid.append(...list.videos.map((item, i) => { const b = makeButton(`nas-play-${i}`, item.title, () => { void toPlayer().then(() => { if (i === list.at() && !terminal || owner.signal.aborted) return; skips = 0; void open(list.choose(i)); }); }); b.setAttribute('aria-pressed', String(i === list.at())); return b; }));
        node.dataset.initialFocusId = `nas-play-${list.at()}`; node.append(heading, grid); return node;
      });
    }
    const button = (id: string, label: string, action: () => void) => { const b = makeButton(id, label, () => { if (!owner.signal.aborted) action(); }); controls.append(b); return b; };
    const previous = button('nas-previous', t('previous'), () => { void go(-1); });
    const toggle = button('nas-toggle', t('pause'), () => { note = ''; session?.toggle(); update(); });
    const following = button('nas-next', t('next'), () => { void go(1); });
    const again = button('nas-retry', t('failRetry'), () => { note = ''; if (terminal && !blocked && !busy) { wanted = toggle; void open(video, failed ? reached : 0); } });
    const text = button('nas-subtitles', t('subtitles'), () => pick('TEXT')), audio = button('nas-audio', t('sound'), () => pick('AUDIO'));
    const rate = button('nas-rate', '', () => openRatePicker(shell, VOD_RATES, media()?.acceptedRate ?? 1, value => { const result = session?.setRate(value) ?? 'busy'; if (result === 'accepted') rateNow = value; update(); return result; }));
    const picture = button('nas-picture', '', () => { if (backend?.setFill(!fill)) fill = !fill; else note = t('pictureRefused'); update(); });
    const size = button('nas-caption-size', '', () => { store.keepView({ caption: SIZES[(SIZES.indexOf(store.view().caption) + 1) % SIZES.length]! }); captionSize(); });
    const captionSize = () => { const now = store.view().caption; caption.dataset.size = now; setText(size, t('captionSize', t(now))); }; captionSize();
    const offset = button('nas-subtitle-shift', '', () => retime(0));
    const auto = button('nas-automatic', '', () => { automatic = !automatic; if (!automatic) clearTimeout(skipTimer); update(); });
    /** Speed, sound and subtitles as they are now: for this time only, unless the viewer keeps them for every video. */
    const usual = (): Pick<NasView, 'rate' | 'sound' | 'subtitles'> => {
      const { sound, subtitles: caption } = store.view(), code = (type: TrackType) => { const wanted = wantedTracks[type]; return wanted && TRACK_LANGUAGES.find(language => inLanguage(wanted, language)); };
      return { rate: rateNow, sound: code('AUDIO') ?? sound, subtitles: !subtitles ? 'off' : code('TEXT') ?? (caption === 'off' ? 'auto' : caption) };
    };
    const isUsual = () => { const now = usual(), kept = store.view(); return now.rate === kept.rate && now.sound === kept.sound && now.subtitles === kept.subtitles; };
    const keep = store.kids ? undefined : button('nas-keep', '', () => { store.keepView(usual()); update(); });
    const start = button('nas-restart', t('resumeStart'), () => { note = ''; void toPlayer().then(() => { if (ready()) jump(0); }); });
    if (run.list) button('nas-playlist', t('playlist'), playlist);
    /** Left and Right on the subtitle line move the subtitles in time. */
    const settingsKey = (event: KeyboardEvent) => {
      const step = ['ArrowLeft', 'Left'].includes(event.key) || event.keyCode === 37 ? -1 : ['ArrowRight', 'Right'].includes(event.key) || event.keyCode === 39 ? 1 : 0; if (!step || document.activeElement !== offset) return false;
      retime(step); return true;
    };
    content.append(title, timeline, status, controls); const wake = makeButton('nas-show-controls', t('showControls'), () => {}); wake.className = 'vod-wake'; wake.hidden = true; panel.append(content, view.node, caption, wake);
    const mood = document.createElement('p'); let felt: 'busy' | 'sorry' | '' = ''; if (store.kids) panel.append(mood);
    const presentation: PlayerPresentation = new PlayerPresentation(owner, panel, title, timeline, status, controls, ['nas-previous', 'nas-toggle', 'nas-next', 'nas-retry', 'nas-subtitles', 'nas-audio'],
      { preview: move, confirm: commit, target: () => preview.targetMs, stepMs },
      { openSettings: buttons => openPlayerSettings(shell, buttons, settingsKey), iconOnly: ['nas-previous', 'nas-toggle', 'nas-next'], icons: { 'nas-previous': ICONS.previous, 'nas-toggle': ICONS.pause, 'nas-next': ICONS.next, 'nas-retry': ICONS.restart, 'nas-subtitles': ICONS.subtitles, 'nas-audio': ICONS.sound } });
    const layer = new VodControls(owner, panel, content, wake, () => preview.targetMs === undefined && ready(), { toggle: () => { if (!ready()) return false; toggle.click(); return true; }, seek: direction => move(direction * stepMs()) });
    // Children get three big buttons; sound, subtitles and speed follow what their parents chose in the settings.
    if (store.kids) for (const b of [text, audio, panel.querySelector<HTMLElement>('[data-focus-id=player-more]')!]) setHidden(b, true);
    /** Where the focus waits while a video opens: OK does nothing there. */
    const spare = panel.querySelector<HTMLElement>('[data-focus-id=player-timeline]')!; let wanted: HTMLButtonElement | undefined = toggle, parked: HTMLElement = spare;
    shell.modalInput(owner, {
      back() { if (preview.targetMs !== undefined) { disarm(); preview.cancel(); update(); return true; } return !bare && layer.back(); },
      key: event => layer.key(event) || presentation.key(event),
      media(command) {
        if (command === 'stop') { void shell.closeOwnedBranch(owner); return true; }
        if (command === 'forward' || command === 'rewind') { if (!panel.inert && move((command === 'forward' ? 1 : -1) * stepMs())) layer.reveal('player-timeline'); return true; }
        const state = media()?.state; if (!ready() || command === 'play' && state !== 'paused' || command === 'pause' && state !== 'playing') return true;
        toggle.click(); if (state === 'playing') layer.reveal('nas-toggle'); return true;
      },
    });
    function update(): void {
      if (owner.signal.aborted) return;
      if (terminal) panel.classList.remove('bare'); const s = media(), available = ready(), playing = s?.state === 'playing'; if (playing) held = false; if (playing || s?.state === 'paused') resting = !playing;
      // DTS and TrueHD are the usual reason for a picture without sound: say it once the file tells its tracks.
      if (available && playing && !tracksRead && (s?.timeMs ?? 0) > 1500) { tracksRead = true; if (fill) backend?.setFill(true); void readTracks(video); }
      if (feed && s && !s.seeking && !busy && ['playing', 'paused'].includes(s.state)) view.show(feed.script, feed.at(Math.max(0, clock.frame({ source: video.url, timeMs: s.timeMs, durationMs: length(), playing, seeking: false, buffering: !!s.buffering, rate: s.acceptedRate ?? 1 }, performance.now()) - shift)), { aspect: file?.aspect ?? 0, fill, scale: SIZE_SCALE[store.view().caption] }); else view.clear();
      setText(title, video.title);
      setText(status, [terminal || (waiting ? t('reconnecting') : busy || !s || ['loading', 'preparing', 'ready', 'closing'].includes(s.state) ? t('loading') : s.seeking ? t('seeking') : s.buffering ? t('buffering') : ''), terminal ? '' : silent, note].filter(Boolean).join(' · '));
      const feels = !store.kids ? '' : terminal ? 'sorry' : busy || !s || ['loading', 'preparing', 'ready', 'closing'].includes(s.state) || s.buffering ? 'busy' : ''; if (feels !== felt) tell(mood, felt = feels);
      for (const b of [previous, following]) setDisabled(b, busy || blocked);
      // Pause stays reachable during a jump: Down from the bar would land on Previous and the next OK would change the video.
      setDisabled(toggle, !available && !(s?.seeking && !busy && !terminal)); for (const b of [audio, text]) setDisabled(b, !available);
      setDisabled(rate, !playing || !available); setDisabled(picture, !available); setDisabled(start, !available); setDisabled(offset, !available || !subtitles || !own && !twin(shownByTv())); setHidden(again, !terminal || blocked); setDisabled(again, busy);
      setLabel(again, t(failed ? 'failRetry' : 'watchAgain')); setLabel(toggle, t(playing ? 'pause' : 'play')); setIcon(toggle, playing ? ICONS.pause : ICONS.play); setText(rate, t('speed', rateName(s?.acceptedRate ?? 1))); setText(picture, t('pictureShape', t(fill ? 'pictureFill' : 'pictureOriginal')));
      setText(offset, t('captionShift', !shift ? t('shiftNone') : t(shift > 0 ? 'shiftLater' : 'shiftEarlier', Math.abs(shift) / 1000))); setText(auto, t('autoNext', t(automatic ? 'on' : 'off'))); if (keep) setText(keep, t(isUsual() ? 'keptDefault' : 'keepDefault'));
      presentation.update(place(), length() || known || video.durationMs, available && !!length(), run.label);
      layer.update(!!playing, !available || preview.targetMs !== undefined); if (bare && playing && available) { bare = !layer.hide(); if (!bare) panel.classList.remove('bare'); }
      // Opening disables the controls: the focus waits on a usable one, then returns to where the viewer was (Pause at first).
      const active = document.activeElement as HTMLButtonElement | null; if (panel.inert) return;
      if (wanted && active === parked && !wanted.disabled) { const back = wanted; wanted = undefined; back.focus(); return; }
      if (active && active !== document.body && !(panel.contains(active) && (active.disabled || !!active.closest('[hidden]')))) { if (active !== parked && panel.contains(active)) wanted = undefined; return; }
      wanted ??= active && controls.contains(active) ? active : toggle; parked = [toggle, ...(failed ? [again] : []), following, again].find(b => !b.disabled) ?? spare; parked.focus();
    }
    panel.classList.toggle('bare', bare); document.body.classList.add('playing-media'); owner.add('nas-style', () => { document.body.classList.remove('playing-media'); services.closed?.(); });
    const stop = () => { void session?.close(); }; owner.signal.addEventListener('abort', stop, { once: true });
    owner.add('nas-session', async () => { owner.signal.removeEventListener('abort', stop); if (session && !(await session.close()).closed) throw new DomainError('unknown'); });
    const mine = onScreen.player = { leave, back, playing: () => media()?.state === 'playing', left: () => terminal ? 0 : Math.max(0, length() - place()) }; owner.add('nas-screen', () => { if (onScreen.player === mine) delete onScreen.player; arrive(); }); owner.add('nas-timers', quiet); const timer = setInterval(update, 200); owner.add('nas-update', () => clearInterval(timer));
    panel.dataset.initialFocusId = 'nas-toggle'; reached = services.from ?? resumeAt(); void open(first, services.from); return panel;
  });
}
