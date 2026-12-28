import { isUsb, type NasServer } from '../contracts/nas.ts';
const FRESH_MS = 20000;
interface Told { at: number; here?: boolean | undefined; asking?: Promise<boolean> }
/** Which devices of the home network are there just now, so that nobody waits long for one that is off. USB drives say so themselves. */
export class Presence {
  private readonly told = new Map<string, Told>();
  constructor(private readonly ask: (device: NasServer) => Promise<boolean>, private readonly now: () => number = Date.now) {}
  /** Known to be gone; a device nobody has asked yet is not. */
  away(device: NasServer): boolean { return this.told.get(device.base)?.here === false; }
  /** It just sent something. */
  heard(device: NasServer): void { if (!isUsb(device)) this.told.set(device.base, { at: this.now(), here: true }); }
  /** An answer that is not older than this is good enough. */
  here(device: NasServer, freshMs = FRESH_MS): Promise<boolean> {
    if (isUsb(device)) return Promise.resolve(true); const { base } = device, known = this.told.get(base);
    if (known?.asking) return known.asking; if (known?.here !== undefined && this.now() - known.at < freshMs) return Promise.resolve(known.here);
    const mine: Told = { at: 0, here: known?.here }; this.told.set(base, mine);
    return mine.asking = this.ask(device).catch(() => false).then(here => { const latest = this.told.get(base)!; if (latest !== mine) return latest.here ?? here; this.told.set(base, { at: this.now(), here }); return here; });
  }
}
