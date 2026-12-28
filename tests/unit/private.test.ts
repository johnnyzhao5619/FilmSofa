import test from 'node:test';
import assert from 'node:assert/strict';
import { inside, type NasEntry, type NasServer, type NasVideo } from '../../src/contracts/nas.ts';
import { PhotoWalk } from '../../src/media/photo-walk.ts';
import { NasStore } from '../../src/platform/nas-store.ts';
import { Pin } from '../../src/platform/pin.ts';
const HOUR = 3600000, usb: NasServer = { base: 'usb://removable_sda1', control: 'usb://removable_sda1', name: 'USB' }, nas: NasServer = { base: 'http://192.168.1.20:8200', control: 'http://192.168.1.20:8200/ctl', name: 'NAS' };
const memory = () => { const kept = new Map<string, string>(); return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }; };
const film = (path: string): NasVideo => ({ kind: 'video', id: path, title: path.split('/').pop()!, url: `usb://removable_sda1/${path}`, durationMs: 0, resolution: '', format: 'MP4', picture: '', date: '' });
const at = (folder: string, extra: object = {}) => ({ device: usb, folder, title: folder, ...extra }), titles = (rows: { video: NasVideo }[]) => rows.map(r => r.video.title);

test('a folder lies in another by its path, or on a media server by the folders over it', () => {
  assert.ok(inside(at('a/b'), at('a'))); assert.ok(inside(at('a'), at('a'))); assert.ok(inside(at('a'), at(''))); assert.ok(!inside(at('ab'), at('a'))); assert.ok(!inside(at('a'), at('a/b')));
  assert.ok(inside({ device: nas, folder: '30', above: ['20'] }, { device: nas, folder: '20' })); assert.ok(!inside({ device: nas, folder: '201' }, { device: nas, folder: '20' })); assert.ok(!inside({ device: nas, folder: 'a/b' }, at('a')));
  assert.ok(inside({ device: { ...usb, base: 'usb://removable_sdb1', control: 'usb://removable_sdb1' }, folder: 'a/b' }, at('a')), 'the same drive under another label');
});
test('what becomes private leaves the sets and the records of everybody, and shows its own only while open', () => {
  const store = new NasStore(memory()); store.observe(film('x/in/a'), 700000, HOUR, 'x/in', usb); store.observe(film('y/b'), 600000, HOUR, 'y', usb); store.tick('videos', at('x/in')); store.tick('kids', at('x')); store.tick('kids', at('y')); store.tick('photos', at('x'));
  assert.equal(store.tick('private', at('x')), true); assert.deepEqual(titles(store.recent()), ['b']); assert.deepEqual(titles(store.recent('private')), ['a']); assert.deepEqual([store.range('videos'), store.range('kids'), store.range('photos')].map(r => r.places.map(p => p.folder)), [[], ['y'], []]);
  assert.equal(store.progress(film('x/in/a')).at, 0); store.open = true; assert.equal(store.progress(film('x/in/a')).at, 700000); store.observe(film('x/in/a'), 800000, HOUR, 'x/in', usb); assert.equal(store.progress(film('x/in/a')).at, 800000); store.open = false;
  assert.deepEqual(titles(store.recent()), ['b']); store.forget(usb); assert.ok(store.hidden(at('x/in')), 'taking the device out does not open it'); assert.deepEqual(store.recent('private'), []);
});
test('children have a list and records of their own', () => {
  const store = new NasStore(memory()), one = film('y/b'); store.observe(one, 600000, HOUR, 'y', usb); store.tick('kids', at('k')); store.tick('kids', at('y', { film: one })); assert.ok(store.forKids(at('k/deep'))); assert.ok(!store.forKids(at('y'))); assert.ok(store.forKids(at('y'), one)); assert.ok(!store.forKids(at('y'), film('y/c')));
  store.setKids(true); assert.deepEqual(store.recent(), []); store.observe(one, 900000, HOUR, 'y', usb); assert.equal(store.progress(one).at, 900000); store.setKids(false); assert.equal(store.progress(one).at, 600000); store.tick('private', at('k/deep')); assert.ok(!store.forKids(at('k/deep/er')));
});
test('the time for children counts down, survives a restart and starts anew when a grown-up says so or on another day', () => {
  let now = new Date(2026, 0, 5, 18).getTime(); const data = memory(), open = () => new NasStore(data, () => now), store = open(); store.spendKids(9e6); assert.equal(store.kidsLeft(), Infinity); store.keepView({ kidsMinutes: 30 }); assert.equal(store.kidsLeft(), 1800000);
  for (let i = 0; i < 60; i++) store.spendKids(1000); assert.equal(store.kidsLeft(), 1740000); assert.equal(open().kidsLeft(), 1740000); store.spendKids(1739500); assert.equal(store.kidsLeft(), 500); store.spendKids(1000); assert.equal(store.kidsLeft(), 0); assert.equal(open().kidsLeft(), 0);
  store.giveKids(15); assert.equal(store.kidsLeft(), 900000); assert.equal(open().kidsLeft(), 900000); store.giveKids(); assert.equal(open().kidsLeft(), 1800000); store.spendKids(1800000); now += 12 * HOUR; assert.equal(store.kidsLeft(), 1800000, 'also while the app stays open');
  // This time has its own limit, kept over a restart, until the next day; the usual one stays as it was, and holds at once when this time has none.
  store.giveKids(0); assert.equal(open().kidsLeft(), Infinity); store.keepKidsMinutes(45); assert.equal(open().kidsLeft(), Infinity); now += 24 * HOUR; assert.equal(store.kidsLeft(), 2700000); store.spendKids(2000000); store.keepKidsMinutes(30); assert.equal(open().kidsLeft(), 1800000);
  const day = new Date(now).toDateString(); data.setItem('filmsofa.kids-time.v1', JSON.stringify({ day, ms: 0, limit: 7 })); assert.equal(open().kidsLeft(), 1800000, 'only a limit that can be chosen');
  data.setItem('filmsofa.kids-time.v1', '{"day":5,"ms":"x"}'); assert.equal(open().kidsLeft(), 1800000); data.setItem = () => { throw new Error('full'); }; store.giveKids(); store.spendKids(1800000); assert.equal(store.kidsLeft(), 0, 'also when nothing can be kept');
});
test('one record is taken out alone; a tick that cannot be kept is not told as kept', () => {
  const data = memory(), store = new NasStore(data); for (const name of ['y/a', 'y/b']) store.observe(film(name), 600000, HOUR, 'y', usb); store.erase(film('y/a'), 'home'); assert.deepEqual(titles(store.recent()), ['b']); assert.equal(store.progress(film('y/a')).at, 0); assert.equal(store.progress(film('y/b')).at, 600000);
  data.setItem = () => { throw new Error('full'); }; assert.equal(store.tick('private', at('y')), false); assert.deepEqual(titles(store.recent()), ['b']);
});
test('ticking a folder takes the ticks inside it along', () => {
  const store = new NasStore(memory()); store.tick('films', at('a/b')); store.tick('films', at('c')); store.tick('films', at('a')); assert.deepEqual(store.range('films').places.map(p => p.folder), ['c', 'a']); store.tick('films', at('a')); assert.deepEqual(store.range('films').places.map(p => p.folder), ['c']);
});
test('the PIN is kept as a hash, and guessing has to wait, also after a restart', () => {
  const data = memory(); let now = 1e12; const pin = new Pin(data, () => now); assert.ok(!pin.known); assert.ok(!pin.set('12a4')); assert.ok(pin.set('4826')); assert.ok(![...data.kept.values()].join().includes('4826')); assert.ok(pin.check('4826'));
  for (let i = 0; i < 5; i++) { assert.equal(pin.waitMs(), 0); assert.ok(!pin.check('0000')); } const later = new Pin(data, () => now); assert.equal(later.waitMs(), 60000); assert.ok(!later.check('4826'), 'not even the right one'); now += 60000; assert.ok(!later.check('0000')); assert.equal(later.waitMs(), 60000);
  now -= 1e9; assert.equal(later.waitMs(), 60000, 'a clock set back does not lock for days'); now += 1e9 + 60000; assert.ok(later.check('4826')); assert.ok(!later.check('0000')); assert.equal(later.waitMs(), 0);
});
test('a show stays out of closed folders at any depth, and takes one single video of a folder', async () => {
  const tree: Record<string, NasEntry[]> = { a: [{ kind: 'folder', id: 'a/x', title: 'x' }, { kind: 'folder', id: 'a/ok', title: 'ok' }, film('a/1')], 'a/x': [film('a/x/no')], 'a/ok': [film('a/ok/2'), { kind: 'folder', id: 'a/ok/z', title: 'z' }], 'a/ok/z': [film('a/ok/z/no')], b: [film('b/3'), film('b/4')] };
  for (const order of ['name', 'shuffle'] as const) { const read: string[] = [], walk = new PhotoWalk([at('a'), at('b', { film: film('b/4') })], async (_, folder) => { read.push(folder); return tree[folder]!; }, { order, wanted: () => true, closed: where => ['a/x', 'a/ok/z'].includes(where.folder) }); const seen = new Set<string>(); for (let i = 0; i < 6; i++) seen.add((await walk.next())!.entry.title); walk.stop(); assert.deepEqual([...seen].sort(), ['1', '2', '4']); assert.ok(!read.includes('a/x') && !read.includes('a/ok/z')); }
});
