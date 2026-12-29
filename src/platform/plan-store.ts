const NAME = 'filmsofa.plan.v1', DAY_MS = 86400000, PRODUCT = 'filmsofa-full', /** A TV that lost its clock starts years back; such days do not count. */ CLOCK_SET = Date.UTC(2026, 0, 1);
/** The free month: over after so many days, for somebody who opened the app on so many of them. */
export const TRIAL_DAYS = 30, TRIAL_OPEN_DAYS = 3, PRICE = '$4.99';
/** For adverts after a film. This version has none; whoever adds them keeps to these. */
export const AD_GAP_MS = 7200000, ADS_PER_DAY = 3, AD_MIN_WATCH_MS = 600000, AD_MAX_MS = 15000, AD_SKIP_MS = 5000, AD_LOAD_MS = 3000;
/** The free month, the free version after it, or bought. All of them can do the same. */
export type Plan = 'trial' | 'free' | 'full';
/** This TV at the unlock service while somebody pays: its number there, the short code for the phone, and what only the TV knows. */
export interface Pair { id: string; code: string; secret: string; at: number }
interface Kept { since: number; days: string[]; over: boolean; asked: boolean; pass: string; pair?: Pair; ad: { at: number; count: number } }
const dayOf = (ms: number) => new Date(ms).toDateString(), time = (value: unknown): number => Number.isSafeInteger(value) && (value as number) >= CLOCK_SET ? value as number : 0;
const bytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const read = (storage: Pick<Storage, 'getItem'> | undefined): Partial<Record<keyof Kept, unknown>> => { try { return JSON.parse(storage?.getItem(NAME) ?? 'null') as object | null ?? {}; } catch { return {}; } };
/** From storage or from the unlock service; anything odd counts as nothing. */
export function parsePair(value: unknown): Pair | undefined {
  const { id, code, secret, at } = (value ?? {}) as Partial<Pair>; return /^[0-9a-f]{32}$/.test(String(id)) && /^[0-9A-Z]{8}$/.test(String(code)) && /^[\w-]{16,128}$/.test(String(secret)) && time(at) ? { id: id!, code: code!, secret: secret!, at: at! } : undefined;
}
/** The unlock service's public key. It throws when this TV cannot check signatures. */
export const publicKey = (key: string): Promise<CryptoKey> => crypto.subtle.importKey('raw', bytes(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
/** A pass has two parts: what it says, and the signature over exactly that. It is checked here, without the internet. */
async function genuine(pass: string, key: string): Promise<boolean> {
  try { const [said, signed] = pass.split('.').map(bytes); return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await publicKey(key), signed!, said!) && (JSON.parse(new TextDecoder().decode(said)) as { product?: unknown } | null)?.product === PRODUCT; } catch { return false; }
}
/** How long the app has been used, and whether it was bought. Kept on the TV only, and apart from the watch history: clearing that does not touch this. */
export class PlanStore {
  private kept: Kept;
  /** A kept pass counts until it turns out to be false, so that a buyer never sees the free version first. */
  private good = true;
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | undefined, private readonly now: () => number = Date.now, private readonly key = '') {
    const v = read(storage), pair = parsePair(v.pair), ad = v.ad as Partial<Kept['ad']> | null | undefined;
    this.kept = { since: time(v.since), days: Array.isArray(v.days) ? v.days.filter((d): d is string => typeof d === 'string').slice(0, TRIAL_OPEN_DAYS) : [], over: v.over === true, asked: v.asked === true, pass: typeof v.pass === 'string' ? v.pass : '', ...(pair ? { pair } : {}), ad: { at: time(ad?.at), count: Number.isSafeInteger(ad?.count) ? ad!.count! : 0 } };
  }
  private keep(change: Partial<Kept>): void { this.kept = { ...this.kept, ...change }; try { this.storage!.setItem(NAME, JSON.stringify(this.kept)); } catch { /* it holds until the app ends */ } }
  /** Each time the app comes to the front. */
  opened(): void {
    const now = this.now(), day = dayOf(now), { since, days, over } = this.kept; if (now < CLOCK_SET) return; const from = since || now, all = days.includes(day) ? days : [...days, day].slice(0, TRIAL_OPEN_DAYS);
    this.keep({ since: from, days: all, over: over || all.length >= TRIAL_OPEN_DAYS && now - from >= TRIAL_DAYS * DAY_MS });
  }
  get state(): Plan { return this.kept.pass && this.good ? 'full' : this.kept.over ? 'free' : 'trial'; }
  /** Of the free month. At least one: it also ends only on the third day of use. */
  get daysLeft(): number { return Math.min(TRIAL_DAYS, Math.max(1, Math.ceil(TRIAL_DAYS - (this.now() - (this.kept.since || this.now())) / DAY_MS))); }
  /** The viewer was told that the month is over; once is enough. */
  get asked(): boolean { return this.kept.asked; }
  keepAsked(): void { this.keep({ asked: true }); }
  /** When the last advert was, and how many there were today. */
  get ads(): { at: number; today: number } { const { at, count } = this.kept.ad; return { at, today: at && dayOf(at) === dayOf(this.now()) ? count : 0 }; }
  adShown(): void { this.keep({ ad: { at: this.now(), count: this.ads.today + 1 } }); }
  get pair(): Pair | undefined { return this.kept.pair; }
  keepPair(pair: Pair | undefined): void { const { pair: _old, ...rest } = this.kept; this.kept = rest; this.keep(pair ? { pair } : {}); }
  /** Looks at the kept pass once per start. */
  async prove(): Promise<void> { if (this.kept.pass) this.good = await genuine(this.kept.pass, this.key); }
  /** Takes a pass that the unlock service signed; anything else changes nothing. */
  async accept(pass: string): Promise<boolean> { if (!await genuine(pass, this.key)) return false; this.good = true; this.keep({ pass }); return true; }
}
export function planStore(key: string): PlanStore { let storage: Storage | undefined; try { storage = globalThis.localStorage; } catch { /* nothing is kept */ } return new PlanStore(storage, Date.now, key); }
