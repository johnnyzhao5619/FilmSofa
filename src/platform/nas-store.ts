import { MAX_MEDIA_MS } from '../contracts/media-limits.ts';
import { nasKey, parseNasServer, parseNasVideo, type NasServer, type NasVideo } from '../contracts/nas.ts';
const DEVICES = 'filmsofa.devices.v1', POSITIONS = 'filmsofa.positions.v1', RECENT = 'filmsofa.recent.v1', VIEW = 'filmsofa.view.v1';
export const MAX_SHIFT_MS = 60000;
const KEEP_DEVICES = 24, KEEP = 500, RECENTS = 12, NEAR_END_MS = 60000, MIN_MS = 30000;
type StorageApi = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type CaptionSize = 'small' | 'medium' | 'large';
/** What happens with a half-watched video: go on, ask first, start again (still recording), or record nothing. */
export type NasResume = 'continue' | 'ask' | 'start' | 'off';
export interface NasView { order: 'name' | 'date'; caption: CaptionSize; captions: boolean; resume: NasResume; language: 'auto' | 'en' | 'zh'; }
/** Half-watched videos with their device and folder, so the next episode is still known. */
export interface NasRecent { video: NasVideo; folder: string; device: NasServer; }
/** Which devices this TV uses and where each video stopped. Kept on the TV only; passwords are not here. */
export class NasStore {
  constructor(private readonly storage: StorageApi | undefined) {}
  /** Devices on the network; USB drives are only shown while they are plugged in. */
  devices(): NasServer[] { const rows = this.read(DEVICES); return Array.isArray(rows) ? rows.slice(0, KEEP_DEVICES).flatMap(row => { try { return [parseNasServer(row)]; } catch { return []; } }) : []; }
  remember(...found: NasServer[]): boolean { const known = this.devices(); return this.write(DEVICES, [...known, ...found.filter(d => !known.some(k => k.base === d.base))].slice(0, KEEP_DEVICES)); }
  /** Also drops its half-watched videos. */
  forget(device: NasServer): void { this.write(DEVICES, this.devices().filter(d => d.base !== device.base)); this.write(RECENT, this.recents().filter(r => r.device.base !== device.base)); }
  /** Where to continue, how long the video is when that is known, and whether it was seen to its end. */
  progress(video: NasVideo): { at: number; length: number; done: boolean } {
    const found = this.view().resume === 'off' ? undefined : this.positions().find(p => p[0] === nasKey(video)); return { at: found?.[1] ?? 0, length: video.durationMs || found?.[2] || 0, done: found?.[1] === 0 };
  }
  /** The first half minute and the last minute are no place to continue from; the last minute counts as seen. */
  observe(video: NasVideo, timeMs: number, durationMs: number, folder: string, device: NasServer): void {
    if (this.view().resume === 'off') return;
    const at = Math.floor(timeMs), key = nasKey(video), done = at >= durationMs - NEAR_END_MS; if (at < MIN_MS && !done) return;
    this.write(POSITIONS, [[key, done ? 0 : at, Math.floor(durationMs)], ...this.positions().filter(p => p[0] !== key)].slice(0, KEEP));
    this.write(RECENT, [...(done ? [] : [{ video, folder, device }]), ...this.recents().filter(r => nasKey(r.video) !== key)].slice(0, RECENTS));
  }
  recent(): NasRecent[] { return this.view().resume === 'off' ? [] : this.recents(); }
  private recents(): NasRecent[] {
    const rows = this.read(RECENT); return Array.isArray(rows) ? rows.slice(0, RECENTS).flatMap((row: Partial<NasRecent> | null) => {
      try { const device = parseNasServer(row?.device); return typeof row!.folder === 'string' && row!.folder.length <= 1024 ? [{ video: parseNasVideo(row!.video, device.base), folder: row!.folder, device }] : []; } catch { return []; }
    }) : [];
  }
  /** Every position and the half-watched videos; devices and settings stay. */
  clearRecords(): void { for (const name of [POSITIONS, RECENT]) try { this.storage?.removeItem(name); } catch { /* nothing kept */ } }
  /** For a video that is no longer where it was. */
  drop(video: NasVideo): void { this.write(RECENT, this.recents().filter(r => nasKey(r.video) !== nasKey(video))); }
  view(): NasView {
    const v = this.read(VIEW) as Partial<NasView> | null, one = <T extends string>(value: unknown, of: readonly T[]): T => of.includes(value as T) ? value as T : of[0]!;
    return { order: one(v?.order, ['name', 'date']), caption: one(v?.caption, ['medium', 'small', 'large']), captions: v?.captions !== false, resume: one(v?.resume, ['continue', 'ask', 'start', 'off']), language: one(v?.language, ['auto', 'en', 'zh']) };
  }
  keepView(change: Partial<NasView>): void { this.write(VIEW, { ...this.view(), ...change }); }
  private positions(): [string, number, number?][] {
    const value = this.read(POSITIONS), time = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= MAX_MEDIA_MS;
    return Array.isArray(value) ? value.slice(0, KEEP).filter((p): p is [string, number, number?] => Array.isArray(p) && typeof p[0] === 'string' && time(p[1]) && (p[2] === undefined || time(p[2]))) : [];
  }
  private read(name: string): unknown { try { return JSON.parse(this.storage?.getItem(name) ?? 'null'); } catch { return null; } }
  private write(name: string, value: unknown): boolean { try { this.storage!.setItem(name, JSON.stringify(value)); return true; } catch { return false; } }
}
export function nasStore(): NasStore { try { return new NasStore(globalThis.localStorage); } catch { return new NasStore(undefined); } }
