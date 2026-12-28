import test from 'node:test';
import assert from 'node:assert/strict';
import type { NasServer, NasVideo } from '../../src/contracts/nas.ts';
import { parseNasDescription, parseNasServer } from '../../src/contracts/nas.ts';
import { MAX_LISTS, NasStore } from '../../src/platform/nas-store.ts';
import { Presence } from '../../src/platform/presence.ts';
const nas: NasServer = { base: 'http://192.168.1.20:8200', control: 'http://192.168.1.20:8200/ctl', name: 'NAS', id: 'uuid:a-1' }, pc: NasServer = { base: 'smb://192.168.1.2', control: 'smb://192.168.1.2', name: 'PC' }, usb: NasServer = { base: 'usb://sda1', control: 'usb://sda1', name: 'USB' };
const memory = () => { const kept = new Map<string, string>(); return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }; };

test('a device is asked once for everybody, and again only when the answer is old', async () => {
  let now = 0, asked = 0, there = false; const presence = new Presence(async () => { asked++; return there; }, () => now);
  assert.equal(presence.away(nas), false); assert.deepEqual(await Promise.all([presence.here(nas), presence.here(nas)]), [false, false]); assert.equal(asked, 1); assert.equal(presence.away(nas), true);
  there = true; now = 19000; assert.equal(await presence.here(nas), false); assert.equal(await presence.here(nas, 0), true); assert.equal(presence.away(nas), false); assert.equal(asked, 2);
  there = false; now = 38000; presence.heard(nas); now = 57000; assert.equal(await presence.here(nas), true); assert.equal(asked, 2); now = 59000; assert.equal(await presence.here(nas), false); assert.equal(await presence.here(usb), true); assert.equal(asked, 3);
});
test('what a device sends while it is asked counts more than no answer', async () => {
  let answer = (_there: boolean) => {}; const presence = new Presence(() => new Promise(done => { answer = done; })), asking = presence.here(nas); presence.heard(nas); answer(false); assert.equal(await asking, true); assert.equal(presence.away(nas), false);
});
test('a media server tells its own number, and only a plain one is kept', () => {
  const xml = (udn: string) => `<root><device><friendlyName>NAS</friendlyName><UDN>${udn}</UDN><service><serviceType>urn:schemas-upnp-org:service:ContentDirectory:1</serviceType><controlURL>/ctl</controlURL></service></device></root>`;
  assert.deepEqual(parseNasDescription(xml('uuid:a-1'), nas.base), nas); assert.equal(parseNasDescription(xml('no &lt;b&gt;'), nas.base).id, undefined); assert.equal(parseNasServer({ ...pc, id: 'x' }).id, undefined);
});
test('a new address takes everything along: sets, playlists, private folders and what was watched', () => {
  const store = new NasStore(memory()), to: NasServer = { ...nas, base: 'http://192.168.1.9:8200', control: 'http://192.168.1.9:8200/ctl' }, film: NasVideo = { kind: 'video', id: '7', title: 'a', url: 'http://192.168.1.20:8200/7.mp4', durationMs: 3600000, resolution: '', format: 'MP4', picture: 'http://192.168.1.20:8200/7.jpg', date: '' };
  store.remember({ ...nas, id: 'uuid:old' }, pc); store.learn(nas); assert.equal(store.devices()[0]!.id, 'uuid:a-1'); const list = store.addList('L')!; store.tick(list, { device: nas, folder: '2', title: 'x', film }); store.tick('private', { device: nas, folder: '9', title: 'p' }); store.tick('photos', { device: pc, folder: 's/p', title: 'q' }); store.observe(film, 700000, 3600000, '2', nas);
  store.move(nas, to); assert.deepEqual(store.devices(), [to, pc]); assert.equal(store.range(list).name, 'L'); assert.equal(store.range(list).places[0]!.film!.url, 'http://192.168.1.9:8200/7.mp4'); assert.ok(store.hidden({ device: { ...to, name: 'other' }, folder: '9' })); assert.equal(store.range('photos').places[0]!.device.base, pc.base); assert.equal(store.recent()[0]!.video.picture, 'http://192.168.1.9:8200/7.jpg'); assert.equal(store.progress(film).at, 700000);
  store.remember(nas); store.move(nas, to); assert.deepEqual(store.devices(), [to, pc], 'added by hand before: once is enough');
});
test('cards keep the viewer’s order; a new playlist comes last, a deleted one leaves nothing', () => {
  const storage = memory(), store = new NasStore(storage), a = store.addList('A')!, b = store.addList('B')!; assert.deepEqual(store.cards(), ['photos', 'videos', 'films', a, b]); store.placeCard(b); store.placeCard('photos', 'films'); store.showCard('videos', false); assert.deepEqual(store.cards(), [b, 'videos', 'films', 'photos', a]); assert.equal(store.shown('videos'), false);
  store.showCard(b, false); store.dropList(b); assert.deepEqual(store.cards(), ['videos', 'films', 'photos', a]); assert.equal(store.addList('C'), b); assert.deepEqual(store.range(b), { places: [], order: 'name', name: 'C' }); assert.equal(store.shown(b), true); assert.equal(store.cards().at(-1), b);
  for (let i = store.lists().length; i < MAX_LISTS; i++) assert.ok(store.addList('x')); assert.equal(store.addList('x'), undefined); storage.kept.set('filmsofa.cards.v1', '{"order":[1,"list-99","films"],"hidden":7}'); assert.equal(store.cards()[0], 'films'); assert.equal(store.shown('films'), true);
});
