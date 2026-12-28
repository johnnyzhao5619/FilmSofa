import { KIDS_MINUTES } from '../platform/nas-store.ts';
import { setText } from '../ui/dom-write.ts';
import { button, el } from '../ui/dom.ts';
import { clock, grownUp, setClock, sofa } from '../ui/kids-art.ts';
import { dated, t } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import type { App } from './library.ts';
import { onScreen } from './nas-player.ts';
import { askPin, newPin } from './pin.ts';
const TICK_MS = 1000, SOON_MS = 300000, MINUTE_MS = 60000, INTRO_MS = 7000;
/** A video that is nearly over is played to its end: that is where children stop most easily. */
const FINISH_MS = 600000;
export const limitName = ({ store }: App, minutes: number = store.view().kidsMinutes): string => minutes ? t('minutes', minutes) : t('kidsNoLimit');
export function chooseLimit(app: App, done: () => void): void {
  const at = KIDS_MINUTES.indexOf(app.store.view().kidsMinutes); choose(app.shell, 'kids-minutes', t('kidsMinutes'), t('kidsMinutesNote'), KIDS_MINUTES.map(minutes => [limitName(app, minutes), () => { app.store.keepKidsMinutes(minutes); done(); }] as const), at, at);
}
/** Every clock on the screen, and until when that is, in words for grown-ups. */
function drawClocks({ store }: App, root: ParentNode = document): void {
  const left = store.kidsLeft(), now = new Date(); if (left === Infinity) return; for (const face of root.querySelectorAll('.kids-clock')) setClock(face, now, left);
  for (const words of root.querySelectorAll('.kids-until')) setText(words, t('kidsUntil', dated(new Date(now.getTime() + left), { hour: 'numeric', minute: '2-digit' }), t('minutes', Math.ceil(left / MINUTE_MS))));
}
/** The big clock: we watch until here. When a time begins it comes by itself and leaves again. */
function showClock(app: App, begins = false): void {
  const { store, shell } = app, left = store.kidsLeft(); if (document.hidden || !store.kids || !left || left === Infinity) return;
  app.say(''); // it would lie over the words
  shell.openModal('kids-clock', owner => {
    const node = el('section', 'kids-time'), b = button('kids-clock-big', '', () => { void shell.back(); }); b.append(clock(true), el('span', 'kids-until')); node.append(b); node.setAttribute('aria-label', t('kidsClock')); drawClocks(app, node);
    if (begins) { const timer = setTimeout(() => { void shell.back(); }, INTRO_MS); owner.add('kids-clock', () => clearTimeout(timer)); } return node;
  }, 'kids-clock-big');
}
/** The clock in the corner of the children's pages; none without a limit. */
export function clockButton(app: App): HTMLButtonElement[] {
  if (app.store.kidsLeft() === Infinity) return []; const b = button('kids-clock', '', () => showClock(app)); b.className = 'kids-clock-button'; b.setAttribute('aria-label', t('kidsClock')); b.append(clock()); drawClocks(app, b); return [b];
}
/** Children get what was ticked and nothing else until somebody enters the PIN. Going in never asks for it, only the way out does; so the first time one is chosen here. A grown-up who only looked after the choice goes back in with the same time. */
export function enterKids(app: App): void {
  const { store, shell } = app; if (store.kids) { void shell.restart(); return; }
  const go = () => { store.giveKids(); store.setKids(true); void shell.restart().then(() => showClock(app, true)); }; if (app.pin.known) go(); else newPin(app, go);
}
/** Counts what children really watch: a pause or another app costs nothing. How much is left they see on a clock; nothing pops up over the video. */
export function countKidsTime(app: App): void {
  const { store, shell } = app, corner = el('div', 'kids-corner'); corner.setAttribute('aria-hidden', 'true'); corner.append(clock()); let before = performance.now(), over = 0; document.body.append(corner);
  const draw = () => {
    const left = store.kids ? store.kidsLeft() : Infinity, wake = document.querySelector<HTMLElement>('.vod-wake'), { player } = onScreen;
    corner.classList.toggle('seen', !!player && left > 0 && left < Infinity && (!player.playing?.() || !wake || wake.hidden || left <= SOON_MS)); if (store.kids) drawClocks(app);
  };
  const tick = () => {
    const now = performance.now(), passed = Math.min(now - before, 2 * TICK_MS), { player } = onScreen; before = now; if (!store.kids || store.tending || document.hidden) return;
    if (player?.playing?.()) { if (store.kidsLeft() <= 0) over += passed; store.spendKids(passed); }
    if (store.kidsLeft() > 0) { over = 0; return; } if (document.querySelector('.kids-rest')) return;
    const rest = player?.left?.() ?? 0; if (!rest || rest > FINISH_MS || over > FINISH_MS) void shell.restart();
  };
  setInterval(() => { tick(); draw(); }, TICK_MS); draw();
}
/** For grown-ups, behind the PIN. Only the last choice leaves kids mode. */
function parentsMenu(app: App): void {
  const { store, shell } = app, left = store.kidsLeft(), again = () => { void shell.restart().then(() => showClock(app, true)); };
  choose(shell, 'kids-more', t('kidsLeave'), '', [
    [`${t('kidsNow')} · ${left === Infinity ? t('kidsNoLimit') : t('left', t('minutes', Math.ceil(left / MINUTE_MS)))}`, () => choose(shell, 'kids-now', t('kidsNow'), t('kidsNowNote'), KIDS_MINUTES.map(minutes => [minutes ? t('kidsMore', limitName(app, minutes)) : t('kidsNoLimit'), () => { store.giveKids(minutes); again(); }] as const), 1)],
    [`${t('kidsMinutes')} · ${limitName(app)}`, () => chooseLimit(app, again)],
    [t('kidsPlaces'), () => { store.tending = true; void shell.navigate({ page: 'frame', kind: 'kids' }).then(() => { const row = document.querySelector<HTMLElement>('#pages [data-focus-id="frame-places"]'); row?.focus(); row?.click(); }); }],
    [t('back'), () => {}],
    [t('kidsEnd'), () => { store.setKids(false); void shell.restart(); }],
  ]);
}
export function parentsLock(app: App): HTMLButtonElement { const b = button('kids-leave', t('kidsLeave'), () => askPin(app, () => parentsMenu(app))); b.className = 'kids-leave'; b.prepend(grownUp('currentColor')); return b; }
/** The time is up: nothing plays until a grown-up enters the PIN, or until the next day. Closing the app does not change that. */
export function restPage(app: App): HTMLElement {
  const node = el('section', 'page kids kids-rest'); node.dataset.initialFocusId = 'kids-leave'; node.append(sofa(true), el('h1', '', t('kidsRest')), parentsLock(app)); return node;
}
