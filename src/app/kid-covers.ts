import type { NasVideo, Where } from '../contracts/nas.ts';
import type { KidCard } from '../ui/kids-art.ts';
import { list, present, type App } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
import { thumbs } from './thumbs.ts';
/** Pictures for children who cannot read: a media server's cover, or the picture file beside the video. Without one the animal stays. */
export function kidCovers(app: App, owner: ResourceOwner, small = thumbs(owner, document.getElementById('pages')!)): { video(card: KidCard, film: NasVideo): void; folder(card: KidCard, place: Where): void } {
  const waiting: (() => Promise<void>)[] = []; let running = false;
  const wear = ({ cover, paint }: KidCard, picture: string, art: NasVideo['cover']) => { if (picture) paint(picture); else if (art) small(cover, art); };
  /** One folder after the other; what is read here opens at once later. */
  const work = async () => { if (running) return; running = true; for (let job; !owner.signal.aborted && (job = waiting.shift());) try { await job(); } catch { /* the animal stays */ } running = false; };
  return {
    video: (card, film) => wear(card, film.picture, film.cover),
    folder(card, place) {
      waiting.push(async () => { const at = await present(app, place, owner.signal); if (!at) return; const films = (await list(app, at.device, at.folder, owner.signal)).entries.filter((e): e is NasVideo => e.kind === 'video'), film = films.find(f => f.picture || f.poster || f.cover); if (film && !owner.signal.aborted) wear(card, film.picture, film.poster ?? film.cover); }); void work();
    },
  };
}
