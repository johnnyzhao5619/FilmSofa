import { hostOf, isList, isUsb, nasKey, type NasServer } from '../contracts/nas.ts';
import type { CardKind } from '../platform/nas-store.ts';
import { PRICE } from '../platform/plan-store.ts';
import { usb } from '../platform/usb.ts';
import { button, el, symbol } from '../ui/dom.ts';
import { setText } from '../ui/dom-write.ts';
import { t, type Word } from '../ui/words.ts';
import { nameOf, startKids, startRange, whatPlays } from './frame.ts';
import { offers, openPlan, tellMonthOver } from './full.ts';
import { deviceName, kindOf, search, type App } from './library.ts';
import { findMoved } from './moved.ts';
import { cardId } from './pick.ts';
import { filmStrip, landOn, searchOf } from './recents.ts';
import type { ResourceOwner } from './resource-owner.ts';
const DRIVES_MS = 2500, ATTEND_MS = 15000, IN_LINE = 4;
const USB = 'M9 3h6v5H9ZM7 8h10v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2ZM11 5.5h.01M13 5.5h.01', NAS = 'M4 4h16v7H4ZM4 13h16v7H4ZM8 7.5h.01M8 16.5h.01M12 7.5h5M12 16.5h5', ADD = 'M12 5v14M5 12h14', FRAME = 'M3 4h18v14H3ZM6 7h12v8H6ZM8 21h8M6 14l4-4 3 3 2-2 3 3', KIDS = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8.5 10h.01M15.5 10h.01M8 14.5c2 2.5 6 2.5 8 0', LOCK = 'M5 11h14v10H5ZM8 11V8a4 4 0 0 1 8 0v3M12 15v2', CAMERA = 'M3 6h12v12H3ZM15 10l6-3v10l-6-3Z', REEL = 'M3 4h18v16H3ZM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4', GEAR = 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M8 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4';
const TUNE = 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4', TV = 'M3 5h18v12H3ZM8 21h8', LIST = 'M4 6h11M4 12h11M4 18h7M17 11v9l6-4.5Z', ICON = { photos: FRAME, videos: CAMERA, films: REEL } as const;
export function homePage(owner: ResourceOwner, app: App): HTMLElement {
  const node = el('section', 'page home'), head = el('header', 'home-head'), brand = el('p', 'brand'), shelf = el('section'), status = el('p', 'status'), devices = el('div', 'devices'), plays = el('section', 'plays'), cards = el('div'), corner = el('div', 'corner'), hints = el('section', 'hints');
  const settings = button('home-settings', t('settings'), () => { void app.shell.navigate({ page: 'settings' }); }); settings.prepend(symbol(GEAR)); const mark = el('img'); mark.src = 'icon.png'; mark.alt = ''; brand.append(mark, 'FilmSofa'); head.dataset.focusRow = ''; devices.dataset.focusRow = ''; status.setAttribute('role', 'status');
  let drives: NasServer[] | undefined = app.drives, drawn = ''; const { begin, ended } = searchOf(app, owner, () => { status.textContent = ''; });
  function device(server: NasServer, id: string, name: string): HTMLButtonElement {
    const b = button(id, '', () => { void app.shell.navigate({ page: 'files', device: server, folder: '', title: name }); }); const away = app.presence.away(server); b.className = `device${away ? ' away' : ''}`; b.append(symbol(isUsb(server) ? USB : NAS), el('span', 'row-name', name), el('span', 'row-note', away ? t('deviceAway') : kindOf(server))); return b;
  }
  const film = filmStrip(app, 'home', { status, begin, ended, changed: empty => { draw(true); if (empty) landOn(node); } });
  const card = (id: string, icon: string, name: string, note: string, action: () => void) => { const b = button(id, '', action), words = el('span', 'play-words'); b.className = 'play'; words.append(el('span', 'row-name', name), el('span', 'row-note', note)); b.append(symbol(icon), words); return b; };
  /** One press plays, also when nothing was chosen; the card next to them is for choosing. */
  const play = (kind: CardKind) => card(cardId(kind), isList(kind) ? LIST : ICON[kind], nameOf(app, kind), whatPlays(app, kind), () => { const { signal } = begin(); void startRange(app, owner, kind, status, signal, () => draw(true)).finally(() => { if (!signal.aborted) ended(); }); });
  const at = (id: string, icon: string, name: Word, action: () => void) => { const b = button(id, t(name), action); b.prepend(symbol(icon)); return b; };
  /** Redrawn only when something changed; the focus stays on what it was on. */
  function draw(force = false): void {
    if (owner.signal.aborted) return; const plugged = drives ?? [], kept = app.store.devices(), recents = film.items(plugged), chosen = app.store.range('private').places.length, shown = app.store.cards().filter(kind => app.store.shown(kind));
    const now = JSON.stringify([drives === undefined, plugged.map(d => d.base), kept.map(d => d.base), recents.map(r => [nasKey(r.video), app.store.progress(r.video).at]), kept.map(d => app.presence.away(d)), chosen, shown.map(kind => [kind, whatPlays(app, kind)]), offers(app)]); if (now === drawn && !force) return; drawn = now;
    const active = document.activeElement as HTMLElement | null, inside = !!active && node.contains(active), focused = inside ? active.dataset.focusId : undefined;
    film.draw(recents); corner.replaceChildren(at('home-kids', KIDS, 'kids', () => { begin(); ended(); startKids(app, owner, status); }), ...(chosen ? [at('home-private', LOCK, 'private', () => { void app.shell.navigate({ page: 'private' }); })] : []), settings);
    const offer = offers(app) ? [card('home-full', TV, t('payTitle'), t('payShort', PRICE), () => openPlan(app))] : []; for (const b of offer) b.classList.add('offer'); head.replaceChildren(brand, ...offer, corner);
    plays.hidden = !plugged.length && !kept.length; const all = [...shown.map(play), card('home-set', TUNE, t('homeCards'), t('homeCardsNote'), () => { void app.shell.navigate({ page: 'cards' }); })];
    cards.replaceChildren(...Array.from({ length: Math.ceil(all.length / IN_LINE) }, (_, i) => { const line = el('div', 'play-cards'); line.dataset.focusRow = ''; line.append(...all.slice(i * IN_LINE, (i + 1) * IN_LINE)); return line; }));
    const add = button('device-add', '', () => { void app.shell.navigate({ page: 'add' }); }); add.className = 'device device-add'; add.append(symbol(ADD), el('span', 'row-name', t('add')));
    devices.replaceChildren(...plugged.map(d => device(d, `device-${hostOf(d.base)}`, deviceName(d, plugged))), ...kept.map(d => device(d, `device-${d.base.replace(/\W+/g, '-')}`, d.name)), add);
    hints.hidden = !!(plugged.length || kept.length) || drives === undefined; const first = ((film.node.hidden ? null : film.strip.querySelector('button')) ?? devices.querySelector('button'))!; node.dataset.initialFocusId = first.dataset.focusId!;
    // Until the viewer moves, a drive that appears or a found device gets the focus.
    if (inside) (node.querySelector<HTMLElement>(`[data-focus-id="${focused}"]`) && !(focused === 'device-add' && !moved) ? node.querySelector<HTMLElement>(`[data-focus-id="${focused}"]`)! : first).focus();
  }
  let moved = false; const touched = () => { moved = true; }; node.addEventListener('keydown', touched);
  /** Only on the very first start, or after everything was removed: the viewer has nothing to choose yet. */
  async function look(): Promise<void> {
    app.searched = true; const { signal } = begin(); ended(); /* nobody pressed for it: Back asks about leaving at once */ setText(status, t('searching')); const found = await search(signal, percent => { if (!signal.aborted) setText(status, t('searchingPercent', percent)); }); if (signal.aborted) return;
    status.textContent = ''; if (found.length) app.store.remember(...found); draw();
  }
  async function watch(): Promise<void> { const now = await usb().drives(); if (owner.signal.aborted) return; const first = drives === undefined; app.drives = drives = now; draw(); if (first) landFirst(); timer = setTimeout(() => { void watch(); }, DRIVES_MS); }
  /** The page is drawn before the TV has told its drives: come back to where the viewer was. */
  const landFirst = () => { const from = app.shell.navigation.current.anchor.focusId, target = from ? node.querySelector<HTMLElement>(`[data-focus-id="${from}"]`) : null; if (target && !moved && !document.querySelector('#overlays>section')) target.focus(); };
  /** Says which devices are there, and looks for one that is not: the router may have given it another address. Not while something plays over the page. */
  async function attend(first = false): Promise<void> {
    attending = setTimeout(() => { void attend(); }, ATTEND_MS); if (attends || document.querySelector('#overlays>section')) return; attends = true;
    const kept = app.store.devices(); await Promise.all(kept.map(d => app.presence.here(d, first && !app.presence.away(d) ? undefined : 0))); if (owner.signal.aborted) return; draw();
    await findMoved(app, kept.filter(d => app.presence.away(d)), owner.signal, () => draw(true)); attends = false;
  }
  let timer: ReturnType<typeof setTimeout> | undefined, attending: ReturnType<typeof setTimeout> | undefined, attends = false; owner.add('home-page', () => { clearTimeout(timer); clearTimeout(attending); });
  const hint = (path: string, title: string, note: string) => { const box = el('div', 'hint'), words = el('div'); words.append(el('h3', '', title), el('p', '', note)); box.append(symbol(path), words); return box; };
  hints.append(el('h2', '', t('hintTitle')), hint(USB, t('hintUsb'), t('hintUsbMore')), hint(NAS, t('hintShare'), t('hintShareMore')));
  plays.append(el('h2', '', t('plays')), cards); shelf.append(el('h2', '', t('devices')), devices, status); node.append(head, film.node, plays, shelf, hints); draw(); void watch().then(() => { if (!owner.signal.aborted) tellMonthOver(app); }); void attend(true); if (!app.searched && !app.store.devices().length) void look(); return node;
}
