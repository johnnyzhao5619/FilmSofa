import { DomainError } from '../contracts/index.ts';
import { fetchBytes } from './nas-client.ts';
import { parsePair, publicKey, type Pair, type PlanStore } from './plan-store.ts';
const ASK_MS = 8000, LIMIT = 4096, /** How long a code is good for the phone, and how long a paid pass waits for this TV. */ PAIR_MS = 1800000, KEEP_MS = 86400000 + PAIR_MS;
/** The unlock service, the only place on the internet this app knows. It is asked only after the viewer opened the page for buying or restoring, and once more at the next start if that was not finished.
 * It gives a code for the phone; when the phone has paid it gives a signed pass. It learns nothing about the TV or the videos. */
export class Unlock {
  constructor(private readonly plan: PlanStore, readonly service: string, private readonly key: string, private readonly now: () => number = Date.now) {}
  /** Without a service nothing can be bought, and no page offers it. */
  get on(): boolean { return this.service.startsWith('https://') && !!this.key; }
  private async read(path: string, signal: AbortSignal, init: RequestInit): Promise<object> {
    const text = new TextDecoder().decode(await fetchBytes(this.service + path, signal, ASK_MS, LIMIT, false, init)); try { const value: unknown = JSON.parse(text); if (value && typeof value === 'object' && !Array.isArray(value)) return value; } catch { /* not from the service */ } throw new DomainError('network');
  }
  /** The code that is still good, or a new one. Nothing: the old one was paid for meanwhile. */
  async pair(signal: AbortSignal): Promise<Pair | undefined> {
    const kept = this.plan.pair; if (kept && this.now() - kept.at < PAIR_MS) return kept; if (kept && await this.ask(signal) === 'full') return undefined;
    await publicKey(this.key); // a TV that could not check the pass must not let anybody pay
    const pair = parsePair({ ...await this.read('/tv', signal, { method: 'POST' }), at: this.now() }); if (!pair) throw new DomainError('network'); this.plan.keepPair(pair); return pair;
  }
  /** Has somebody paid? `gone`: the code ran out. */
  async ask(signal: AbortSignal): Promise<'full' | 'waiting' | 'gone'> {
    const pair = this.plan.pair; if (!pair) return this.plan.state === 'full' ? 'full' : 'gone'; const { pass, gone } = await this.read(`/tv/${pair.id}`, signal, { headers: { Authorization: `Bearer ${pair.secret}` } }) as { pass?: unknown; gone?: unknown };
    // The service's clock decides, not the TV's: the next code is a new one. The old one is kept, a payment may still arrive for it.
    if (gone === true) { this.plan.keepPair({ ...pair, at: Math.min(pair.at, this.now() - PAIR_MS) }); return 'gone'; } if (pass === undefined) return 'waiting'; if (typeof pass !== 'string' || !await this.plan.accept(pass)) throw new DomainError('network'); this.plan.keepPair(undefined); return 'full';
  }
  /** At the start: somebody may have paid after the page was left. True when it was unlocked just now. */
  async settle(): Promise<boolean> {
    const { pair } = this.plan; if (!this.on || !pair) return false; if (this.now() - pair.at > KEEP_MS) { this.plan.keepPair(undefined); return false; } try { return await this.ask(new AbortController().signal) === 'full'; } catch { return false; /* asked again next time */ }
  }
}
