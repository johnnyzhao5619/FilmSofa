import { button, el, symbol } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { playRange } from './frame.ts';
import { openPlace, playRecent, trouble, type App } from './library.ts';
import { askPin } from './pin.ts';
import { filmStrip, landOn } from './recents.ts';
import type { ResourceOwner } from './resource-owner.ts';
const FOLDER = 'M3 5h6l2 3h10v11H3Z', FILM = 'M7 4v16l13-8Z', COLUMNS = 4;
/** All that children see: what was ticked for them. The way out asks for the PIN. */
export function kidsPage(owner: ResourceOwner, app: App): HTMLElement {
  const { store, shell } = app, node = el('section', 'page home kids'), head = el('header', 'home-head'), brand = el('p', 'brand'), mark = el('img'), corner = el('div', 'corner'), status = el('p', 'status'), tools = el('div', 'tools'), shelf = el('section'); status.setAttribute('role', 'status'); let reading: AbortController | undefined;
  const begin = () => { reading?.abort(); return reading = new AbortController(); }, film = filmStrip(app, 'kids', { status, begin, changed: empty => { film.draw(film.items(undefined)); if (empty) landOn(node); } });
  const run = async (job: (signal: AbortSignal) => Promise<boolean>, device = store.range('kids').places[0]?.device) => { const { signal } = begin(); status.textContent = t('opening'); try { const some = await job(signal); if (!signal.aborted) status.textContent = some ? '' : t('noVideos'); } catch (error) { if (!signal.aborted) status.textContent = device ? trouble(error, device) : t('noVideos'); } };
  const drawn = () => film.draw(film.items(undefined));
  const all = button('kids-all', t('kidsAll'), () => { void run(signal => playRange(app, 'kids', signal, drawn)); }); tools.append(all); tools.dataset.focusRow = '';
  const leave = button('kids-leave', t('kidsLeave'), () => askPin(app, () => { store.setKids(false); void shell.restart(); })); corner.append(leave); mark.src = 'icon.png'; mark.alt = ''; brand.append(mark, 'FilmSofa'); head.append(brand, corner); head.dataset.focusRow = '';
  const cards = store.range('kids').places.map((place, i) => {
    const { film: video } = place, name = el('span', 'row-name', place.title), b = button(`kids-${i}`, '', () => { if (!video) void openPlace(app, place); else void run(signal => playRecent(app, { ...place, video }, signal, drawn), place.device); });
    b.className = 'tile-folder'; b.append(symbol(video ? FILM : FOLDER), name); return b;
  });
  shelf.append(el('h2', '', t('kidsTitle'))); for (let i = 0; i < cards.length; i += COLUMNS) { const line = el('div', 'tiles'); line.dataset.focusRow = ''; line.append(...cards.slice(i, i + COLUMNS)); shelf.append(line); }
  drawn(); node.dataset.initialFocusId = !film.node.hidden ? 'recent-0' : cards.length ? 'kids-0' : 'kids-leave'; owner.add('kids-page', () => reading?.abort()); node.append(head, film.node, shelf, tools, status); return node;
}
