import type { VodRate } from '../contracts/rates.ts';
import { button } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import type { TvShell } from './tv-shell.ts';
const focusId = (rate: VodRate) => 'vod-rate-' + String(rate).replace('.', '_');
export const rateName = (rate: number): string => rate === 1 ? t('speedNormal') : `${rate}×`;
/** It closes only once the player took the speed. */
export function openRatePicker(shell: TvShell, rates: readonly VodRate[], current: VodRate, choose: (rate: VodRate) => 'accepted' | 'unsupported' | 'busy' | 'failed'): void {
  shell.openModal('vod-rate-picker', owner => {
    const node = document.createElement('section'), heading = document.createElement('h2'), note = document.createElement('p'), grid = document.createElement('div');
    node.className = 'vod-picker'; heading.textContent = t('speedTitle'); note.textContent = t('speedNote'); note.setAttribute('role', 'status');
    grid.className = 'vod-grid vod-rate-list'; grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', t('speedTitle'));
    grid.append(...rates.map(rate => {
      const b = button(focusId(rate), rateName(rate), () => {
        if (owner.signal.aborted) return; const result = choose(rate); if (result === 'accepted') { void shell.back(); return; }
        note.textContent = t(result === 'unsupported' ? 'speedUnsupported' : 'speedBusy');
      });
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(rate === current)); b.setAttribute('aria-pressed', String(rate === current)); return b;
    }));
    node.append(heading, note, grid); return node;
  }, focusId(current));
}
