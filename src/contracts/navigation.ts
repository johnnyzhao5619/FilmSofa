import { DomainError } from './index.ts';
import { isRange, parseNasServer, type NasServer, type RangeKind } from './nas.ts';
/** Each folder is a page of its own, so Back always goes one step and finds its place again. */
export type PageRoute = { page: 'home' | 'add' | 'settings' | 'private' | /** The cards of the first page. */ 'cards' } | /** What plays, and how. */ { page: 'frame'; kind: RangeKind } | /** Paying once, or having paid before. */ { page: 'full'; restore?: boolean } | { page: 'files'; device: NasServer; folder: string; title: string } | /** The same folder, to tick what belongs to a set. */ { page: 'pick'; kind: RangeKind; device: NasServer; folder: string; title: string };
export interface ReturnAnchor { focusId: string; scrollTop: number }
export function parsePageRoute(route: PageRoute): PageRoute {
  if ('kind' in route && !isRange(route.kind)) throw new DomainError('invalid'); if (route.page === 'frame') return { page: 'frame', kind: route.kind };
  if (route.page === 'full') return { page: 'full', ...(route.restore === true ? { restore: true } : {}) };
  if (route.page !== 'files' && route.page !== 'pick') { if (!['home', 'add', 'settings', 'private', 'cards'].includes(route.page)) throw new DomainError('invalid'); return { page: route.page }; }
  const { folder, title } = route; if (typeof folder !== 'string' || folder.length > 1024 || typeof title !== 'string' || title.length > 300) throw new DomainError('invalid');
  const device = parseNasServer(route.device); return route.page === 'pick' ? { page: 'pick', kind: route.kind, device, folder, title } : { page: 'files', device, folder, title };
}
export function parseReturnAnchor(anchor: ReturnAnchor): ReturnAnchor {
  if (typeof anchor.focusId !== 'string' || anchor.focusId.length > 128 || !Number.isFinite(anchor.scrollTop) || anchor.scrollTop < 0) throw new DomainError('invalid');
  return { focusId: anchor.focusId, scrollTop: anchor.scrollTop };
}
