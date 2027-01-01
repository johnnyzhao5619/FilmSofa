import type { PageRoute } from '../contracts/navigation.ts';
import { isUsb } from '../contracts/nas.ts';
import type { FramePlace } from '../platform/nas-store.ts';
import { button, el, symbol, wire } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { openPlace, trouble, type App } from './library.ts';
import { pickDevice } from './pick.ts';
import { newPin, pinChoice, pinQuestion } from './pin.ts';
import { filmStrip } from './recents.ts';
import type { ResourceOwner } from './resource-owner.ts';
const LOCKED = 'M5 11h14v10H5ZM8 11V8a4 4 0 0 1 8 0v3M12 15v2';
/** Stands before every private page until the PIN was entered; the first time it is chosen here. */
export function pinPage(app: App, route: PageRoute): HTMLElement {
  const node = el('section', 'page'), pad = (app.pin.known ? pinQuestion : pinChoice)(app, () => { app.store.open = true; void app.shell.navigate(route, true); }); node.append(pad); node.dataset.initialFocusId = pad.dataset.initialFocusId!; return node;
}
/** The private folders and what was watched of them. */
export function privatePage(owner: ResourceOwner, app: App): HTMLElement {
  const { store } = app, node = el('section', 'page'), status = el('p', 'status', t('privateNote')), rows = el('div', 'rows'), tools = el('div', 'tools'); status.setAttribute('role', 'status'); let reading: AbortController | undefined;
  const begin = () => { reading?.abort(); return reading = new AbortController(); }, film = filmStrip(app, 'private', { status, begin, changed: empty => { film.draw(film.items(undefined)); if (empty) node.querySelector<HTMLElement>(`[data-focus-id="${rows.children.length ? 'private-0' : 'private-edit'}"]`)!.focus(); } });
  const open = async (place: FramePlace) => { const { signal } = begin(); status.textContent = t('opening'); try { const there = await openPlace(app, place, signal); if (!signal.aborted) status.textContent = there ? '' : t('folderGone'); } catch (error) { if (!signal.aborted) status.textContent = trouble(error, place.device); } };
  rows.append(...store.range('private').places.map((place, i) => { const b = button(`private-${i}`, '', () => { void open(place); }); b.className = 'row'; b.append(symbol(LOCKED), el('span', 'row-name', place.title), el('span', 'row-note', isUsb(place.device) ? t('usb') : place.device.name)); return b; }));
  tools.append(button('private-edit', t('frameFolder'), () => { void pickDevice(app, owner, 'private', status); }), button('private-pin', t('pinChange'), () => newPin(app, () => {})));
  // From the strip Down goes to the next row by place on the screen, from there on line by line.
  film.draw(film.items(undefined)); wire([...[...rows.querySelectorAll('button')].map(b => [b]), [...tools.querySelectorAll('button')]]); const top = rows.querySelector('button') ?? tools.querySelector('button')!; delete top.dataset.up; tools.dataset.focusRow = ''; rows.querySelectorAll<HTMLElement>('button').forEach(b => { b.dataset.focusRow = ''; });
  node.dataset.initialFocusId = film.node.hidden ? top.dataset.focusId! : 'recent-0'; owner.add('private-page', () => reading?.abort()); node.append(el('h1', '', t('private')), status, film.node, rows, tools); return node;
}
