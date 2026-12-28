import { DomainError } from '../contracts/index.ts';
import { parsePageRoute, parseReturnAnchor, type PageRoute, type ReturnAnchor } from '../contracts/navigation.ts';
interface PageEntry { route: PageRoute; anchor: ReturnAnchor; }
export type BackAction = { kind: 'modal'; id: string; anchor: ReturnAnchor } | { kind: 'page'; entry: PageEntry } | { kind: 'root' };
const emptyAnchor = (): ReturnAnchor => ({ focusId: '', scrollTop: 0 });
export const MODAL_LIMIT = 6, PAGE_LIMIT = 32;
const copy = (entry: PageEntry): PageEntry => ({ route: { ...entry.route }, anchor: { ...entry.anchor } });
/** Pages, and the dialogs over the current one. */
export class NavigationStack {
  private pages: PageEntry[] = [{ route: { page: 'home' }, anchor: emptyAnchor() }]; private modals: { id: string; anchor: ReturnAnchor }[] = [];
  get depth(): number { return this.pages.length; }
  get current(): PageEntry { return copy(this.pages[this.pages.length - 1]!); }
  remember(anchor: ReturnAnchor): void { this.pages[this.pages.length - 1]!.anchor = parseReturnAnchor(anchor); }
  push(route: PageRoute, anchor: ReturnAnchor): void {
    const parsed = parsePageRoute(route); if (this.modals.length) throw new DomainError('invalid');
    this.remember(anchor); this.pages.push({ route: parsed, anchor: emptyAnchor() });
    if (this.pages.length > PAGE_LIMIT) this.pages.splice(1, 1); // very deep folders: the first ones after the home page are forgotten
  }
  replace(route: PageRoute, anchor = emptyAnchor()): void { const parsed = parsePageRoute(route); if (this.modals.length) throw new DomainError('invalid'); this.pages[this.pages.length - 1] = { route: parsed, anchor: parseReturnAnchor(anchor) }; }
  /** Only the first page is left, as after a start. */
  reset(): void { if (this.modals.length) throw new DomainError('invalid'); this.pages = [{ route: { page: 'home' }, anchor: emptyAnchor() }]; }
  openModal(id: string, anchor: ReturnAnchor): void {
    const saved = parseReturnAnchor(anchor); if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || this.modals.length >= MODAL_LIMIT || this.modals.some(m => m.id === id)) throw new DomainError('invalid');
    this.modals.push({ id, anchor: saved });
  }
  back(): BackAction {
    const modal = this.modals.pop(); if (modal) return { kind: 'modal', id: modal.id, anchor: { ...modal.anchor } };
    if (this.pages.length === 1) return { kind: 'root' };
    this.pages.pop(); return { kind: 'page', entry: this.current };
  }
}
