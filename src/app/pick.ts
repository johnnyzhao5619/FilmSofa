import { coded } from '../contracts/index.ts';
import { inside, isList, isShare, type NasEntry, type RangeKind, type Where } from '../contracts/nas.ts';
import type { PageRoute } from '../contracts/navigation.ts';
import type { FramePlace } from '../platform/nas-store.ts';
import { usb } from '../platform/usb.ts';
import { button, el, symbol, wire } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { signIn } from './devices.ts';
import { choose } from './dialogs.ts';
import { enterKids } from './kids-time.ts';
import { deviceName, known, list, photoFolder, sorted, trouble, whereIs, type App, type Listing } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
/** First the device, then its folders. A media server keeps photos and videos apart, so for private folders it is asked which. */
export async function pickDevice(app: App, owner: ResourceOwner, kind: RangeKind, status: HTMLElement): Promise<void> {
  const { shell, store } = app, drives = await usb().drives(); if (owner.signal.aborted) return;
  const open = async (device: FramePlace['device'], title: string, photos: boolean) => {
    if (!photos || !device.base.startsWith('http:')) { void shell.navigate({ page: 'pick', kind, device, folder: '', title }); return; }
    status.textContent = t('opening'); try { const folder = await photoFolder(device, owner.signal); if (owner.signal.aborted) return; status.textContent = folder ? '' : t('noPhotos'); if (folder) void shell.navigate({ page: 'pick', kind, device, folder, title: t('photosTitle') }); } catch (error) { if (!owner.signal.aborted) status.textContent = trouble(error, device); }
  };
  const ways = [...drives, ...store.devices()].flatMap(device => { const name = deviceName(device, drives); return kind === 'private' && device.base.startsWith('http:') ? [[`${name} · ${t('kindsVideos')}`, device, name, false], [`${name} · ${t('photosTitle')}`, device, name, true]] as const : [[name, device, name, kind === 'photos']] as const; });
  if (ways.length === 1) { const [[, device, name, photos]] = ways as [typeof ways[number]]; await open(device, name, photos); return; }
  choose(shell, 'frame-device', t('frameFolder'), t(ways.length ? 'framePick' : 'frameNoDevice'), ways.length ? ways.map(([label, device, name, photos]) => [label, () => { void open(device, name, photos); }] as const) : [[t('back'), () => {}]]);
}
/** The card of a set on the first page. */
export const cardId = (kind: RangeKind): string => kind === 'photos' ? 'home-frame' : `home-${kind}`;
/** One folder with a tick for each folder in it: OK ticks, Right goes in. For children and in playlists single videos can be ticked too. */
export function pickPage(owner: ResourceOwner, app: App, route: Extract<PageRoute, { page: 'pick' }>): HTMLElement {
  const { kind, device, folder } = route, { shell, store } = app, node = el('section', 'page'), status = el('p', 'status'), rows = el('div', 'rows'); status.setAttribute('role', 'status');
  let reading: AbortController | undefined, marks: (() => void)[] = []; const inner = new Map<string, NasEntry>(), ready = kind !== 'private', one = kind === 'kids' || isList(kind);
  /** Straight to playing, however deep the viewer went: the first page's own card is pressed, so Back ends there. A hidden card has a page of its own. */
  const start = button('pick-start', t(kind === 'kids' ? 'kidsStart' : 'frameStart'), () => { if (kind === 'kids') { enterKids(app); return; } void (async () => {
    const find = (id: string) => document.querySelector<HTMLElement>(`#pages [data-focus-id="${id}"]`); await shell.restart(); let card = find(cardId(kind)); if (!card) { await shell.navigate({ page: 'frame', kind }); card = find('frame-start'); } card?.focus(); card?.click();
  })(); }); start.className = 'row'; start.prepend(symbol('M7 4v16l13-8Z'));
  const covered = (where: Where) => { const { places } = store.range(kind); return places.some(p => !p.film && (p.folder !== where.folder || p.device.base !== where.device.base) && inside(where, p)); };
  function line(id: string, place: FramePlace, name: string, note: string): HTMLButtonElement {
    const over = () => covered(place) || !!place.film && store.range(kind).places.some(p => !p.film && inside(place, p));
    const b = button(id, '', () => { if (over()) { app.say(t('pickInside')); return; } store.tick(kind, place); for (const mark of marks) mark(); }); b.className = 'row pick'; b.append(el('span', 'row-name', name), el('span', 'row-note', note));
    marks.push(() => b.setAttribute('aria-pressed', String(over() || store.chosen(kind, place)))); return b;
  }
  function show(listing: Listing, focusId?: string): void {
    const at = whereIs(app, device, listing.folder), above = device.base.startsWith('http:') ? { above: [listing.folder, ...at.above ?? []] } : {}; marks = []; inner.clear();
    const entries = sorted(app, listing.entries).filter(e => e.kind === 'folder' ? kind === 'private' || !store.hidden({ device, folder: e.id, ...above }) : e.kind === 'video' && one);
    // shortcut: every row at once; draw in steps like files.ts when somebody ticks in folders of thousands.
    rows.replaceChildren(...(ready ? [start] : []), ...(kind === 'private' && !folder ? [] : [line('pick-whole', { ...at, title: route.title }, t('pickWhole', route.title), '')]), ...entries.map((entry, i) => {
      const id = `pick-${i}`; inner.set(id, entry); return entry.kind === 'video' ? line(id, { ...at, title: entry.title, film: entry }, entry.title, t('kindsVideos')) : line(id, { device, folder: entry.id, title: entry.title, ...above }, entry.title, '›');
    }));
    marks.push(() => { start.disabled = !store.range(kind).places.length; }); for (const mark of marks) mark(); const buttons = [...rows.querySelectorAll('button')]; wire(buttons.map(b => [b])); status.textContent = t(!entries.length ? 'pickNone' : kind === 'kids' ? 'kidsHint' : 'pickHint');
    const first = buttons.find(b => b.dataset.focusId === focusId) ?? buttons.find(b => b.dataset.focusId === 'pick-0') ?? buttons.find(b => b !== start); if (first) node.dataset.initialFocusId = first.dataset.focusId!; if (node.isConnected && !document.querySelector('#overlays>section')) first?.focus();
  }
  async function load(focusId?: string): Promise<void> {
    reading?.abort(); const { signal } = reading = new AbortController(); status.textContent = t('opening');
    try { const listing = await list(app, device, folder, signal); if (!signal.aborted) show(listing, focusId); } catch (error) {
      if (signal.aborted) return; status.textContent = trouble(error, device); const again = button('pick-again', t('retry'), () => { void load(); }); again.className = 'row'; rows.replaceChildren(again); again.focus(); if (isShare(device) && coded(error) === 'login') signIn(app, device, () => { void load(); });
    }
  }
  shell.pageInput(owner, { back: () => false, key(event) {
    if (event.keyCode !== 39 && !['ArrowRight', 'Right'].includes(event.key)) return false; const entry = inner.get((document.activeElement as HTMLElement | null)?.dataset.focusId ?? '');
    if (entry?.kind === 'folder' && !event.repeat) void shell.navigate({ page: 'pick', kind, device, folder: entry.id, title: entry.title }); return true;
  } });
  owner.add('pick-page', () => reading?.abort()); node.append(el('h1', '', route.title), status, rows);
  const from = shell.navigation.current.anchor.focusId, before = known(app, device, folder); if (before) show(before, from); else void load(from); return node;
}
