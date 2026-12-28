import { isUsb, type NasServer } from '../contracts/nas.ts';
import type { Book, NasRecent } from '../platform/nas-store.ts';
import { button, clockTime, el } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { playRecent, trouble, type App } from './library.ts';
const FRAMES = 6;
/** Puts the focus on the page's own first choice, after what had it is gone. */
export const landOn = (page: HTMLElement): void => { page.querySelector<HTMLElement>(`[data-focus-id="${page.dataset.initialFocusId}"]`)?.focus(); };
/** `begin` ends whatever the page was doing before; `changed` draws the page anew, and `empty` says that the strip is gone. */
interface Around { status: HTMLElement; begin(): AbortController; changed(empty: boolean): void }
/** Half-watched videos on a strip of film, for everybody, for the private page or for children. */
export function filmStrip(app: App, book: Book, { status, begin, changed }: Around): { node: HTMLElement; strip: HTMLElement; items(drives: readonly NasServer[] | undefined): NasRecent[]; draw(items: readonly NasRecent[]): void } {
  const { store } = app, node = el('section', 'film'), strip = el('div', 'strip'); strip.dataset.focusRow = ''; node.append(el('h2', '', t('continueWatching')), strip);
  const all = () => store.recent(book).filter(r => book === 'home' ? !store.hidden(r) : book === 'private' || store.forKids(r, r.video));
  async function go(item: NasRecent): Promise<void> {
    const { signal } = begin(); status.textContent = t('opening');
    try { const some = await playRecent(app, item, signal, () => changed(!all().length), book); if (signal.aborted) return; status.textContent = some ? '' : t('gone'); if (!some) changed(!all().length); } catch (error) { if (!signal.aborted) status.textContent = trouble(error, item.device); }
  }
  function frame(item: NasRecent, i: number): HTMLButtonElement {
    const b = button(`recent-${i}`, '', () => { void go(item); }), { at, length } = store.progress(item.video), words = length ? t('left', clockTime((length - at) / 1000)) : t('watchedTo', clockTime(at / 1000)), bar = el('progress'); bar.max = length || 1; bar.value = at; bar.hidden = !length; bar.setAttribute('aria-hidden', 'true');
    b.className = 'frame'; if (item.video.picture) { const image = el('img'); image.alt = ''; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.remove(); image.src = item.video.picture; b.append(image); }
    b.append(el('span', 'frame-name', item.video.title), el('span', 'frame-note', words), bar); b.setAttribute('aria-label', `${item.video.title}, ${words}`); return b;
  }
  /** One press takes one entry away; everything at once asks first. */
  function tidy(): void {
    app.shell.openModal('tidy', () => {
      const box = el('section', 'vod-picker'), rows = el('div', 'vod-grid vod-rate-list');
      const clear = () => choose(app.shell, 'clear', t('tidyAll'), t('clearNote'), [[t('cancel'), () => {}], [t('clearYes'), () => { store.clearRecords(book); app.say(t('cleared')); changed(true); }]]);
      const draw = () => rows.replaceChildren(button('tidy-all', t('tidyAll'), () => { void app.shell.back().then(clear); }), ...all().map((item, i) => button(`tidy-${i}`, item.video.title, () => {
        store.erase(item.video, book); const left = all().length; if (!left) { void app.shell.back().then(() => changed(true)); return; } changed(false); draw(); rows.querySelector<HTMLElement>(`[data-focus-id="tidy-${Math.min(i, left - 1)}"]`)!.focus();
      })));
      draw(); box.append(el('h2', '', t('tidy')), el('p', '', t('tidyNote')), rows); return box;
    }, 'tidy-0');
  }
  return {
    node, strip, items: drives => all().filter(r => !isUsb(r.device) || drives === undefined || drives.length).slice(0, FRAMES),
    draw(items) { node.hidden = !items.length; const last = button('recent-tidy', t('tidy'), tidy); last.className = 'frame frame-tidy'; strip.replaceChildren(...items.map(frame), ...(book === 'kids' ? [] : [last])); },
  };
}
