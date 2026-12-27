import { coded } from '../contracts/index.ts';
import { isShare, type NasVideo } from '../contracts/nas.ts';
import type { PageRoute } from '../contracts/navigation.ts';
import { nasShare } from '../platform/nas-share.ts';
import { hostOf } from '../contracts/nas.ts';
import { button, clockTime, el, symbol, wire } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { signIn } from './devices.ts';
import { filmsOf, known, list, playRandom, playVideo, sorted, trouble, type App, type Listing } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
const CHUNK = 120, COLUMNS = 4, FOLDER = 'M3 5h6l2 3h10v11H3Z', FILM = 'M7 4v16l13-8Z';
const quality = (video: NasVideo) => { const width = Number(video.resolution.split('×')[0]); return width >= 3200 ? '4K' : width >= 1200 ? 'HD' : ''; };
/** One folder. With pictures (media servers draw them) videos are tiles, else lines, so that long names stay readable. */
export function filesPage(owner: ResourceOwner, app: App, route: Extract<PageRoute, { page: 'files' }>): HTMLElement {
  const { device, folder } = route, node = el('section', 'page'), status = el('p', 'status'), tools = el('div', 'tools'), folders = el('div'), videos = el('div'); status.setAttribute('role', 'status');
  let listing: Listing | undefined, entries: Listing['entries'] = [], shown = 0, tiles = false, marks: (() => void)[] = [], reading: AbortController | undefined;
  const begin = () => { reading?.abort(); return reading = new AbortController(); }, act = (id: string, label: string, action: () => void) => button(id, label, () => { if (!owner.signal.aborted) action(); });
  const random = act('files-random', t('random'), () => { void shuffle(); }), order = act('files-order', '', () => { app.store.keepView({ order: app.store.view().order === 'date' ? 'name' : 'date' }); show(listing!, 'files-order'); });
  const refresh = act('files-refresh', t('refresh'), () => { void load(); }), other = act('files-user', t('otherUser'), () => signIn(app, device, () => { void load(); }));
  const lines = (box: HTMLElement, wide: number) => { const cards = [...box.querySelectorAll<HTMLElement>('button')]; return Array.from({ length: Math.ceil(cards.length / wide) }, (_, i) => cards.slice(i * wide, (i + 1) * wide)); };
  const layout = () => wire([[...tools.querySelectorAll('button')], ...lines(folders, tiles ? COLUMNS : 1), ...lines(videos, tiles ? COLUMNS : 1)]);
  /** Moves the focus only while the viewer is on this page. */
  const land = (target: HTMLElement | null | undefined) => { const active = document.activeElement; if (target && !document.querySelector('#overlays>section') && (!active || active === document.body || node.contains(active))) target.focus(); };
  const refreshMarks = () => { if (!owner.signal.aborted) for (const mark of marks) mark(); };
  function card(entry: Listing['entries'][number], id: string): HTMLButtonElement {
    const name = el('span', 'row-name', entry.title);
    if (entry.kind === 'folder') { const b = act(id, '', () => { void app.shell.navigate({ page: 'files', device, folder: entry.id, title: entry.title }); }); b.className = tiles ? 'tile-folder' : 'row'; b.append(symbol(FOLDER), name); b.setAttribute('aria-label', t('folder', entry.title)); return b; }
    const b = act(id, '', () => playVideo(app, device, listing!.folder, filmsOf(entries), entry, refreshMarks)), note = el('span', 'row-note'), bar = el('progress'); bar.setAttribute('aria-hidden', 'true');
    const mark = () => {
      const { at, length, done } = app.store.progress(entry), words = [done ? t('watched') : at ? t('watchedTo', clockTime(at / 1000)) : '', length ? clockTime(length / 1000) : '', quality(entry)].filter(Boolean).join(' · ');
      note.textContent = words; bar.hidden = !at || !length; bar.max = length || 1; bar.value = at; b.classList.toggle('seen', done); b.setAttribute('aria-label', [entry.title, words].filter(Boolean).join(', '));
    };
    if (tiles) {
      const cover = el('span', 'cover'); cover.append(symbol(FILM)); if (entry.picture) { const image = el('img'); image.alt = ''; image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.remove(); image.src = entry.picture; cover.append(image); }
      cover.append(bar); b.className = 'tile'; b.append(cover, name, note);
    } else { b.className = 'row'; b.append(symbol(FILM), name, bar, note); }
    mark(); marks.push(mark); return b;
  }
  /** A long folder is drawn in steps, the next one when the focus comes near the end. */
  function draw(upTo: number): void { for (let i = shown; i < Math.min(entries.length, upTo); i++) { const entry = entries[i]!; (entry.kind === 'folder' ? folders : videos).append(card(entry, `file-${i}`)); } shown = Math.max(shown, Math.min(entries.length, upTo)); layout(); }
  const number = (id: string | undefined) => Number(/^file-(\d+)$/.exec(id ?? '')?.[1] ?? -1);
  const near = (event: FocusEvent) => { const index = number((event.target as HTMLElement).dataset.focusId); if (index >= 0 && shown < entries.length && index >= shown - COLUMNS * 4) draw(shown + CHUNK); };
  function show(read: Listing, focusId?: string): void {
    listing = read; entries = sorted(app, read.entries); shown = 0; marks = []; folders.replaceChildren(); videos.replaceChildren(); const films = filmsOf(entries), inner = entries.length - films.length;
    tiles = films.some(film => film.picture); folders.className = tiles ? 'tiles' : 'rows'; videos.className = tiles ? 'tiles' : 'rows';
    status.textContent = entries.length ? [inner ? t('folders', inner) : '', films.length ? t('videos', films.length) : ''].filter(Boolean).join(' · ') : t('noVideos');
    order.textContent = t(app.store.view().order === 'date' ? 'byDate' : 'byName'); tools.replaceChildren(...(entries.length ? [random] : []), ...(films.length > 1 && films.some(film => film.date) ? [order] : []), refresh, ...(!folder && isShare(device) ? [other] : []));
    draw(Math.max(CHUNK, number(focusId) + COLUMNS * 4)); const wanted = focusId ? node.querySelector<HTMLElement>(`[data-focus-id="${focusId}"]`) : null; node.dataset.initialFocusId = (wanted ?? folders.querySelector('button') ?? videos.querySelector('button') ?? refresh).dataset.focusId!;
    if (node.isConnected) land(node.querySelector<HTMLElement>(`[data-focus-id="${node.dataset.initialFocusId}"]`));
  }
  function failed(error: unknown): void {
    status.textContent = trouble(error, device); const again = act('files-again', t('retry'), () => { void load(); }), login = isShare(device) && coded(error) === 'login'; tools.replaceChildren(again, ...(isShare(device) && (login || coded(error) === 'permission') ? [other] : [])); folders.replaceChildren(); videos.replaceChildren(); layout(); land(again);
    if (login && !document.querySelector('#overlays>section')) signIn(app, device, () => { void load(); }, !!nasShare().logins.read(hostOf(device.base)));
  }
  async function load(focusId?: string): Promise<void> {
    const { signal } = begin(); status.textContent = t('opening');
    try { const read = await list(app, device, folder, signal, (done, total) => { if (!signal.aborted) status.textContent = t('reading', done, total); }); if (!signal.aborted) show(read, focusId); } catch (error) { if (!signal.aborted) failed(error); }
  }
  async function shuffle(): Promise<void> {
    const { signal } = begin(), before = status.textContent; status.textContent = t('randomSearch');
    try { const some = await playRandom(app, owner, device, listing!, signal, refreshMarks); if (!signal.aborted) status.textContent = some ? before : t('noVideos'); } catch (error) { if (!signal.aborted) status.textContent = trouble(error, device); }
  }
  node.addEventListener('focusin', near); owner.add('files-page', () => reading?.abort()); node.append(el('h1', '', route.title), status, tools, folders, videos);
  const from = app.shell.navigation.current.anchor.focusId, before = known(app, device, folder); if (before) show(before, from); else void load(from); return node;
}
