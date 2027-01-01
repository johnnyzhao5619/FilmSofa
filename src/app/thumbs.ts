import type { Art } from '../contracts/nas.ts';
import { photoBytes } from '../platform/nas-client.ts';
import { formats, smallPhoto } from '../ui/photo-canvas.ts';
import type { ResourceOwner } from './resource-owner.ts';
const KEEP = 120, kept = new Map<string, HTMLCanvasElement>();
/** Small pictures for the photos near the screen, one file at a time and the visible ones first; the others give their memory back. */
export function thumbs(owner: ResourceOwner, root: HTMLElement): (box: HTMLElement, photo: Art) => void {
  for (const url of [...kept.keys()]) if (url.startsWith('usb:')) kept.delete(url); // another drive in the same port has the same names
  const photos = new Map<Element, Art>(), waiting = new Set<Element>(), none = new Set<string>(); let running = false;
  const watch = new IntersectionObserver(seen => { for (const { target, isIntersecting } of seen) if (isIntersecting) waiting.add(target); else { waiting.delete(target); target.querySelector('canvas')?.remove(); } void work(); }, { root, rootMargin: '400px 0px' });
  async function read(photo: Art): Promise<HTMLCanvasElement | undefined> {
    const { signal } = owner, small = /^(JP|HEI)/.test(photo.format) && !formats.refused(photo.format) ? await smallPhoto(await photoBytes(photo.url, signal, true), false).catch(() => undefined) : undefined;
    if (small || formats.refused(photo.format)) return small; const whole = await photoBytes(photo.url, signal); try { return await smallPhoto(whole, true); } catch { formats.failed(photo.format, whole); return undefined; }
  }
  async function work(): Promise<void> {
    if (running) return; running = true;
    for (let box; !owner.signal.aborted && (box = waiting.values().next().value);) {
      waiting.delete(box); const photo = photos.get(box)!, { url } = photo; let canvas = kept.get(url);
      if (!canvas && !none.has(url)) { canvas = await read(photo).catch(() => undefined); if (!canvas) none.add(url); }
      if (!canvas) continue; kept.delete(url); kept.set(url, canvas); if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
      const { top, bottom } = box.getBoundingClientRect(); if (box.isConnected && bottom > -400 && top < 1480) box.append(canvas);
    }
    running = false;
  }
  owner.add('thumbs', () => { watch.disconnect(); waiting.clear(); photos.clear(); });
  return (box, photo) => { photos.set(box, photo); watch.observe(box); };
}
