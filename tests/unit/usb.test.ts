import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { Usb, usb, type FilesystemApi } from '../../src/platform/usb.ts';
import { NasShare, ShareLogins } from '../../src/platform/nas-share.ts';
import { besideSubtitles, listNas } from '../../src/platform/nas-client.ts';
import { sharePath, usbServer, type NasVideo } from '../../src/contracts/nas.ts';
type Tree = { [name: string]: Tree | Uint8Array };
const FILM = Uint8Array.from({ length: 700000 }, (_, i) => i * 7 & 255), SRT = new TextEncoder().encode('1\n00:00:01,000 --> 00:00:02,000\nhello\n');
const tree: Tree = { removable_sda1: { Films: { '100% #1.mkv': FILM, '100% #1.en.srt': SRT, '100% #10.mkv': FILM, 'note.txt': SRT }, 'clip.mp4': FILM, 'System Volume Information': {}, '.Trash': {}, $RECYCLE: {} } };
/** The TV's file system as Samsung describes it, with a log of what is still open. */
function fake(plugged = true) {
  const at = (path: string) => { let node: Tree | Uint8Array | undefined = tree; for (const part of path.split('/')) node = node instanceof Uint8Array ? undefined : node?.[part]; if (!node || !plugged) throw new Error('NotFoundError'); return node; }, log = { open: 0 };
  const api: FilesystemApi = {
    listStorages: done => done([{ label: 'internal0', type: 'INTERNAL', state: 'MOUNTED' }, { label: 'removable_sda1', type: 'EXTERNAL', state: plugged ? 'MOUNTED' : 'REMOVED' }, { label: 'bad/label', type: 'EXTERNAL', state: 'MOUNTED' }]),
    listDirectory(path, done, failed) { let names: string[]; try { names = Object.keys(at(path)); } catch { failed(); return; } done(names); },
    isDirectory: path => !(at(path) instanceof Uint8Array), toURI: path => 'file:///opt/media/USBDriveA1' + path.slice('removable_sda1'.length),
    openFile(path) { const bytes = at(path) as Uint8Array; let place = 0; log.open++; return { seek(offset, whence) { return place = whence === 'END' ? bytes.length : offset; }, readData: size => bytes.slice(place, place += size), readDataNonBlocking(done, _failed, size) { const from = place; setTimeout(() => done(bytes.slice(from, from + Math.min(size, 65536))), 1); place += size; }, close() { log.open--; } }; },
  };
  return { api, log, unplug() { plugged = false; } };
}
test('a drive lists its folders and videos, keeps the system’s own out and knows the subtitle files beside a video', async () => {
  const { api } = fake(), usb = new Usb(api), drives = await usb.drives(); assert.deepEqual(drives.map(d => d.base), ['usb://removable_sda1']);
  assert.deepEqual((await usb.list(drives[0]!, '')).map(e => [e.kind, e.id]), [['folder', 'Films'], ['video', 'clip.mp4']]);
  const films = await usb.list(drives[0]!, 'Films') as NasVideo[]; assert.deepEqual(films.map(f => f.title), ['100% #1', '100% #10']); assert.deepEqual([films[0]!.beside?.map(b => b.name), films[1]!.beside], [['en'], undefined]);
  assert.equal(sharePath(films[0]!.url), 'Films/100% #1.mkv'); assert.equal(usb.path(films[0]!.url), '/opt/media/USBDriveA1/Films/100% #1.mkv');
  assert.deepEqual(await new Usb(undefined).drives(), []);
});
test('pieces of a file come whole and in order from one open file, and the file is closed', async () => {
  const { api, log } = fake(), usb = new Usb(api), url = 'usb://removable_sda1/clip.mp4';
  const [a, b, end] = await Promise.all([usb.read(url, 10, 200000), usb.read(url, 5, 5), usb.read(url, 699990, 100)]); assert.deepEqual([Buffer.compare(a, FILM.subarray(10, 200010)), Buffer.compare(b, FILM.subarray(5, 10)), end.length, log.open], [0, 0, 10, 1]);
  usb.release(); await new Promise(r => setTimeout(r, 5)); assert.equal(log.open, 0); await assert.rejects(usb.read('usb://removable_sda1/none.mkv', 0, 10), { code: 'network' });
});
test('a drive that was pulled out is not listed and its folders and files say so', async () => {
  const drive = fake(), usb = new Usb(drive.api), server = usbServer('removable_sda1'); drive.unplug(); assert.deepEqual(await usb.drives(), []); await assert.rejects(usb.list(server, 'Films'), { code: 'network' }); await assert.rejects(usb.read('usb://removable_sda1/clip.mp4', 0, 10), { code: 'network' });
});
test('the worker reads a USB file through the page, and closes it there', async () => {
  const { api, log } = fake(); (globalThis as { tizen?: unknown }).tizen = { filesystem: api }; const signal = new AbortController().signal;
  const made = await build({ entryPoints: ['src/platform/nas-share-worker.ts'], bundle: true, write: false, format: 'iife', platform: 'neutral', plugins: [{ name: 'sockets', setup(b) { b.onResolve({ filter: /share-sockets\.ts$/ }, () => ({ path: 'sockets', namespace: 'test' })); b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export const shareSockets = () => ({ connect: async () => { throw new Error(); }, listen: () => () => {} });' })); } }] });
  const page = { onmessage: undefined as ((e: { data: unknown }) => void) | undefined, terminate() {}, postMessage: (data: unknown) => { const copy = structuredClone(data); setImmediate(() => (inside.onmessage as (e: { data: unknown }) => void)({ data: copy })); } };
  const inside: Record<string, unknown> = { postMessage: (data: unknown) => { const copy = structuredClone(data); setImmediate(() => page.onmessage?.({ data: copy })); } }; new Function('self', 'postMessage', made.outputFiles[0]!.text)(inside, inside.postMessage);
  const share = new NasShare(() => page as unknown as Worker, new ShareLogins(undefined)), url = 'usb://removable_sda1/Films/100%25%20%231.mkv';
  assert.equal(Buffer.compare(await share.head(url, signal), FILM.subarray(0, 262144)), 0); await new Promise(r => setTimeout(r, 20)); assert.equal(log.open, 0);
  assert.match(await share.play(url, signal), /^http:\/\/127\.0\.0\.1:4034\d\/[a-f0-9]{32}\/video\.mkv$/); await share.stop(); await new Promise(r => setTimeout(r, 20)); assert.equal(log.open, 0);
  await assert.rejects(share.head('usb://removable_sda1/none.mkv', signal), { code: 'network' });
  const films = await listNas(usbServer('removable_sda1'), 'Films', signal) as NasVideo[], [text] = await besideSubtitles(films[0]!, signal); assert.equal(text?.track.language, 'en');
});
test('the subtitle file beside a film is read with a file of its own, and the film stays open', async () => {
  const { api, log } = fake(); let opened = 0; const counted: FilesystemApi = { ...api, openFile: (path, mode) => { if (path.endsWith('.mkv')) opened++; return api.openFile(path, mode); } }; const before = usb(); before.release(); (before as unknown as { api: FilesystemApi }).api = counted;
  const url = 'usb://removable_sda1/Films/100%25%20%231.mkv', video = { url, beside: [{ url: url.replace('.mkv', '.en.srt'), name: 'en' }] } as NasVideo, piece = (at: number) => usb().read(url, at, 200000), [one, beside, two] = await Promise.all([piece(0), besideSubtitles(video, new AbortController().signal), piece(200000)]);
  assert.deepEqual([Buffer.compare(one, FILM.subarray(0, 200000)), Buffer.compare(two, FILM.subarray(200000, 400000)), beside.length, opened, log.open], [0, 0, 1, 1, 1]); usb().release(); await new Promise(r => setTimeout(r, 5)); assert.equal(log.open, 0);
});
