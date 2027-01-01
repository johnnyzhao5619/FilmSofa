import { nasKey, sameVideo, type NasEntry, type NasPhoto, type NasServer, type NasVideo, type Where } from '../contracts/nas.ts';
import { shuffled } from './shuffle.ts';
/** A photo or video with where it lies. */
export interface Shown { entry: NasPhoto | NasVideo; device: NasServer; album: string; /** Its folder. */ where?: Where }
export interface WalkPlace extends Where { title: string; /** Only this video of the folder. */ film?: NasVideo }
export interface WalkChoice { order: 'shuffle' | 'albums' | 'name'; wanted(entry: NasPhoto | NasVideo): boolean; /** A folder to stay out of. */ closed?(where: Where): boolean; /** What was found is opened over the same connection, a video: look no further until `go`, or until more is needed. */ waits?: boolean }
// shortcut: 20,000 photos in 5,000 folders are remembered; raise it when somebody has more, at about 10 MB for each 20,000.
const MAX_SHOWN = 20000, MAX_FOLDERS = 5000;
/** Everything in some folders, without an end and without a repeat before all of it was shown. The first photo comes from the first folder
 * that has one; the others are found while it is on the screen. */
export class PhotoWalk {
  /** Why the first unreadable folder could not be read. */
  failure: unknown;
  private folders: AsyncGenerator<Shown[]> | undefined; private queue: Shown[] = []; private given = false;
  private pool: Shown[] = []; private shown: Shown[] = []; private found = 0; private scan: 'none' | 'running' | 'done' = 'none'; private stopped = false; private wake = () => {}; private free = false; private release = () => {};
  constructor(private readonly places: readonly WalkPlace[], private readonly list: (device: NasServer, folder: string) => Promise<readonly NasEntry[]>, private readonly choice: WalkChoice, private readonly random: () => number = Math.random) {}
  private async *read(): AsyncGenerator<Shown[]> {
    const seen = new Set<string>(), named = this.choice.order === 'name', open = [...this.places].reverse();
    while (open.length && seen.size < MAX_FOLDERS && !this.stopped) {
      const [place] = open.splice(named ? -1 : Math.floor(this.random() * open.length), 1) as [WalkPlace], { device, folder, title, above, path, film } = place, key = `${device.base}|${folder}|${film ? nasKey(film) : ''}`; if (seen.has(key)) continue; seen.add(key);
      let entries: readonly NasEntry[]; try { entries = await this.list(device, folder); } catch (error) { this.failure ??= error; continue; }
      if (film) entries = entries.filter(e => e.kind === 'video' && sameVideo(e, film));
      open.push(...entries.filter(e => e.kind === 'folder').map(e => ({ device, folder: e.id, title: e.title, above: [folder, ...above ?? []], ...(path ? { path: [e.title, ...path] } : {}) })).filter(p => !this.choice.closed?.(p)).reverse());
      const files = entries.flatMap(entry => entry.kind === 'folder' ? [] : [{ entry, device, album: title, where: { device, folder, ...(above ? { above } : {}), ...(path ? { path } : {}) } }]); if (files.length) yield files;
    }
  }
  /** Undefined: there is nothing to show now. Asking again looks again. */
  next(): Promise<Shown | undefined> { this.free = false; return this.choice.order === 'shuffle' ? this.anywhere() : this.inOrder(); }
  private async inOrder(): Promise<Shown | undefined> {
    while (!this.stopped) {
      for (let next; next = this.queue.shift();) if (this.choice.wanted(next.entry)) { this.given = true; return next; }
      const step = await (this.folders ??= this.read()).next(); if (!step.done) { this.queue = step.value; continue; }
      this.folders = undefined; if (!this.given) return undefined; this.given = false; // once more from the beginning
    }
    return undefined;
  }
  private async anywhere(): Promise<Shown | undefined> {
    while (!this.stopped) {
      if (this.scan === 'none') void this.look();
      while (this.pool.length) { const at = Math.floor(this.random() * this.pool.length), next = this.pool[at]!; this.pool[at] = this.pool.at(-1)!; this.pool.pop(); if (this.choice.wanted(next.entry)) { this.shown.push(next); return next; } }
      if (this.scan === 'running') { this.release(); await new Promise<void>(done => { this.wake = done; }); continue; }
      if (!this.shown.length) { this.scan = 'none'; return undefined; }
      // Everything was shown: again, but not with the one that is on the screen.
      const last = this.shown.pop()!; this.pool = this.shown.length ? shuffled(this.shown, this.random) : [last]; this.shown = this.shown.length ? [last] : [];
    }
    return undefined;
  }
  private async look(): Promise<void> {
    this.scan = 'running'; this.found = 0;
    for await (const files of this.read()) { for (const file of files) if (this.found < MAX_SHOWN) { this.found++; this.pool.push(file); } this.wake(); if (this.found >= MAX_SHOWN) break;
      if (this.choice.waits && !this.free && files.some(file => this.choice.wanted(file.entry))) await new Promise<void>(done => { this.release = done; }); }
    this.scan = 'done'; this.wake();
  }
  /** The video plays: the rest may be looked for. */
  go(): void { this.free = true; this.release(); }
  stop(): void { this.stopped = true; this.wake(); this.release(); }
}
