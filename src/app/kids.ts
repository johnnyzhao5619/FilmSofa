import { inside } from '../contracts/nas.ts';
import { el } from '../ui/dom.ts';
import { kidCard, pickButton, tell, watching } from '../ui/kids-art.ts';
import { t } from '../ui/words.ts';
import { playRange } from './frame.ts';
import { kidCovers } from './kid-covers.ts';
import { clockButton, parentsLock } from './kids-time.ts';
import { openPlace, playRecent, trouble, type App } from './library.ts';
import { filmStrip, landOn } from './recents.ts';
import type { ResourceOwner } from './resource-owner.ts';
export const KID_COLUMNS = 3;
/** All that children see: what was ticked for them, as big pictures, and a sofa that picks for them. The way out asks for the PIN. */
export function kidsPage(owner: ResourceOwner, app: App): HTMLElement {
  const { store } = app, { places } = store.range('kids'), node = el('section', 'page kids'), head = el('header', 'kids-head'), status = el('p', 'status'), shelf = el('section'), covers = kidCovers(app, owner); status.setAttribute('role', 'status'); let reading: AbortController | undefined;
  const begin = () => { reading?.abort(); return reading = new AbortController(); }, film = filmStrip(app, 'kids', { status, begin, changed: empty => { drawn(); if (empty) landOn(node); } }, { look: item => places.findIndex(place => inside(item, place)), covers });
  const run = async (job: (signal: AbortSignal) => Promise<boolean>, device = places[0]?.device) => { const { signal } = begin(); tell(status, 'busy', t('opening')); try { const some = await job(signal); if (!signal.aborted) tell(status, some ? '' : 'sorry', t('noVideos')); } catch (error) { if (!signal.aborted) tell(status, 'sorry', device ? t('kidsHelp', trouble(error, device)) : t('noVideos')); } };
  const drawn = () => { film.draw(film.items(undefined)); node.classList.toggle('few', film.node.hidden && places.length <= KID_COLUMNS); };
  head.append(pickButton('kids-pick', t('kidsPick'), () => { void run(signal => playRange(app, 'kids', signal, drawn)); }), ...clockButton(app), parentsLock(app)); head.dataset.focusRow = '';
  const cards = places.map((place, i) => {
    const { film: video, device, folder } = place, kid = kidCard(`kids-${i}`, i, place.title, !!video, () => { if (!video) void openPlace(app, place); else void run(signal => playRecent(app, { ...place, video }, signal, drawn), device); });
    if (video) covers.video(kid, video); else covers.folder(kid, device, folder); return kid.card;
  });
  for (let i = 0; i < cards.length; i += KID_COLUMNS) { const line = el('div', 'kid-cards'); line.dataset.focusRow = ''; line.append(...cards.slice(i, i + KID_COLUMNS)); shelf.append(line); }
  // Moving on puts the sorry sofa away.
  node.addEventListener('focusin', () => { if (status.classList.contains('sorry')) tell(status, ''); });
  drawn(); node.dataset.initialFocusId = !film.node.hidden ? 'recent-0' : cards.length ? 'kids-0' : 'kids-leave'; owner.add('kids-page', () => reading?.abort()); watching(node); node.append(head, film.node, shelf, status); return node;
}
