import { isUsb, type NasVideo, type RangeKind } from '../contracts/nas.ts';
import type { Shown } from '../media/photo-walk.ts';
import { button, el, wire } from '../ui/dom.ts';
import { t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { chooseLimit, limitName } from './kids-time.ts';
import { everything, filmFolders, play, trouble, type App } from './library.ts';
import { chooseRow, framePhotos, openPhotos, rowsOf } from './photos.ts';
import { pickDevice } from './pick.ts';
import { askPin, newPin } from './pin.ts';
import type { ResourceOwner } from './resource-owner.ts';
const TITLES: Readonly<Record<RangeKind, Word>> = { photos: 'frame', videos: 'kindsVideos', films: 'films', kids: 'kids', private: 'privateFolders' };
/** The chosen videos one after the other. At random none comes twice before all were played. In order those already watched are left out and a half-watched
 * one goes on; when all were watched it begins again. False: there is nothing to play. */
export async function playRange(app: App, kind: RangeKind, signal: AbortSignal, closed: () => void, places = app.store.range(kind).places): Promise<boolean> {
  const { order } = app.store.range(kind), choice = { order, kinds: 'videos' } as const, named = order === 'name'; if (!app.playable) { app.say(t('noPlayer')); return true; }
  for (const fresh of named ? [true, false] : [false]) {
    const run = framePhotos(app, places, choice, fresh ? video => app.store.progress(video).done : undefined); let at = -1, now: Shown | undefined, first: NasVideo | undefined;
    const step = async (direction: 1 | -1): Promise<NasVideo | undefined> => { const next = await run.item(at + direction); if (!next) return undefined; at += direction; now = next; return next.entry as NasVideo; };
    try { first = await step(1); } catch (error) { run.end!(); throw error; } if (signal.aborted) { run.end!(); return true; }
    if (first) { play(app, first, { label: t(TITLES[kind]), resume: named || kind === 'films', where: () => now!.where!, step }, () => { run.end!(); closed(); }); return true; } run.end!();
  }
  return false;
}
/** What starts with one press on the first page. */
export type Ready = 'photos' | 'videos' | 'films';
/** What will play, in a few words: what was ticked, or everything as long as nothing is. For films that means the folders with that name, which are then ticked. */
export const whatPlays = ({ store }: App, kind: RangeKind): string => { const { length } = store.range(kind).places; return length ? t('chosen', length) : t(({ photos: 'allPhotos', videos: 'allVideos', films: 'filmsAuto', kids: 'framePlacesNone', private: 'framePlacesNone' } as const)[kind]); };
export async function startRange(app: App, owner: ResourceOwner, kind: Ready, status: HTMLElement, signal: AbortSignal, closed: () => void): Promise<void> {
  const { store } = app; let { places } = store.range(kind), device = places[0]?.device; status.textContent = t(kind === 'photos' ? 'photoSearch' : 'randomSearch');
  try {
    if (!places.length) {
      const { kinds } = store.frame(), found = await (kind === 'films' ? filmFolders(app, signal) : everything(app, kind === 'photos' && kinds !== 'videos', kind === 'videos' || kinds !== 'photos', signal)); if (signal.aborted) return;
      ({ places } = found); device = found.lost?.device; if (!places.length && found.lost) throw found.lost.error;
      if (kind === 'films') { for (const place of places) store.tick('films', place); if (!places.length) { status.textContent = ''; app.say(t('filmsNone')); await pickDevice(app, owner, kind, status); return; } }
    }
    if (kind === 'photos') { status.textContent = places.length ? '' : t('noPhotos'); if (places.length) openPhotos(app, framePhotos(app, places), 0, true); return; }
    const some = await playRange(app, kind, signal, closed, places); if (!signal.aborted) status.textContent = some ? '' : t('noVideos');
  } catch (error) { if (!signal.aborted) status.textContent = device ? trouble(error, device) : t('errNetwork'); }
}
/** Going in never asks for the PIN, only the way out does; so there has to be one before, and something to watch. */
const kidsReady = ({ store, pin }: App): boolean => pin.known && store.range('kids').places.length > 0;
/** Children get what was ticked and nothing else until somebody enters the PIN. */
function enterKids(app: App): void { app.store.giveKids(); app.store.setKids(true); void app.shell.restart(); }
/** From the first page, where it always is: the first time it leads to what has to be chosen. */
export function startKids(app: App): void {
  if (!kidsReady(app)) { void app.shell.navigate({ page: 'frame', kind: 'kids' }); return; }
  choose(app.shell, 'kids-start', t('kids'), t('kidsNote'), [[t('kidsStart'), () => enterKids(app)], [t('kidsTime', limitName(app)), () => chooseLimit(app, () => startKids(app))], [t('kidsPlaces'), () => { void app.shell.navigate({ page: 'frame', kind: 'kids' }); }], [t('cancel'), () => {}]]);
}
/** What plays from the first page: which folders, how, and one press to start. Photos make the TV a photo frame. */
export function framePage(owner: ResourceOwner, app: App, kind: RangeKind): HTMLElement {
  const { shell, store } = app, node = el('section', 'page'), status = el('p', 'status', kind === 'kids' ? t('kidsNote') : ''), tools = el('div', 'tools'), rows = el('div', 'rows'); status.setAttribute('role', 'status');
  const start = button('frame-start', t(kind === 'kids' ? 'kidsStart' : 'frameStart'), () => { if (kind === 'kids') enterKids(app); else if (kind !== 'private') { reading?.abort(); reading = new AbortController(); void startRange(app, owner, kind, status, reading.signal, draw); } }), marks: (() => void)[] = [], draw = () => { for (const mark of marks) mark(); start.disabled = kind === 'kids' && !kidsReady(app); };
  const line = (id: string, name: string, value: () => string, open: () => void) => { const note = el('span', 'row-note'), b = button(id, '', open); b.className = 'row'; b.append(el('span', 'row-name', name), note); marks.push(() => { note.textContent = value(); b.setAttribute('aria-label', `${name}, ${value()}`); }); rows.append(b); };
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
  draw(); tools.append(start); wire([[start], ...[...rows.querySelectorAll('button')].map(b => [b])]);
  node.dataset.initialFocusId = start.disabled ? 'frame-places' : 'frame-start'; node.append(el('h1', '', t(TITLES[kind])), status, tools, rows); return node;
}
