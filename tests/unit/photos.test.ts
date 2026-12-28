import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNasListing, parseShareEntries, sortNasEntries, usbServer, type NasEntry, type NasServer } from '../../src/contracts/nas.ts';
import { readFileSync } from 'node:fs';
import { heicFile } from '../../src/media/heic.ts';
import { cameraFacts, photoFacts, scaleTo, uprightBy } from '../../src/media/photo.ts';
import { PhotoWalk, type WalkChoice } from '../../src/media/photo-walk.ts';
import { photoBytes } from '../../src/platform/nas-client.ts';
import { NasStore } from '../../src/platform/nas-store.ts';
import { photo } from '../photo-sample.ts';
const drive = usbServer('removable_sda1'), files = (...names: string[]) => names.map(name => ({ name, folder: !name.includes('.') }));
test('photos are listed after folders and videos; posters stay out only beside films', () => {
  const read = (folder: string, ...names: string[]) => sortNasEntries(parseShareEntries(files(...names), drive.base, folder)).map(e => `${e.kind} ${e.title}`);
  assert.deepEqual(read('Trip', 'b.HEIC', 'IMG_10.jpg', 'IMG_2.JPEG', 'raw.dng', 'Day 1', 'clip.mp4', 'c.webp'), ['folder Day 1', 'video clip', 'photo b', 'photo c', 'photo IMG_2', 'photo IMG_10']);
  assert.deepEqual(read('Film', 'Film.mkv', 'poster.jpg', 'Film-fanart1.jpg', 'folder.jpg', 'Our visit.jpg'), ['video Film', 'photo Our visit']); assert.deepEqual(read('Show', 'tvshow.nfo', 'poster.jpg', 'Season 1'), ['folder Season 1']);
  assert.deepEqual(read('Mine', 'poster.jpg', 'beach_landscape.jpg'), ['photo beach_landscape', 'photo poster']); assert.deepEqual(read('', 'a.png'), ['photo a']);
  assert.deepEqual(parseShareEntries(files('a.png'), 'smb://192.168.1.30', ''), []);
});
test('a media server tells the photo and its small copy; the cover of a song is no photo', () => {
  const base = 'http://192.168.1.20:8200', res = (type: string, path: string, size = '') => `&lt;res ${size && `resolution="${size}" `}protocolInfo="http-get:*:${type}"&gt;${base}${path}&lt;/res&gt;`, item = (id: string, title: string, ...all: string[]) => `&lt;item id="${id}"&gt;&lt;dc:title&gt;${title}&lt;/dc:title&gt;&lt;dc:date&gt;2024-05-03&lt;/dc:date&gt;${all.join('')}&lt;/item&gt;`;
  const { entries } = parseNasListing(`<Result>${item('1', 'Beach', res('image/jpeg:DLNA.ORG_PN=JPEG_TN', '/t.jpg', '160x120'), res('image/jpeg:DLNA.ORG_PN=JPEG_MED', '/m.jpg', '1024x768'), res('image/jpeg:*', '/o.jpg', '4000x3000'))}${item('2', 'Song', res('audio/mpeg:*', '/s.mp3'), res('image/jpeg:*', '/c.jpg'))}${item('3', 'Film', res('image/jpeg:DLNA.ORG_PN=JPEG_TN', '/f.jpg'), res('video/mp4:*', '/f.mp4'))}${item('4', 'Bad', res('image/jpeg:*', '/x.jpg').replace('192.168.1.20', '8.8.8.8'))}</Result><NumberReturned>4</NumberReturned><TotalMatches>4</TotalMatches>`, base);
  assert.deepEqual(entries.map(e => e.kind === 'folder' ? [] : [e.kind, e.title, e.url, e.picture]), [['photo', 'Beach', `${base}/o.jpg`, `${base}/t.jpg`], ['video', 'Film', `${base}/f.mp4`, `${base}/f.jpg`]]);
});
test('a camera’s facts are read, and a cut or broken file only tells less', () => {
  const whole = Uint8Array.from(photo(6, '2024:05:03 18:20:00', true)), facts = photoFacts(whole); assert.equal(facts.turn, 6); assert.equal(facts.taken?.getTime(), new Date(2024, 4, 3, 18, 20).getTime()); assert.deepEqual([facts.small?.[0], facts.small?.[1]], [0xff, 0xd8]);
  assert.equal(photoFacts(Uint8Array.from(photo(1, '0000:00:00 00:00:00'))).taken, undefined); assert.deepEqual(photoFacts(new Uint8Array(0)), { turn: 1 }); assert.deepEqual(photoFacts(new TextEncoder().encode('not a photo at all')), { turn: 1 });
  for (let length = 0; length < whole.length; length += 3) photoFacts(whole.subarray(0, length)); for (let i = 0; i < 120; i++) { const bent = whole.slice(); bent[i] = 255; photoFacts(bent); }
  assert.deepEqual([1, 3, 6, 8].map(uprightBy).map(u => u.quarters), [0, 2, 1, 3]); assert.deepEqual([2, 4, 5, 7].map(uprightBy).every(u => u.mirror), true); assert.equal(scaleTo(4000, 3000, 1920, 1080, false), .36); assert.equal(scaleTo(4000, 3000, 1920, 1080, true), .48);
});
test('a HEIC photo comes apart into its tiles, how it lies, its small copy and its facts; a cut or bent file only gives less', () => {
  const read = (name: string) => new Uint8Array(readFileSync(new URL(`../samples/${name}.heic`, import.meta.url))), whole = read('held'), file = heicFile(whole)!, { setup, tiles, ...picture } = file.picture!;
  assert.deepEqual(picture, { codec: 'hvc1.3.e.L90.B0', tileWidth: 512, tileHeight: 512, columns: 3, width: 1100, height: 700, ...uprightBy(6), colour: { matrix: 6, full: true, p3: false } }); assert.equal(setup[0], 1); assert.equal(tiles.length, 6); for (const tile of tiles) assert.equal(new DataView(tile.buffer, tile.byteOffset).getUint32(0) + 4 <= tile.length, true);
  assert.deepEqual([file.small?.width, file.small?.height, file.small?.quarters, file.small?.tiles.length], [320, 204, 1, 1]); assert.equal(cameraFacts(file.facts!).taken?.getTime(), new Date(2024, 4, 3, 18, 20).getTime());
  const turned = heicFile(read('mirrored'))!.picture!; assert.deepEqual({ quarters: turned.quarters, mirror: turned.mirror }, uprightBy(5));
  assert.equal(heicFile(Uint8Array.from(photo())), undefined); assert.equal(heicFile(new Uint8Array(0)), undefined); assert.equal(heicFile(whole.subarray(0, whole.length - 1))?.picture?.tiles.length ?? 6, 6);
  for (let length = 0; length < whole.length; length += 7) heicFile(whole.subarray(0, length)); for (let i = 0; i < 1800; i++) for (const value of [0, 255]) { const bent = whole.slice(); bent[i] = value; heicFile(bent); }
});
type Tree = Record<string, string[]>;
const TREE: Tree = { A: ['A/x', '1.jpg', '2.jpg', '3.jpg'], 'A/x': ['4.jpg', '5.jpg'], B: ['6.jpg', '7.mp4', '8.heic'] };
const list = (tree: Tree) => async (_device: NasServer, folder: string): Promise<NasEntry[]> => { if (!tree[folder]) throw new Error('gone'); return tree[folder].map((name): NasEntry => name.includes('.') ? { kind: name.endsWith('mp4') ? 'video' : 'photo', id: `${folder}/${name}`, title: name.split('.')[0]!, url: '', format: name.split('.')[1]!.toUpperCase(), picture: '', date: '', durationMs: 0, resolution: '' } as NasEntry : { kind: 'folder', id: name, title: name }); };
const walk = (choice: Partial<WalkChoice>, tree = TREE, places = ['A', 'B']) => new PhotoWalk(places.map(folder => ({ device: drive, folder, title: folder })), list(tree), { order: 'shuffle', wanted: e => e.kind === 'photo' && e.format === 'JPG', ...choice });
const take = async (from: PhotoWalk, count: number) => { const all: string[] = []; for (let i = 0; i < count; i++) all.push((await from.next())?.entry.title ?? '-'); return all; };
test('the frame shows everything in every folder once before it repeats, and never the same photo twice in a row', async () => {
  for (let round = 0; round < 30; round++) { const all = await take(walk({}), 25); assert.deepEqual([...all.slice(0, 6)].sort(), ['1', '2', '3', '4', '5', '6']); all.forEach((title, i) => { if (i) assert.notEqual(title, all[i - 1]); }); for (let i = 6; i + 5 <= 25; i += 5) assert.equal(new Set(all.slice(i, i + 5)).size, 5); }
  const firsts = new Set<string>(); for (let i = 0; i < 80; i++) firsts.add((await take(walk({}), 1))[0]!); assert.ok(firsts.size > 3);
});
test('by name goes folder after folder and round again; random folders keep their inner order', async () => {
  assert.deepEqual(await take(walk({ order: 'name' }), 8), ['1', '2', '3', '4', '5', '6', '1', '2']);
  const seen = new Set<string>(); for (let i = 0; i < 60; i++) { const all = (await take(walk({ order: 'albums' }), 6)).join(''); assert.match(all, /123/); assert.match(all, /45/); seen.add(all); } assert.ok(seen.size > 2);
  assert.deepEqual((await take(walk({ wanted: e => e.kind === 'video' || e.format === 'HEIC' }), 2)).sort(), ['7', '8']);
});
test('a video is opened in peace: the walk reads on only when it plays, or when the next one is asked for', async () => {
  const folder = (n: number) => ({ kind: 'folder' as const, id: `f${n}`, title: `f${n}` }), film = (n: number) => ({ kind: 'video' as const, id: `v${n}`, title: `v${n}`, url: `usb://d/v${n}`, durationMs: 0, resolution: '', format: 'MP4', picture: '', date: '' });
  let reads = 0; const all = new PhotoWalk([{ device: drive, folder: '', title: '' }], async (_, id) => { reads++; return id ? [film(Number(id.slice(1)))] : Array.from({ length: 9 }, (_, n) => folder(n)); }, { order: 'shuffle', wanted: () => true, waits: true }), calm = () => new Promise(done => setTimeout(done, 5));
  const seen = [(await all.next())!.entry.id]; await calm(); assert.equal(reads, 2); seen.push((await all.next())!.entry.id); await calm(); assert.equal(reads, 3, 'only as far as the next one'); all.go(); await calm(); assert.equal(reads, 10);
  while (seen.length < 9) seen.push((await all.next())!.entry.id); assert.equal(new Set(seen).size, 9);
});
test('an unreadable folder does not stop the others; with nothing at all it says why, and looks again when asked', async () => {
  for (const order of ['shuffle', 'name'] as const) {
    assert.deepEqual((await take(walk({ order }, { B: TREE.B! }), 1)), ['6']); const tree: Tree = {}, lost = walk({ order }, tree); assert.equal(await lost.next(), undefined); assert.match(String(lost.failure), /gone/); tree.A = ['1.jpg']; assert.deepEqual(await take(lost, 3), ['1', '1', '1']);
    assert.equal(await walk({ order, wanted: () => false }).next(), undefined); const same = walk({ order }, TREE, ['A', 'A/x', 'A']); assert.equal(new Set(await take(same, 5)).size, 5);
  }
  const stopped = walk({}); stopped.stop(); assert.equal(await stopped.next(), undefined);
});
test('a photo on a drive is read whole, its start alone, and its file is closed', async () => {
  const bytes = Uint8Array.from({ length: 9000000 }, (_, i) => i * 7 & 255); let open = 0, largest = 0;
  (globalThis as { tizen?: unknown }).tizen = { filesystem: { openFile: () => { let at = 0; open++; return { seek: (n: number, whence: string) => at = whence === 'END' ? bytes.length : n, readData: (n: number) => { largest = Math.max(largest, n); return bytes.slice(at, at += n); }, close() { open--; } }; } } };
  const { signal } = new AbortController(), url = 'usb://removable_sda1/a.jpg'; assert.equal(Buffer.compare(await photoBytes(url, signal), bytes), 0); assert.equal((await photoBytes(url, signal, true)).length, 131072); await new Promise(r => setTimeout(r, 5)); assert.equal(open, 0); assert.ok(largest <= 4194304);
  await assert.rejects(photoBytes(url, AbortSignal.abort()), { code: 'cancelled' }); await assert.rejects(photoBytes('http://8.8.8.8:8200/a.jpg', signal));
});
test('the frame’s choices are kept, checked when read, and lose a device that was removed', () => {
  const kept = new Map<string, string>(), store = new NasStore({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); }, removeItem: k => { kept.delete(k); } }); assert.deepEqual(store.frame(), { places: [], kinds: 'photos', order: 'shuffle', seconds: 10, fill: false, words: 'both' });
  const place = { device: drive, folder: 'Trip', title: 'Trip' }; store.keepFrame({ places: [place], seconds: 60 }); store.keepFrame({ order: 'albums' }); assert.deepEqual([store.frame().places, store.frame().seconds, store.frame().order], [[place], 60, 'albums']);
  store.forget(drive); assert.deepEqual(store.frame().places, []); kept.set('filmsofa.frame.v1', JSON.stringify({ places: [{ device: { base: 'http://8.8.8.8:8200', control: '', name: 'x' }, folder: '', title: '' }, 5], seconds: 7, order: 'x' })); assert.deepEqual([store.frame().places, store.frame().seconds, store.frame().order], [[], 10, 'shuffle']);
});
