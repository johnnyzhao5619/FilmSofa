import { DomainError } from '../contracts/index.ts';
import { isList, isUsb, type NasVideo, type RangeKind, type RANGES_OF } from '../contracts/nas.ts';
import type { Shown } from '../media/photo-walk.ts';
import type { CardKind } from '../platform/nas-store.ts';
import { button, el, wire } from '../ui/dom.ts';
import { t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { chooseLimit, enterKids, limitName } from './kids-time.ts';
import { everything, filmFolders, play, trouble, type App } from './library.ts';
import { chooseRow, framePhotos, openPhotos, rowsOf } from './photos.ts';
import { pickDevice } from './pick.ts';
import { askPin, newPin } from './pin.ts';
import { askName } from './lists.ts';
import type { ResourceOwner } from './resource-owner.ts';
const TITLES: Readonly<Record<typeof RANGES_OF[number], Word>> = { photos: 'frame', videos: 'kindsVideos', films: 'films', kids: 'kids', private: 'privateFolders' };
/** What a set is called; a playlist by the viewer's own name. */
export const nameOf = ({ store }: App, kind: RangeKind): string => isList(kind) ? store.range(kind).name || t('playlist') : t(TITLES[kind]);
/** The chosen videos one after the other. At random none comes twice before all were played. In order those already watched are left out and a half-watched
 * one goes on; when all were watched it begins again. False: there is nothing to play. */
export async function playRange(app: App, kind: RangeKind, signal: AbortSignal, closed: () => void, places = app.store.range(kind).places): Promise<boolean> {
  const { order } = app.store.range(kind), choice = { order, kinds: 'videos', waits: true } as const, named = order === 'name'; if (!app.playable) { app.say(t('noPlayer')); return true; }
  for (const fresh of named ? [true, false] : [false]) {
    const run = framePhotos(app, places, choice, fresh ? video => app.store.progress(video).done : undefined); let at = -1, now: Shown | undefined, first: NasVideo | undefined;
    const step = async (direction: 1 | -1): Promise<NasVideo | undefined> => { const next = await run.item(at + direction); if (!next) return undefined; at += direction; now = next; return next.entry as NasVideo; };
    try { first = await step(1); } catch (error) { run.end!(); throw error; } if (signal.aborted) { run.end!(); return true; }
    if (first) { play(app, first, { label: nameOf(app, kind), resume: named || kind === 'films' || isList(kind), where: () => now!.where!, step, started: () => run.go!() }, () => { run.end!(); closed(); }); return true; } run.end!();
  }
  return false;
}
/** What will play, in a few words: what was ticked, or everything as long as nothing is. For films that means the folders with that name, which are then ticked. */
export const whatPlays = ({ store }: App, kind: RangeKind): string => { const { length } = store.range(kind).places; return length ? t('chosen', length) : t(kind === 'photos' ? 'allPhotos' : kind === 'videos' ? 'allVideos' : kind === 'films' ? 'filmsAuto' : 'framePlacesNone'); };
export async function startRange(app: App, owner: ResourceOwner, kind: CardKind, status: HTMLElement, signal: AbortSignal, closed: () => void): Promise<void> {
  const { store } = app; let { places } = store.range(kind), device = places[0]?.device; status.textContent = t(kind === 'photos' ? 'photoSearch' : 'randomSearch');
  try {
    if (!places.length && isList(kind)) { status.textContent = ''; await pickDevice(app, owner, kind, status); return; }
    // What is not there is left out, and said once; the show itself asks for it again later.
    const devices = places.map(p => p.device).filter((d, i, all) => all.findIndex(other => other.base === d.base) === i), there = await Promise.all(devices.map(d => app.presence.here(d))); let gone = devices.filter((_, i) => !there[i]); if (signal.aborted) return;
    if (gone.length && gone.length === devices.length) { [device] = gone; throw new DomainError('network'); }
    if (!places.length) {
      const { kinds } = store.frame(), found = await (kind === 'films' ? filmFolders(app, signal) : everything(app, kind === 'photos' && kinds !== 'videos', kind === 'videos' || kinds !== 'photos', signal)); if (signal.aborted) return;
      ({ places } = found); device = found.lost?.device; if (!places.length && found.lost) throw found.lost.error; if (device) gone = [device];
      if (kind === 'films') { for (const place of places) store.tick('films', place); if (!places.length) { status.textContent = ''; app.say(t('filmsNone')); await pickDevice(app, owner, kind, status); return; } }
    }
    if (gone.length) app.say(t('skipped', gone.map(d => d.name).join(', ')));
    if (kind === 'photos') { status.textContent = places.length ? '' : t('noPhotos'); if (places.length) openPhotos(app, framePhotos(app, places), 0, true); return; }
    const some = await playRange(app, kind, signal, closed, places); if (!signal.aborted) status.textContent = some ? '' : t('noVideos');
  } catch (error) { if (!signal.aborted) status.textContent = device ? trouble(error, device) : t('errNetwork'); }
}
/** From the first page: one press starts it. Only the first time something has to be chosen before. */
export function startKids(app: App, owner: ResourceOwner, status: HTMLElement): void { if (app.store.range('kids').places.length) enterKids(app); else void pickDevice(app, owner, 'kids', status); }
/** What plays from the first page: which folders, how, and one press to start. Photos make the TV a photo frame. */
export function framePage(owner: ResourceOwner, app: App, kind: RangeKind): HTMLElement {
  const { shell, store } = app, node = el('section', 'page'), status = el('p', 'status', kind === 'kids' ? t('kidsNote') : ''), tools = el('div', 'tools'), rows = el('div', 'rows'); status.setAttribute('role', 'status');
  const start = button('frame-start', t(kind === 'kids' ? 'kidsStart' : 'frameStart'), () => { if (kind === 'kids') enterKids(app); else if (kind !== 'private') { reading?.abort(); reading = new AbortController(); void startRange(app, owner, kind, status, reading.signal, draw); } }), marks: (() => void)[] = [], draw = () => { for (const mark of marks) mark(); start.disabled = kind === 'kids' && !store.range(kind).places.length; };
  const line = (id: string, name: string, value: () => string, open: () => void) => { const note = el('span', 'row-note'), b = button(id, '', open); b.className = 'row'; b.append(el('span', 'row-name', name), note); marks.push(() => { note.textContent = value(); b.setAttribute('aria-label', [name, value()].filter(Boolean).join(', ')); }); rows.append(b); };
  let reading: AbortController | undefined; owner.add('frame-page', () => reading?.abort());
  const add = () => { void pickDevice(app, owner, kind, status); };
  line('frame-places', t(kind === 'kids' ? 'kidsPlaces' : 'framePlaces'), () => whatPlays(app, kind), () => {
    const { places } = store.range(kind); if (!places.length) { add(); return; }
    choose(shell, 'frame-places', t(kind === 'kids' ? 'kidsPlaces' : 'framePlaces'), '', [[t('frameFolder'), add], ...places.map(place => [[place.title, isUsb(place.device) ? t('usb') : place.device.name].filter((word, i, all) => all.indexOf(word) === i).join(' · '), () => {
      choose(shell, 'frame-remove', t('remove', place.title), t('framePlaceNote'), [[t('cancel'), () => {}], [t('removeYes'), () => { store.tick(kind, place); draw(); if (start.disabled) rows.querySelector('button')!.focus(); }]]);
    }] as const)]);
  });
  if (kind === 'kids') line('frame-pin', t('kidsPin'), () => t(app.pin.known ? 'pinSet' : 'pinNone'), () => {
    const choosePin = () => newPin(app, () => { draw(); if (!start.disabled) start.focus(); }); if (app.pin.known) askPin(app, choosePin); else choosePin();
  });
  if (kind === 'kids') line('frame-minutes', t('kidsMinutes'), () => limitName(app), () => chooseLimit(app, draw));
  for (const row of rowsOf(kind)) line(`frame-${row.id}`, t(row.name), () => row.label(store.range(kind)), () => chooseRow(app, row, draw, kind));
  if (kind !== 'kids' && kind !== 'private') cardRows(kind);
  /** How its card stands on the first page. */
  function cardRows(kind: CardKind): void {
    const anew = () => { void shell.navigate({ page: 'frame', kind }, true); }, others = () => store.cards().filter(k => k !== kind && store.shown(k)), before = () => { const all = store.cards(); return all.slice(0, all.indexOf(kind)).filter(k => store.shown(k)).pop(); }, after = (k: CardKind | undefined) => k ? t('placeAfter', nameOf(app, k)) : t('placeFirst');
    if (isList(kind)) line('frame-name', t('listName'), () => nameOf(app, kind), () => askName(app, store.range(kind).name ?? '', name => { store.keepRange(kind, { name }); anew(); }));
    line('frame-shown', t('cardShown'), () => t(store.shown(kind) ? 'on' : 'off'), () => { store.showCard(kind, !store.shown(kind)); draw(); });
    line('frame-at', t('cardAt'), () => after(before()), () => { const spots = [undefined, ...others()], now = spots.indexOf(before()); choose(shell, 'frame-at', t('cardAt'), '', spots.map(k => [after(k), () => { store.placeCard(kind, k); draw(); }] as const), now, now); });
    if (isList(kind)) line('frame-delete', t('listDelete'), () => '', () => choose(shell, 'list-delete', t('remove', nameOf(app, kind)), t('listDeleteNote'), [[t('cancel'), () => {}], [t('removeYes'), () => { store.dropList(kind); void shell.back(); }]]));
  }
  draw(); tools.append(start); wire([[start], ...[...rows.querySelectorAll('button')].map(b => [b])]);
  node.dataset.initialFocusId = start.disabled ? 'frame-places' : 'frame-start'; node.append(el('h1', '', nameOf(app, kind)), status, tools, rows); return node;
}
