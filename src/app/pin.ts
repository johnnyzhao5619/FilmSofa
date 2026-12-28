import { button, el } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import type { App } from './library.ts';
const IDLE_MS = 20000;
/** Ten digits on the screen: remotes have no number keys any more. `entered` gets every four digits and answers with what is wrong, or nothing. */
function pad(title: string, note: string, entered: (pin: string) => string): HTMLElement {
  const node = el('section', 'form pin'), status = el('p', '', note), dots = el('p', 'pin-dots'), keys = el('div', 'pin-keys'); let typed = ''; status.setAttribute('role', 'status');
  const draw = () => { dots.textContent = '●'.repeat(typed.length) + '○'.repeat(4 - typed.length); dots.setAttribute('aria-label', t('pinTyped', typed.length)); };
  const digit = (n: number) => button(`pin-${n}`, String(n), () => { typed += n; draw(); if (typed.length < 4) return; const pin = typed; typed = ''; const text = entered(pin); if (text) { status.textContent = text; draw(); } });
  keys.append(...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit), el('span'), digit(0), button('pin-delete', t('pinDelete'), () => { typed = typed.slice(0, -1); draw(); }));
  draw(); node.append(el('h2', '', title), status, dots, keys); node.dataset.initialFocusId = 'pin-5'; return node;
}
/** The right PIN goes on; a wrong one says so, and soon that it takes time. */
export function pinQuestion(app: App, done: () => void): HTMLElement {
  return pad(t('pinEnter'), '', pin => { if (app.pin.check(pin)) { done(); return ''; } const wait = app.pin.waitMs(); return `${wait ? t('pinWait', Math.ceil(wait / 1000)) : t('pinWrong')}\n${t('pinForgot')}`; });
}
/** A new PIN is entered twice. */
export function pinChoice(app: App, done: () => void): HTMLElement {
  let first = ''; return pad(t('pinNew'), t('pinNote'), pin => {
    if (!first) { if (/^(\d)\1+$/.test(pin)) return t('pinEasy'); first = pin; return t('pinAgain'); } if (pin !== first) { first = ''; return t('pinDiffers'); } if (!app.pin.set(pin)) return t('restart'); app.say(t('pinSaved')); done(); return '';
  });
}
/** A child who got here by chance is not left alone with ten digits: after a while without a key the pictures are back. */
const dialog = (app: App, make: typeof pinQuestion, done: () => void) => app.shell.openModal('pin', owner => {
  const node = make(app, () => { void app.shell.back().then(done); }); if (!app.store.kids) return node;
  let idle: ReturnType<typeof setTimeout>; const wait = () => { clearTimeout(idle); idle = setTimeout(() => { void app.shell.back(); }, IDLE_MS); }; node.addEventListener('focusin', wait); node.addEventListener('click', wait); owner.add('pin-idle', () => clearTimeout(idle)); wait(); return node;
});
export const askPin = (app: App, done: () => void): void => dialog(app, pinQuestion, done);
export const newPin = (app: App, done: () => void): void => dialog(app, pinChoice, done);
