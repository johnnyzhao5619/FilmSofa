import type { ListKind } from '../contracts/nas.ts';
import { MAX_LISTS, MAX_NAME, type FramePlace } from '../platform/nas-store.ts';
import { button } from '../ui/dom.ts';
import { t, type Word } from '../ui/words.ts';
import { field, form } from './devices.ts';
import { choose } from './dialogs.ts';
import type { App } from './library.ts';
/** Typing with a remote is slow: most viewers find their name here. */
const NAMES: readonly Word[] = ['nameWeekend', 'nameCartoons', 'nameFamily', 'nameTravel', 'nameMusic'];
export function askName(app: App, before: string, done: (name: string) => void): void {
  app.shell.openModal('list-name', () => {
    const name = field('list-name', t('listName'), 'list-save', before), save = button('list-save', t('listSave'), () => { const typed = name.value.trim(); if (!typed) { name.focus(); return; } void app.shell.back().then(() => done(typed)); }); name.maxLength = MAX_NAME;
    const { node } = form(t('listName'), '', name, save); node.dataset.initialFocusId = 'list-name'; return node;
  });
}
export function newList(app: App, done: (kind: ListKind) => void): void {
  const { store } = app, used = store.lists().map(kind => store.range(kind).name), full = used.length >= MAX_LISTS; if (full) { app.say(t('listFull')); return; }
  const make = (name: string) => { const kind = store.addList(name); if (kind) done(kind); else app.say(t('restart')); };
  choose(app.shell, 'list-new', t('listNew'), '', [...NAMES.map(word => t(word)).filter(name => !used.includes(name)).map(name => [name, () => make(name)] as const), [t('listType'), () => askName(app, '', make)]]);
}
/** A folder goes into a playlist, or out of it when it is there already. */
export function toList(app: App, place: FramePlace): void {
  const { store } = app, tick = (kind: ListKind) => app.say(t(store.tick(kind, place) ? 'listAdded' : 'listTaken', store.range(kind).name ?? '')), lists = store.lists(); if (!lists.length) { newList(app, tick); return; }
  choose(app.shell, 'to-list', t('listAdd'), '', [...lists.map(kind => [`${store.chosen(kind, place) ? '✓ ' : ''}${store.range(kind).name}`, () => tick(kind)] as const), [t('listNew'), () => newList(app, tick)]]);
}
