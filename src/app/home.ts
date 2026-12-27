import { hostOf, isUsb, nasKey, type NasServer } from '../contracts/nas.ts';
import type { NasRecent } from '../platform/nas-store.ts';
import { usb } from '../platform/usb.ts';
import { button, clockTime, el, symbol } from '../ui/dom.ts';
import { setText } from '../ui/dom-write.ts';
import { t } from '../ui/words.ts';
import { deviceName, kindOf, playRecent, search, trouble, type App } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
const DRIVES_MS = 2500, FRAMES = 6;
const USB = 'M9 3h6v5H9ZM7 8h10v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2ZM11 5.5h.01M13 5.5h.01', NAS = 'M4 4h16v7H4ZM4 13h16v7H4ZM8 7.5h.01M8 16.5h.01M12 7.5h5M12 16.5h5', ADD = 'M12 5v14M5 12h14', GEAR = 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M8 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4';
export function homePage(owner: ResourceOwner, app: App): HTMLElement {
  const node = el('section', 'page home'), head = el('header', 'home-head'), brand = el('p', 'brand'), film = el('section', 'film'), strip = el('div', 'strip'), shelf = el('section'), status = el('p', 'status'), devices = el('div', 'devices'), hints = el('section', 'hints');
  const settings = button('home-settings', t('settings'), () => { void app.shell.navigate({ page: 'settings' }); }); settings.prepend(symbol(GEAR)); const mark = el('img'); mark.src = 'icon.png'; mark.alt = ''; brand.append(mark, 'FilmSofa'); head.append(brand, settings); head.dataset.focusRow = ''; strip.dataset.focusRow = ''; devices.dataset.focusRow = ''; status.setAttribute('role', 'status');
  let drives: NasServer[] | undefined = app.drives, drawn = '', reading: AbortController | undefined;
  const begin = () => { reading?.abort(); return reading = new AbortController(); };
  function frame(item: NasRecent, i: number): HTMLButtonElement {
    const b = button(`recent-${i}`, '', () => { void go(item); }), { at, length } = app.store.progress(item.video), words = length ? t('left', clockTime((length - at) / 1000)) : t('watchedTo', clockTime(at / 1000)), bar = el('progress'); bar.max = length || 1; bar.value = at; bar.hidden = !length; bar.setAttribute('aria-hidden', 'true');
    b.className = 'frame'; if (item.video.picture) { const image = el('img'); image.alt = ''; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.remove(); image.src = item.video.picture; b.append(image); }
    b.append(el('span', 'frame-name', item.video.title), el('span', 'frame-note', words), bar); b.setAttribute('aria-label', `${item.video.title}, ${words}`); return b;
  }
  function device(server: NasServer, id: string, name: string): HTMLButtonElement {
    const b = button(id, '', () => { void app.shell.navigate({ page: 'files', device: server, folder: '', title: name }); }); b.className = 'device'; b.append(symbol(isUsb(server) ? USB : NAS), el('span', 'row-name', name), el('span', 'row-note', kindOf(server))); return b;
  }
  /** Redrawn only when something changed; the focus stays on what it was on. */
  function draw(force = false): void {
    if (owner.signal.aborted) return; const plugged = drives ?? [], kept = app.store.devices(), recents = app.store.recent().filter(r => !isUsb(r.device) || plugged.length).slice(0, FRAMES);
    const now = JSON.stringify([drives === undefined, plugged.map(d => d.base), kept.map(d => d.base), recents.map(r => [nasKey(r.video), app.store.progress(r.video).at])]); if (now === drawn && !force) return; drawn = now;
    const active = document.activeElement as HTMLElement | null, inside = !!active && node.contains(active), focused = inside ? active.dataset.focusId : undefined;
    film.hidden = !recents.length; strip.replaceChildren(...recents.map(frame));
    const add = button('device-add', '', () => { void app.shell.navigate({ page: 'add' }); }); add.className = 'device device-add'; add.append(symbol(ADD), el('span', 'row-name', t('add')));
    devices.replaceChildren(...plugged.map(d => device(d, `device-${hostOf(d.base)}`, deviceName(d, plugged))), ...kept.map(d => device(d, `device-${d.base.replace(/\W+/g, '-')}`, d.name)), add);
    hints.hidden = !!(plugged.length || kept.length) || drives === undefined; const first = (strip.querySelector('button') ?? devices.querySelector('button'))!; node.dataset.initialFocusId = first.dataset.focusId!;
    // Until the viewer moves, a drive that appears or a found device gets the focus.
    if (inside) (node.querySelector<HTMLElement>(`[data-focus-id="${focused}"]`) && !(focused === 'device-add' && !moved) ? node.querySelector<HTMLElement>(`[data-focus-id="${focused}"]`)! : first).focus();
  }
  let moved = false; const touched = () => { moved = true; }; node.addEventListener('keydown', touched);
  async function go(item: NasRecent): Promise<void> {
    const { signal } = begin(); status.textContent = t('opening');
    try { const some = await playRecent(app, item, signal, () => draw(true)); if (signal.aborted) return; status.textContent = some ? '' : t('gone'); if (!some) draw(); } catch (error) { if (!signal.aborted) status.textContent = trouble(error, item.device); }
  }
  /** Only on the very first start, or after everything was removed: the viewer has nothing to choose yet. */
  async function look(): Promise<void> {
    app.searched = true; const { signal } = begin(); setText(status, t('searching')); const found = await search(signal, percent => { if (!signal.aborted) setText(status, t('searchingPercent', percent)); }); if (signal.aborted) return;
    status.textContent = ''; if (found.length) app.store.remember(...found); draw();
  }
  async function watch(): Promise<void> { const now = await usb().drives(); if (owner.signal.aborted) return; const first = drives === undefined; app.drives = drives = now; draw(); if (first) landFirst(); timer = setTimeout(() => { void watch(); }, DRIVES_MS); }
  /** The page is drawn before the TV has told its drives: come back to where the viewer was. */
  const landFirst = () => { const from = app.shell.navigation.current.anchor.focusId, target = from ? node.querySelector<HTMLElement>(`[data-focus-id="${from}"]`) : null; if (target && !moved && !document.querySelector('#overlays>section')) target.focus(); };
  let timer: ReturnType<typeof setTimeout> | undefined; owner.add('home-page', () => { clearTimeout(timer); reading?.abort(); });
  const hint = (path: string, title: string, note: string) => { const box = el('div', 'hint'), words = el('div'); words.append(el('h3', '', title), el('p', '', note)); box.append(symbol(path), words); return box; };
  hints.append(el('h2', '', t('hintTitle')), hint(USB, t('hintUsb'), t('hintUsbMore')), hint(NAS, t('hintShare'), t('hintShareMore')));
  film.append(el('h2', '', t('continueWatching')), strip); shelf.append(el('h2', '', t('devices')), devices, status); node.append(head, film, shelf, hints); draw(); void watch(); if (!app.searched && !app.store.devices().length) void look(); return node;
}
