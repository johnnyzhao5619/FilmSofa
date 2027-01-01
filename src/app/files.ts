import { coded } from '../contracts/index.ts';
import { isShare, type NasVideo } from '../contracts/nas.ts';
import type { PageRoute } from '../contracts/navigation.ts';
import { nasShare } from '../platform/nas-share.ts';
import { hostOf } from '../contracts/nas.ts';
import { button, clockTime, el, symbol, wire } from '../ui/dom.ts';
import { kidCard, pickButton, tell, watching } from '../ui/kids-art.ts';
import { t } from '../ui/words.ts';
import { signIn } from './devices.ts';
import { choose } from './dialogs.ts';
import { kidCovers } from './kid-covers.ts';
import { KID_COLUMNS } from './kids.ts';
import { clockButton } from './kids-time.ts';
import { filmsOf, known, list, photoFolder, photosOf, playRandom, playVideo, sorted, trouble, whereIs, type App, type Listing } from './library.ts';
import { ICONS } from './player-presentation.ts';
import { folderPhotos, framePhotos, openPhotos } from './photos.ts';
import { toList } from './lists.ts';
import { newPin } from './pin.ts';
import { thumbs } from './thumbs.ts';
import type { ResourceOwner } from './resource-owner.ts';
const BACK = 'M14 5 7 12l7 7M7 12h13';
const CHUNK = 120, COLUMNS = 4, PHOTO_COLUMNS = 6, FOLDER = 'M3 5h6l2 3h10v11H3Z', FILM = 'M7 4v16l13-8Z', PHOTO = 'M3 5h18v14H3ZM3 16l5-5 4 4 3-3 6 5M15.5 8.5h.01';
const quality = (video: NasVideo) => { const width = Number(video.resolution.split('×')[0]); return width >= 3200 ? '4K' : width >= 1200 ? 'HD' : ''; };
/** One folder. With pictures (media servers draw them) videos are tiles, else lines, so that long names stay readable. Photos are always tiles. */
export function filesPage(owner: ResourceOwner, app: App, route: Extract<PageRoute, { page: 'files' }>): HTMLElement {
  const { device, folder } = route, node = el('section', 'page'), status = el('p', 'status'), tools = el('div', 'tools'), folders = el('div'), videos = el('div'), photos = el('div', 'photo-tiles'), small = thumbs(owner, document.getElementById('pages')!); status.setAttribute('role', 'status');
  let listing: Listing | undefined, entries: Listing['entries'] = [], shown = 0, tiles = false, marks: (() => void)[] = [], reading: AbortController | undefined, /** Ends the search for a random video: something else was pressed. */ unsearch = () => {};
  const begin = () => { unsearch(); reading?.abort(); return reading = new AbortController(); }, act = (id: string, label: string, action: () => void) => button(id, label, () => { if (owner.signal.aborted) return; unsearch(); action(); });
  const random = app.store.kids ? pickButton('files-random', t('kidsPick'), () => { void shuffle(); }) : act('files-random', t('random'), () => { void shuffle(); }), order = act('files-order', '', () => { app.store.keepView({ order: app.store.view().order === 'date' ? 'name' : 'date' }); show(listing!, 'files-order'); });
  const { store } = app, { kids } = store, place = () => ({ ...whereIs(app, device, listing!.folder), title: route.title }), inFrame = () => store.chosen('photos', place()), hidden = store.hidden(whereIs(app, device, folder));
  const slides = act('files-slides', t('slideshow'), () => openPhotos(app, framePhotos(app, [place()]), 0, true));
  const frame = () => app.say(t(store.tick('photos', place()) ? 'frameAdded' : 'frameTaken'));
  /** A folder that becomes private disappears at once, so the page goes back. Inside a private one only its own page can end that. */
  const secret = () => {
    if (store.chosen('private', place())) { store.tick('private', place()); app.say(t('privateTaken')); return; }
    const hide = () => { if (!store.tick('private', place())) { app.say(t('restart')); return; } app.say(t('privateAdded')); void app.shell.back(); }; if (app.pin.known) hide(); else newPin(app, hide);
  };
  const pictures = act('files-photos', t('photosTitle'), () => { void toPhotos(); }), library = !folder && device.base.startsWith('http:');
  const otherUser = () => signIn(app, device, () => { void load(); }), other = act('files-user', t('otherUser'), otherUser);
  let extras: (() => readonly (readonly [string, () => void])[]) = () => []; const more = act('files-more', t('more'), () => choose(app.shell, 'files-more', t('more'), '', extras()));
  const covers = kidCovers(app, owner, small), homeward = act('kids-back', '', () => { void app.shell.back(); }); homeward.className = 'kids-round'; homeward.setAttribute('aria-label', t('back')); homeward.append(symbol(BACK));
  const time = kids ? clockButton(app) : []; if (kids) { node.classList.add('kids'); watching(node); }
  /** Children get a picture of it, everybody else the words. */
  const say = (mood: 'busy' | 'sorry' | '', words = '') => { if (kids) tell(status, mood, words); else status.textContent = words; };
  const lines = (box: HTMLElement, wide: number) => { const cards = [...box.querySelectorAll<HTMLElement>('button')]; return Array.from({ length: Math.ceil(cards.length / wide) }, (_, i) => cards.slice(i * wide, (i + 1) * wide)); };
  const layout = () => wire([[...tools.querySelectorAll('button')], ...lines(folders, kids ? KID_COLUMNS : tiles ? COLUMNS : 1), ...lines(videos, kids ? KID_COLUMNS : tiles ? COLUMNS : 1), ...lines(photos, PHOTO_COLUMNS)]);
  /** Moves the focus only while the viewer is on this page. */
  const land = (target: HTMLElement | null | undefined) => { const active = document.activeElement; if (target && !document.querySelector('#overlays>section') && (!active || active === document.body || node.contains(active))) target.focus(); };
  const refreshMarks = () => { if (!owner.signal.aborted) for (const mark of marks) mark(); };
  function card(entry: Listing['entries'][number], id: string): HTMLButtonElement {
    const look = Number(id.slice(5)), name = el('span', 'row-name', entry.title);
    if (kids && entry.kind === 'folder') { const kid = kidCard(id, look, entry.title, false, () => { void app.shell.navigate({ page: 'files', device, folder: entry.id, title: entry.title }); }), { card } = kid; covers.folder(kid, whereIs(app, device, entry.id)); card.setAttribute('aria-label', t('folder', entry.title)); return card; }
    if (entry.kind === 'folder') { const b = act(id, '', () => { void app.shell.navigate({ page: 'files', device, folder: entry.id, title: entry.title }); }); b.className = tiles ? 'tile-folder' : 'row'; b.append(symbol(FOLDER), name); b.setAttribute('aria-label', t('folder', entry.title)); return b; }
    if (entry.kind === 'photo') {
      const b = act(id, '', () => { const all = photosOf(entries); openPhotos(app, folderPhotos(device, route.title, all), all.indexOf(entry), false); }), cover = el('span', 'cover'); b.className = 'tile photo-tile'; b.setAttribute('aria-label', entry.title); cover.append(symbol(PHOTO)); b.append(cover);
      if (!entry.picture) small(cover, entry); else { const image = el('img'); image.alt = ''; image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.onerror = () => { image.remove(); small(cover, entry); }; image.src = entry.picture; cover.append(image); } return b;
    }
    const watch = () => { unsearch(); playVideo(app, device, listing!.folder, filmsOf(entries), entry, refreshMarks); }, kid = kids ? kidCard(id, look, entry.title, true, watch) : undefined, b = kid?.card ?? act(id, '', watch), note = el('span', 'row-note'), bar = el('progress'); bar.setAttribute('aria-hidden', 'true');
    const mark = () => {
      const { at, length, done } = app.store.progress(entry), words = [done ? t('watched') : at ? t('watchedTo', clockTime(at / 1000)) : '', length ? clockTime(length / 1000) : '', quality(entry)].filter(Boolean).join(' · ');
      note.textContent = words; bar.hidden = !at || !length; bar.max = length || 1; bar.value = at; b.classList.toggle('seen', done); b.setAttribute('aria-label', [entry.title, words].filter(Boolean).join(', '));
    };
    if (kid) { covers.video(kid, entry); kid.cover.append(bar); } else if (tiles) {
      const cover = el('span', 'cover'); cover.append(symbol(FILM)); if (entry.picture) { const image = el('img'); image.alt = ''; image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.remove(); image.src = entry.picture; cover.append(image); }
      cover.append(bar); b.className = 'tile'; b.append(cover, name, note);
    } else { b.className = 'row'; b.append(symbol(FILM), name, bar, note); }
    mark(); marks.push(mark); return b;
  }
  /** A long folder is drawn in steps, the next one when the focus comes near the end. */
  function draw(upTo: number): void { for (let i = shown; i < Math.min(entries.length, upTo); i++) { const entry = entries[i]!; ({ folder: folders, video: videos, photo: photos })[entry.kind].append(card(entry, `file-${i}`)); } shown = Math.max(shown, Math.min(entries.length, upTo)); layout(); }
  const number = (id: string | undefined) => Number(/^file-(\d+)$/.exec(id ?? '')?.[1] ?? -1);
  const near = (event: FocusEvent) => { const index = number((event.target as HTMLElement).dataset.focusId); if (index >= 0 && shown < entries.length && index >= shown - PHOTO_COLUMNS * 4) draw(shown + CHUNK); };
  function show(read: Listing, focusId?: string): void {
    listing = read; const { places } = store.range('private');
    entries = sorted(app, read.entries).filter(e => e.kind === 'folder' ? hidden || !store.hidden(whereIs(app, device, e.id), places) : !kids || e.kind === 'video'); shown = 0; marks = []; folders.replaceChildren(); videos.replaceChildren(); photos.replaceChildren(); const films = filmsOf(entries), pictured = photosOf(entries), inner = entries.length - films.length - pictured.length;
    tiles = films.some(film => film.picture) || !films.length && pictured.length > 0; folders.className = videos.className = kids ? 'kid-cards' : tiles ? 'tiles' : 'rows';
    if (kids) say(entries.length ? '' : 'sorry', t('empty')); else status.textContent = entries.length ? [inner ? t('folders', inner) : '', films.length ? t('videos', films.length) : '', pictured.length ? t('photos', pictured.length) : ''].filter(Boolean).join(' · ') : t('empty');
    order.textContent = t(app.store.view().order === 'date' ? 'byDate' : 'byName'); const dates = films.length > 1 ? films : pictured;
    const own = () => !!folder && store.chosen('private', place());
    /** What is needed now and then waits behind one button, so that playing is always first. */
    extras = () => [...(!hidden && (pictured.length || inner && !library) ? [[t(inFrame() ? 'frameHas' : 'frameAdd'), frame] as const] : []), ...(!hidden && (films.length || inner) ? [[t('listAdd'), () => toList(app, place())] as const] : []), ...(folder && (own() || !hidden) ? [[t(own() ? 'privateTake' : 'privateAdd'), secret] as const] : []), [t('refresh'), () => { void load(); }], ...(!folder && isShare(device) ? [[t('otherUser'), otherUser] as const] : [])];
    if (kids) tools.replaceChildren(homeward, ...(films.length || inner ? [random] : []), ...time); else tools.replaceChildren(...(films.length || inner ? [random] : []), ...(pictured.length || inner && !library ? [slides] : []), ...(library ? [pictures] : []), ...(dates.length > 1 && dates.some(file => file.date) ? [order] : []), more);
    draw(Math.max(CHUNK, number(focusId) + PHOTO_COLUMNS * 4)); const wanted = focusId ? node.querySelector<HTMLElement>(`[data-focus-id="${focusId}"]`) : null; node.dataset.initialFocusId = (wanted ?? folders.querySelector('button') ?? videos.querySelector('button') ?? photos.querySelector('button') ?? (kids ? homeward : more)).dataset.focusId!;
    if (node.isConnected) land(node.querySelector<HTMLElement>(`[data-focus-id="${node.dataset.initialFocusId}"]`));
  }
  function failed(error: unknown): void {
    say('sorry', kids ? t('kidsHelp', trouble(error, device)) : trouble(error, device)); const again = act('files-again', t('retry'), () => { void load(); }), login = !kids && isShare(device) && coded(error) === 'login'; if (kids) { again.className = 'kids-round'; again.textContent = ''; again.setAttribute('aria-label', t('retry')); again.append(symbol(ICONS.restart)); } tools.replaceChildren(...(kids ? [homeward] : []), again, ...time, ...(!kids && isShare(device) && (login || coded(error) === 'permission') ? [other] : [])); folders.replaceChildren(); videos.replaceChildren(); photos.replaceChildren(); layout(); land(again);
    if (login && !document.querySelector('#overlays>section')) signIn(app, device, () => { void load(); }, !!nasShare().logins.read(hostOf(device.base)));
  }
  async function load(focusId?: string): Promise<void> {
    const { signal } = begin(); say('busy', t('opening'));
    try { const read = await list(app, device, folder, signal, (done, total) => { if (!signal.aborted) if (!kids) status.textContent = t('reading', done, total); }); if (!signal.aborted) show(read, focusId); } catch (error) { if (!signal.aborted) failed(error); }
  }
  async function toPhotos(): Promise<void> {
    const { signal } = begin(), before = status.textContent; status.textContent = t('opening');
    try { const at = await photoFolder(app, device, signal); if (signal.aborted) return; status.textContent = at ? before : t('noPhotos'); if (at) void app.shell.navigate({ page: 'files', device, folder: at, title: t('photosTitle') }); } catch (error) { if (!signal.aborted) status.textContent = trouble(error, device); }
  }
  async function shuffle(): Promise<void> {
    const { signal } = begin(), before = status.textContent ?? '', quiet = () => say('', kids ? '' : before); unsearch = () => { unsearch = () => {}; reading!.abort(); quiet(); }; say('busy', t('randomSearch'));
    try { const some = await playRandom(app, owner, device, listing!, signal, refreshMarks); if (signal.aborted) return; unsearch = () => {}; if (some) quiet(); else say('sorry', t('noVideos')); } catch (error) { if (signal.aborted) return; unsearch = () => {}; say('sorry', kids ? t('kidsHelp', trouble(error, device)) : trouble(error, device)); }
  }
  node.addEventListener('focusin', near); owner.add('files-page', () => reading?.abort()); node.append(el('h1', '', route.title), status, tools, folders, videos, photos);
  const from = app.shell.navigation.current.anchor.focusId, before = known(app, device, folder); if (before) show(before, from); else void load(from); return node;
}
