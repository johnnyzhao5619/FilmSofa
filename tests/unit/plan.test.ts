import test from 'node:test';
import assert from 'node:assert/strict';
import { PlanStore } from '../../src/platform/plan-store.ts';
import { NasStore } from '../../src/platform/nas-store.ts';
import { Unlock } from '../../src/platform/unlock.ts';
import { base64url, unlockService } from '../unlock-service.ts';
const DAY = 86400000, START = Date.UTC(2026, 11, 1, 18), KEY = 'filmsofa.plan.v1';
/** A TV: its storage, and a clock that can be set. */
function tv(kept: Record<string, string> = {}) {
  const data = new Map(Object.entries(kept)), clock = { now: START }, storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
  /** Starts the app anew on a day of the count. */
  const start = (day: number) => { clock.now = START + day * DAY; const plan = new PlanStore(storage, () => clock.now); plan.opened(); return plan; }; return { data, clock, storage, start };
}
test('the free month ends after thirty days, for somebody who opened the app on three of them', () => {
  const { start } = tv(); assert.deepEqual([start(0).state, start(0).daysLeft], ['trial', 30]); assert.equal(start(4).daysLeft, 26);
  const last = start(29); assert.deepEqual([last.state, last.daysLeft], ['trial', 1]); assert.equal(start(30).state, 'free');
});
test('opened on two days only, the month goes on until the third', () => {
  const { start } = tv(); start(0); const late = start(90); assert.deepEqual([late.state, late.daysLeft], ['trial', 1]); assert.equal(start(90).state, 'trial'); assert.equal(start(91).state, 'free');
});
test('once over it stays over, also with the clock set back', () => { const { start } = tv(); for (const day of [0, 1, 30]) start(day); assert.equal(start(-200).state, 'free'); assert.equal(start(2).state, 'free'); });
test('a clock that jumps ahead once does not end the month', () => { const { start } = tv(); start(0); assert.equal(start(1500).state, 'trial'); assert.deepEqual([start(2).state, start(2).daysLeft], ['trial', 28]); });
test('a month that began with the clock ahead never shows more than thirty days', () => { const { start } = tv(); start(1500); assert.equal(start(1).daysLeft, 30); });
test('a clock before 2026 does not count', () => {
  const { start, clock, storage, data } = tv(); clock.now = Date.UTC(2015, 0, 1); const plan = new PlanStore(storage, () => clock.now); plan.opened(); assert.equal(data.has(KEY), false); assert.deepEqual([plan.state, plan.daysLeft], ['trial', 30]); assert.equal(start(0).daysLeft, 30);
});
test('whoever had an older version begins with a whole month, and clearing what was watched does not start it again', () => {
  const { start, storage, data } = tv({ 'filmsofa.recent.v1': '[]', 'filmsofa.positions.v1': '[["a",1000,2000]]' }); assert.equal(start(0).daysLeft, 30); start(1);
  new NasStore(storage).clearRecords('home', 'kids', 'private'); assert.equal(data.has('filmsofa.positions.v1'), false); assert.equal(start(10).daysLeft, 20);
});
test('damaged or full storage counts as nothing kept and never throws', () => {
  for (const bad of ['', '{', 'null', '7', '[]', '{"since":"x","days":7,"over":"yes","pass":4,"pair":[],"ad":1}', '{"since":-5,"days":[null,1],"pair":{"id":"../x","secret":"","code":"a"}}']) { const { start } = tv({ [KEY]: bad }), plan = start(0); assert.deepEqual([plan.state, plan.daysLeft, plan.asked, plan.pair], ['trial', 30, false, undefined], bad); }
  const full = new PlanStore({ getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('full'); } }, () => START); full.opened(); full.keepAsked(); assert.equal(full.state, 'trial'); assert.equal(full.asked, true); assert.equal(new PlanStore(undefined).state, 'trial');
});
test('the question at the end of the month is remembered, and so are the adverts of the day', () => {
  const { start, clock } = tv(), plan = start(0); assert.equal(plan.asked, false); plan.keepAsked(); assert.equal(start(1).asked, true);
  const shown = start(1); assert.deepEqual(shown.ads, { at: 0, today: 0 }); shown.adShown(); clock.now += 60000; shown.adShown(); assert.deepEqual(start(1).ads, { at: START + DAY + 60000, today: 2 }); assert.deepEqual(start(2).ads, { at: START + DAY + 60000, today: 0 });
});
const SERVICE = 'https://unlock.example';
/** A TV with the service behind `fetch`, both with the same clock. */
async function shop(change: (service: Awaited<ReturnType<typeof unlockService>>) => void = () => {}) {
  const box = tv(), service = await unlockService(() => box.clock.now); let online = true; change(service);
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => { if (!online) throw new TypeError('Failed to fetch'); assert.ok(url.startsWith(SERVICE + '/')); return new Response(JSON.stringify(await service.answer(init.method ?? 'GET', url, new Headers(init.headers).get('authorization')?.replace('Bearer ', '')))); }) as typeof fetch;
  const begin = () => { const plan = new PlanStore(box.storage, () => box.clock.now, service.key); plan.opened(); return { plan, unlock: new Unlock(plan, SERVICE, service.key, () => box.clock.now) }; }; return { ...box, service, begin, cut: (off: boolean) => { online = !off; } };
}
const signal = new AbortController().signal;
test('somebody pays on the phone and the TV has no adverts any more, also after the next start and without the internet', async () => {
  const { service, begin, cut } = await shop(), { plan, unlock } = begin(), pair = (await unlock.pair(signal))!; assert.match(pair.code, /^[0-9A-Z]{8}$/); assert.equal(await unlock.ask(signal), 'waiting'); assert.equal(plan.state, 'trial');
  await service.pay(pair.code); assert.equal(await unlock.ask(signal), 'full'); assert.equal(plan.state, 'full'); assert.equal(plan.pair, undefined);
  cut(true); const next = begin().plan; assert.equal(next.state, 'full'); await next.prove(); assert.equal(next.state, 'full');
});
test('the page that waits is told so too, when the start of the app has fetched the pass first', async () => {
  const { service, begin } = await shop(), { unlock } = begin(), pair = (await unlock.pair(signal))!; await service.pay(pair.code); assert.equal(await unlock.settle(), true); assert.equal(await unlock.ask(signal), 'full');
});
test('a changed pass, one of another product and one from somebody else are worth nothing', async () => {
  const { service, begin, storage } = await shop(), other = await unlockService(), { plan } = begin(), pass = await service.sign({ product: 'filmsofa-full', id: 'a', at: 1 }), [said, signed] = pass.split('.') as [string, string];
  const false_ = [base64url(new TextEncoder().encode('{"product":"filmsofa-full","id":"b","at":1}')) + '.' + signed, said + '.' + (signed[0] === 'A' ? 'B' : 'A') + signed.slice(1), said, '', '.', 'ü.ü', await service.sign({ product: 'something else' }), await other.sign({ product: 'filmsofa-full', id: 'a', at: 1 })];
  for (const bad of false_) { assert.equal(await plan.accept(bad), false, bad); assert.equal(plan.state, 'trial'); storage.setItem(KEY, JSON.stringify({ pass: bad, over: true })); const next = begin().plan; await next.prove(); assert.equal(next.state, 'free', bad); }
  assert.equal(await plan.accept(pass), true); assert.equal(plan.state, 'full');
});
test('whoever pays after leaving the page gets it at the next start, for a day', async () => {
  const { service, begin, clock } = await shop(), first = (await begin().unlock.pair(signal))!; assert.deepEqual(await begin().unlock.pair(signal), first); // the code on the phone stays good
  await service.pay(first.code); clock.now += 20 * 3600000; const later = begin(); assert.equal(await later.unlock.settle(), true); assert.equal(later.plan.state, 'full'); const { length } = service.asked; assert.equal(await begin().unlock.settle(), false); assert.equal(service.asked.length, length); // nothing left to ask
});
test('a code that ran out is replaced, but first it is asked whether somebody paid with it', async () => {
  const { service, begin, clock } = await shop(), { plan, unlock } = begin(), old = (await unlock.pair(signal))!; clock.now += 31 * 60000; assert.equal(await unlock.ask(signal), 'gone'); const next = (await unlock.pair(signal))!; assert.notEqual(next.code, old.code);
  await service.pay(next.code); clock.now += 40 * 60000; assert.equal(await unlock.pair(signal), undefined); assert.equal(plan.state, 'full'); // no new code: it is bought
});
test('without the internet the code is kept for the next time; after a day it is dropped without asking', async () => {
  const { service, begin, clock, cut } = await shop(), { plan, unlock } = begin(); await unlock.pair(signal); cut(true); await assert.rejects(unlock.ask(signal)); assert.equal(await unlock.settle(), false); assert.ok(plan.pair); cut(false);
  const { length } = service.asked; clock.now += 2 * DAY; assert.equal(await unlock.settle(), false); assert.equal(plan.pair, undefined); assert.equal(service.asked.length, length);
});
test('odd answers of the service change nothing', async () => {
  const { begin, storage } = await shop(), { unlock, plan } = begin(), answer = (body: string, status = 200) => { globalThis.fetch = (async () => new Response(body, { status })) as typeof fetch; }; const pair = await unlock.pair(signal);
  for (const body of ['', '[]', 'null', '<html>', '{"pass":7}', '{"pass":"x.y"}']) { answer(body); await assert.rejects(unlock.ask(signal), body); assert.equal(plan.state, 'trial'); assert.deepEqual(plan.pair, pair); } answer('{}', 500); await assert.rejects(unlock.ask(signal));
  storage.setItem(KEY, '{}'); for (const body of ['{}', '{"id":"../../x","code":"ABCD2345","secret":"aaaaaaaaaaaaaaaaaaaaaaaa"}', `{"id":"${'a'.repeat(32)}","code":"<b>","secret":"aaaaaaaaaaaaaaaaaaaaaaaa"}`]) { answer(body); await assert.rejects(begin().unlock.pair(signal), body); }
});
test('nothing can be bought without an https address, or on a TV that could not check the pass', async () => {
  const plan = new PlanStore(undefined); let asked = 0; globalThis.fetch = (async () => { asked++; return new Response('{}'); }) as typeof fetch; for (const [service, key] of [['', ''], ['http://unlock.example', 'x'], [SERVICE, '']] as const) { const unlock = new Unlock(plan, service, key); assert.equal(unlock.on, false); assert.equal(await unlock.settle(), false); }
  await assert.rejects(new Unlock(plan, SERVICE, 'not a key').pair(signal)); assert.equal(asked, 0);
});
test('one purchase is for five TVs, the wrong secret learns nothing, and guessing ends soon', async () => {
  const { service, begin, storage } = await shop(), next = async () => { storage.setItem(KEY, '{}'); const { unlock, plan } = begin(); return { unlock, plan, ...(await unlock.pair(signal))! }; }, first = await next(), bought = await service.pay(first.code), restore = async (code: string, key: string) => (await service.answer('POST', `${SERVICE}/restore`, '', JSON.stringify({ code, key })) as { done: boolean }).done;
  assert.deepEqual(await service.answer('GET', `${SERVICE}/tv/${first.id}`, 'somebody'), { gone: true }); for (let i = 1; i < 5; i++) { const other = await next(); assert.equal(await restore(other.code, bought), true); assert.equal(await other.unlock.ask(signal), 'full'); }
  const sixth = await next(); assert.equal(await restore(sixth.code, bought), false); assert.equal(await sixth.unlock.ask(signal), 'waiting'); for (let i = 0; i < 5; i++) assert.equal(await restore(sixth.code, `guess${i}`), false); service.sold.set('real', 0); assert.equal(await restore(sixth.code, 'real'), false);
});
