/** The unlock service as a TV and a phone know it, in memory and only for tests: nobody pays here. The real one belongs in a private repository, together with its key. */
const PAIR_MS = 1800000, KEEP_MS = 86400000, PLACES = 5, TRIES = 5, SIGN = { name: 'ECDSA', hash: 'SHA-256' }, LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const base64url = (data: ArrayBuffer | Uint8Array): string => Buffer.from(data as Uint8Array).toString('base64url');
interface Waiting { code: string; secret: string; until: number; pass?: string }
export async function unlockService(now: () => number = Date.now) {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), key = base64url(await crypto.subtle.exportKey('raw', keys.publicKey)), random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
  const tvs = new Map<string, Waiting>(), /** How many TVs use a purchase key. */ sold = new Map<string, number>(), asked: string[] = []; let wrong = 0;
  const sign = async (said: object) => { const text = new TextEncoder().encode(JSON.stringify(said)); return `${base64url(text)}.${base64url(await crypto.subtle.sign(SIGN, keys.privateKey, text))}`; };
  /** The payment service itself confirmed this key; nothing that a page claims is believed. */
  async function unlock(code: string, bought: string): Promise<boolean> {
    if (wrong >= TRIES) return false; const tv = [...tvs.values()].find(tv => tv.code === code && tv.until > now()), used = sold.get(bought); if (!tv || used === undefined) { wrong++; return false; } if (tv.pass) return true; if (used >= PLACES) return false;
    sold.set(bought, used + 1); tv.pass = await sign({ product: 'filmsofa-full', id: Buffer.from(random(16)).toString('hex'), at: now() }); tv.until = now() + KEEP_MS; return true;
  }
  return {
    key, asked, sign, sold,
    /** The codes that phones could type now. */
    waiting: (): string[] => [...tvs.values()].filter(tv => !tv.pass && tv.until > now()).map(tv => tv.code),
    /** Somebody paid on the phone page of this code. */
    async pay(code: string): Promise<string> { const bought = Buffer.from(random(8)).toString('hex'); sold.set(bought, 0); await unlock(code, bought); return bought; },
    async answer(method: string, url: string, secret = '', body = ''): Promise<object> {
      const { pathname } = new URL(url); asked.push(`${method} ${pathname}`); if (method === 'POST' && pathname === '/restore') { const { code, key } = JSON.parse(body) as { code: string; key: string }; return { done: await unlock(code, key) }; }
      if (method === 'POST' && pathname === '/tv') { const id = Buffer.from(random(16)).toString('hex'), tv: Waiting = { code: [...random(8)].map(n => LETTERS[n % LETTERS.length]).join(''), secret: base64url(random(32)), until: now() + PAIR_MS }; tvs.set(id, tv); return { id, code: tv.code, secret: tv.secret }; }
      const tv = tvs.get(pathname.slice('/tv/'.length)); return !tv || tv.secret !== secret || tv.until <= now() ? { gone: true } : tv.pass ? { pass: tv.pass } : {};
    },
  };
}
