import { KIDS_MINUTES } from '../platform/nas-store.ts';
import { button, el, symbol } from '../ui/dom.ts';
import { sofa, sun } from '../ui/kids-art.ts';
import { t } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import type { App } from './library.ts';
import { onScreen } from './nas-player.ts';
import { askPin, newPin } from './pin.ts';
const TICK_MS = 1000, SOON_MS = 300000, LOCK = 'M5 11h14v10H5ZM8 11V8a4 4 0 0 1 8 0v3', MORE_MINUTES = 15;
/** A video that is nearly over is played to its end: that is where children stop most easily. */
const FINISH_MS = 600000;
export const limitName = ({ store }: App, minutes: number = store.view().kidsMinutes): string => minutes ? t('minutes', minutes) : t('kidsNoLimit');
export function chooseLimit(app: App, done: () => void): void {
  const at = KIDS_MINUTES.indexOf(app.store.view().kidsMinutes); choose(app.shell, 'kids-minutes', t('kidsMinutes'), t('kidsMinutesNote'), KIDS_MINUTES.map(minutes => [limitName(app, minutes), () => { app.store.keepView({ kidsMinutes: minutes }); done(); }] as const), at, at);
}
/** Children get what was ticked and nothing else until somebody enters the PIN. Going in never asks for it, only the way out does; so the first time one is chosen here. */
export function enterKids(app: App): void {
  const go = () => { app.store.giveKids(); app.store.setKids(true); void app.shell.restart(); }; if (app.pin.known) go(); else newPin(app, go);
}
/** Counts what children really watch: a pause or another app costs nothing. How much is left they see as a sun that gets smaller; nothing pops up over the video. */
export function countKidsTime(app: App): void {
  const { store, shell } = app, sky = sun(); let before = performance.now(), over = 0; document.body.append(sky.node);
  const draw = () => {
    const left = store.kids ? store.kidsLeft() : Infinity, wake = document.querySelector<HTMLElement>('.vod-wake'), { player } = onScreen;
    sky.node.classList.toggle('seen', left > 0 && left < Infinity && (!player || !player.playing?.() || !wake || wake.hidden || left <= SOON_MS)); if (left < Infinity) sky.draw(left / (store.view().kidsMinutes * 60000));
  };
  const tick = () => {
    const now = performance.now(), passed = Math.min(now - before, 2 * TICK_MS), { player } = onScreen; before = now; if (!store.kids || document.hidden) return;
    if (player?.playing?.()) { if (store.kidsLeft() <= 0) over += passed; store.spendKids(passed); }
    if (store.kidsLeft() > 0) { over = 0; return; } if (document.querySelector('.kids-rest')) return;
    const rest = player?.left?.() ?? 0; if (!rest || rest > FINISH_MS || over > FINISH_MS) void shell.restart();
  };
  setInterval(() => { tick(); draw(); }, TICK_MS); draw();
}
/** Behind the lock: with a time limit, more time without leaving, or the way out. */
export function parentsLock(app: App): HTMLButtonElement {
  const { store, shell } = app, end = () => { store.setKids(false); void shell.restart(); }, b = button('kids-leave', t('kidsLeave'), () => askPin(app, () => {
    const limit = store.view().kidsMinutes; if (!limit) { end(); return; }
    choose(shell, 'kids-more', t('kidsLeave'), '', [[t('kidsEnd'), end], ...[...new Set([Math.min(MORE_MINUTES, limit), limit])].map(minutes => [t('kidsMore', limitName(app, minutes)), () => { store.giveKids(minutes); void shell.restart(); }] as const)]);
  }));
  b.className = 'kids-leave'; b.prepend(symbol(LOCK)); return b;
}
/** The time is up: nothing plays until a grown-up enters the PIN, or until the next day. Closing the app does not change that. */
export function restPage(app: App): HTMLElement {
  const node = el('section', 'page kids kids-rest'); node.dataset.initialFocusId = 'kids-leave'; node.append(sofa(true), el('h1', '', t('kidsRest')), parentsLock(app)); return node;
}
