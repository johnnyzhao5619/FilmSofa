import { DomainError } from './index.ts';
import { parseNasServer, type NasServer } from './nas.ts';
/** Each folder is a page of its own, so Back always goes one step and finds its place again. */
export type PageRoute = { page: 'home' | 'add' | 'settings' } | { page: 'files'; device: NasServer; folder: string; title: string };
export interface ReturnAnchor { focusId: string; scrollTop: number }
export function parsePageRoute(route: PageRoute): PageRoute {
  if (route.page !== 'files') { if (!['home', 'add', 'settings'].includes(route.page)) throw new DomainError('invalid'); return { page: route.page }; }
  const { folder, title } = route; if (typeof folder !== 'string' || folder.length > 1024 || typeof title !== 'string' || title.length > 300) throw new DomainError('invalid');
  return { page: 'files', device: parseNasServer(route.device), folder, title };
}
export function parseReturnAnchor(anchor: ReturnAnchor): ReturnAnchor {
  if (typeof anchor.focusId !== 'string' || anchor.focusId.length > 128 || !Number.isFinite(anchor.scrollTop) || anchor.scrollTop < 0) throw new DomainError('invalid');
  return { focusId: anchor.focusId, scrollTop: anchor.scrollTop };
}
