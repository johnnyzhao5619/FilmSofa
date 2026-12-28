import { button, el, wire } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { nameOf, whatPlays } from './frame.ts';
import { newList } from './lists.ts';
import type { App } from './library.ts';
import { pickDevice } from './pick.ts';
import type { ResourceOwner } from './resource-owner.ts';
/** Every card of the first page, also the hidden ones; each opens its own page with all there is to change. */
export function cardsPage(owner: ResourceOwner, app: App): HTMLElement {
  const { shell, store } = app, node = el('section', 'page'), status = el('p', 'status', t('cardsNote')), rows = el('div', 'rows'); status.setAttribute('role', 'status');
  const line = (id: string, name: string, note: string, open: () => void) => { const b = button(id, '', open); b.className = 'row'; b.append(el('span', 'row-name', name), el('span', 'row-note', note)); b.setAttribute('aria-label', [name, note].filter(Boolean).join(', ')); return b; };
  const draw = () => { rows.replaceChildren(...store.cards().map(kind => line(`card-${kind}`, nameOf(app, kind), [store.shown(kind) ? '' : t('cardHidden'), whatPlays(app, kind)].filter(Boolean).join(' · '), () => { void shell.navigate({ page: 'frame', kind }); })),
    line('list-add', `+ ${t('listNew')}`, '', () => newList(app, kind => { draw(); rows.querySelector<HTMLElement>(`[data-focus-id="card-${kind}"]`)!.focus(); void pickDevice(app, owner, kind, status); })));
    wire([...rows.querySelectorAll('button')].map(b => [b])); };
  draw(); node.dataset.initialFocusId = rows.querySelector('button')!.dataset.focusId!; node.append(el('h1', '', t('homeCards')), status, rows); return node;
}
