import { PRICE, type Pair } from '../platform/plan-store.ts';
import { setText } from '../ui/dom-write.ts';
import { button, el, symbol } from '../ui/dom.ts';
import { qrPicture } from '../ui/qr.ts';
import { t } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import type { App } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
const ASK_EVERY_MS = 3000, CHECK = 'M4 12.5 9.5 18 20 7';
/** The free month, the free version or bought, for the settings. */
export const planName = ({ plan }: App): string => plan.state === 'full' ? t('planFull') : plan.state === 'free' ? t('planFree') : t('planDays', plan.daysLeft);
/** Buying, or only the explanation when it is bought already or nothing can be bought yet. */
export function openPlan(app: App): void {
  const full = app.plan.state === 'full'; if (app.unlock.on && !full) { void app.shell.navigate({ page: 'full' }); return; }
  choose(app.shell, 'plan', t(full ? 'fullThanks' : 'planTitle'), full ? t('fullKey') : `${t('planNote', PRICE)}\n\n${t('neverAds')}`, [[t('back'), () => {}]]);
}
/** The free version may show its card on the first page: not without a network, and not before there is something to buy. */
export const offers = ({ plan, unlock, connected }: App): boolean => unlock.on && connected && plan.state === 'free';
/** Once, when the free month is over: what changes and what does not. Back goes on without paying. */
export function tellMonthOver(app: App): void {
  const { shell, plan } = app; if (!offers(app) || plan.asked || app.store.kids || document.hidden || document.querySelector('#overlays>section')) return;
  shell.openModal('month-over', () => {
    const node = el('section', 'form month-over'), note = `${t('overNote', PRICE)}\n${t('neverAds')}`, choice = (id: string, name: string, action: () => void) => button(id, name, () => { void shell.back().then(action); }); node.setAttribute('aria-label', `${t('overTitle')}\n${note}`);
    node.append(el('h2', '', t('overTitle')), el('p', '', note), choice('over-pay', t('payOnce', PRICE), () => { void shell.navigate({ page: 'full' }); }), choice('over-free', t('keepFree'), () => {}), choice('over-paid', t('paidBefore'), () => { void shell.navigate({ page: 'full', restore: true }); })); return node;
  }, 'over-pay'); plan.keepAsked();
}
/** A code for the phone, where somebody pays or, with `restore`, types the key from the receipt. This page waits and changes by itself. */
export function fullPage(owner: ResourceOwner, app: App, restore: boolean): HTMLElement {
  const { shell, plan, unlock } = app, { signal } = owner, node = el('section', 'page full'), code = el('div', 'full-code'), hand = el('p', 'full-hand'), status = el('p', 'status'), steps = el('ol'), words = el('div', 'full-words'), body = el('div', 'full-body'), tools = el('div', 'tools'); status.setAttribute('role', 'status');
  const back = button('full-back', t('back'), () => { void shell.back(); }), again = button('full-again', t('retry'), () => { back.focus(); void begin(); }), restoring = button('full-restore', t('paidBefore'), () => { void shell.navigate({ page: 'full', restore: true }); }); words.id = 'full-words'; back.setAttribute('aria-describedby', words.id);
  let timer: ReturnType<typeof setTimeout> | undefined; owner.add('full-page', () => clearTimeout(timer));
  function done(): HTMLElement {
    const home = button('full-home', t('goHome'), () => { void shell.restart(); }), line = el('div', 'tools'); line.append(home); node.classList.add('full-done'); node.dataset.initialFocusId = 'full-home'; node.replaceChildren(symbol(CHECK), el('h1', '', t('fullThanks')), el('p', '', t('fullKey')), line); if (node.isConnected) home.focus(); return node;
  }
  if (plan.state === 'full') return done();
  /** No code to show: what to do about it. */
  const stop = (word: 'codeFailed' | 'codeOver') => { code.replaceChildren(); hand.textContent = ''; setText(status, t(word)); again.hidden = false; if (node.contains(document.activeElement)) again.focus(); };
  const show = ({ code: short }: Pair) => {
    const place = `${unlock.service}/${restore ? 'restore' : 'tv'}`; code.replaceChildren(qrPicture(`${place}?code=${short}`, t('stepScan'))); hand.textContent = t('codeHand', place.replace('https://', ''), `${short.slice(0, 4)} ${short.slice(4)}`);
  };
  async function look(): Promise<void> {
    try { const now = await unlock.ask(signal); if (signal.aborted) return; if (now === 'full') { done(); return; } if (now === 'gone') { stop('codeOver'); return; } setText(status, t(restore ? 'restoreWait' : 'payWait')); } catch { if (signal.aborted) return; setText(status, t('codeWaitNet')); }
    timer = setTimeout(() => { void look(); }, ASK_EVERY_MS);
  }
  async function begin(): Promise<void> {
    again.hidden = true; setText(status, t('codeGetting')); try { const pair = await unlock.pair(signal); if (signal.aborted) return; if (!pair) { done(); return; } show(pair); } catch { if (!signal.aborted) stop('codeFailed'); return; } await look();
  }
  steps.append(...(['stepScan', restore ? 'stepKey' : 'stepPay', 'stepDone'] as const).map(word => el('li', '', t(word)))); const price = el('p', 'full-price'); price.append(el('b', '', PRICE), el('span', '', t('payTax')));
  words.append(...(restore ? [] : [price]), steps, hand, el('p', 'full-terms', t(restore ? 'restoreTerms' : 'payTerms')), status); body.append(code, words); tools.append(back, again, ...(restore ? [] : [restoring]));
  node.dataset.initialFocusId = 'full-back'; node.append(el('h1', '', t(restore ? 'paidBefore' : 'payTitle')), body, tools); void begin(); return node;
}
