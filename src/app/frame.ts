import { isUsb, type NasVideo, type RangeKind } from '../contracts/nas.ts';
import type { Shown } from '../media/photo-walk.ts';
import { button, el, wire } from '../ui/dom.ts';
import { t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { play, trouble, type App } from './library.ts';
import { chooseRow, framePhotos, openPhotos, rowsOf } from './photos.ts';
import { pickDevice } from './pick.ts';
import { newPin } from './pin.ts';
import type { ResourceOwner } from './resource-owner.ts';
const TITLES: Readonly<Record<RangeKind, Word>> = { photos: 'frame', videos: 'kindsVideos', films: 'films', kids: 'kids', private: 'privateFolders' };
/** The chosen videos one after the other. At random none comes twice before all were played. In order those already watched are left out and a half-watched
 * one goes on; when all were watched it begins again. False: there is nothing to play. */
export async function playRange(app: App, kind: RangeKind, signal: AbortSignal, closed: () => void): Promise<boolean> {
  const { places, deep, order } = app.store.range(kind), choice = { deep, order, kinds: 'videos' } as const, named = order === 'name'; if (!app.playable) { app.say(t('noPlayer')); return true; }
  for (const fresh of named ? [true, false] : [false]) {
    const run = framePhotos(app, places, choice, fresh ? video => app.store.progress(video).done : undefined); let at = -1, now: Shown | undefined, first: NasVideo | undefined;
    const step = async (direction: 1 | -1): Promise<NasVideo | undefined> => { const next = await run.item(at + direction); if (!next) return undefined; at += direction; now = next; return next.entry as NasVideo; };
    try { first = await step(1); } catch (error) { run.end!(); throw error; } if (signal.aborted) { run.end!(); return true; }
    if (first) { play(app, first, { label: t(TITLES[kind]), resume: named, where: () => now!.where!, step }, () => { run.end!(); closed(); }); return true; } run.end!();
  }
  return false;
}
/** Children get what was ticked and nothing else until somebody enters the PIN. */
function enterKids(app: App): void { const start = () => { app.store.setKids(true); void app.shell.restart(); }; if (app.pin.known) start(); else newPin(app, start); }
/** From the first page: asked first, because the way out needs the PIN. */
export function startKids(app: App): void {
  choose(app.shell, 'kids-start', t('kids'), t('kidsNote'), [[t('kidsStart'), () => enterKids(app)], [t('kidsPlaces'), () => { void app.shell.navigate({ page: 'frame', kind: 'kids' }); }], [t('cancel'), () => {}]]);
}
/** What plays from the first page: which folders, how, and one press to start. Photos make the TV a photo frame. */
export function framePage(owner: ResourceOwner, app: App, kind: RangeKind): HTMLElement {
  const { shell, store } = app, node = el('section', 'page'), status = el('p', 'status', kind === 'kids' ? t('kidsNote') : ''), tools = el('div', 'tools'), rows = el('div', 'rows'); status.setAttribute('role', 'status');
  const start = button('frame-start', t(kind === 'kids' ? 'kidsStart' : 'frameStart'), () => { if (kind === 'photos') openPhotos(app, framePhotos(app, store.frame().places), 0, true); else if (kind === 'kids') enterKids(app); else void begin(); }), marks: (() => void)[] = [], draw = () => { for (const mark of marks) mark(); start.disabled = !store.range(kind).places.length; };
  const line = (id: string, name: string, value: () => string, open: () => void) => { const note = el('span', 'row-note'), b = button(id, '', open); b.className = 'row'; b.append(el('span', 'row-name', name), note); marks.push(() => { note.textContent = value(); b.setAttribute('aria-label', `${name}, ${value()}`); }); rows.append(b); };
  let reading: AbortController | undefined; owner.add('frame-page', () => reading?.abort());
  async function begin(): Promise<void> {
    reading?.abort(); const { signal } = reading = new AbortController(), [first] = store.range(kind).places; status.textContent = t('randomSearch');
    try { const some = await playRange(app, kind, signal, draw); if (!signal.aborted) status.textContent = some ? '' : t('noVideos'); } catch (error) { if (!signal.aborted) status.textContent = trouble(error, first!.device); }
  }
  const add = () => { void pickDevice(app, owner, kind, status); };
  line('frame-places', t(kind === 'kids' ? 'kidsPlaces' : 'framePlaces'), () => { const { length } = store.range(kind).places; return length ? t('chosen', length) : t('framePlacesNone'); }, () => {
    const { places } = store.range(kind); if (!places.length) { add(); return; }
    choose(shell, 'frame-places', t(kind === 'kids' ? 'kidsPlaces' : 'framePlaces'), '', [[t('frameFolder'), add], ...places.map(place => [[place.title, isUsb(place.device) ? t('usb') : place.device.name].filter((word, i, all) => all.indexOf(word) === i).join(' · '), () => {
      choose(shell, 'frame-remove', t('remove', place.title), t('framePlaceNote'), [[t('cancel'), () => {}], [t('removeYes'), () => { store.tick(kind, place); draw(); if (start.disabled) rows.querySelector('button')!.focus(); }]]);
    }] as const)]);
  });
  for (const row of rowsOf(kind)) line(`frame-${row.id}`, t(row.name), () => row.label(store.range(kind)), () => chooseRow(app, row, draw, kind));
  draw(); tools.append(start); wire([[start], ...[...rows.querySelectorAll('button')].map(b => [b])]);
  node.dataset.initialFocusId = start.disabled ? 'frame-places' : 'frame-start'; node.append(el('h1', '', t(TITLES[kind])), status, tools, rows); return node;
}
