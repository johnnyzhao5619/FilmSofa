import test from 'node:test';
import assert from 'node:assert/strict';
import { MODAL_LIMIT, NavigationStack, PAGE_LIMIT } from '../../src/app/navigation.ts';
import { usbServer } from '../../src/contracts/nas.ts';
import { languageName, t, useLanguage, WORD_LIST } from '../../src/ui/words.ts';
test('every text exists in both languages, asks for the same values and names no technology', () => {
  for (const [name, [zh, en]] of Object.entries(WORD_LIST)) {
    const holes = (text: string) => [...new Set(text.match(/\{\d\}/g) ?? [])].sort().join(); assert.ok(zh.trim() && en.trim(), name); assert.equal(holes(zh), holes(en.split('|').at(-1)!), name); assert.match(zh, /[\u4e00-\u9fff]/, name); assert.doesNotMatch(en, /[\u4e00-\u9fff]/, name);
    assert.doesNotMatch(zh + en, /DLNA|SMB|UPnP|\bIP\b|MKV|DTS|AC-?3|编码|解码|codec|端口|协议/i, name);
  }
});
test('the texts follow the TV unless the viewer chose, and count in English', () => {
  assert.equal(useLanguage('auto', 'zh-HK'), 'zh-CN'); assert.equal(t('videos', 1), '1 个视频'); assert.equal(languageName('jpn'), '日语');
  assert.equal(useLanguage('auto', 'de-DE'), 'en'); assert.deepEqual([t('videos', 1), t('videos', 2), t('back')], ['1 video', '2 videos', 'Back']); assert.equal(languageName('xx-bad-'), ''); assert.equal(useLanguage('en', 'zh-CN'), 'en'); assert.equal(useLanguage('zh', 'en-US'), 'zh-CN');
});
test('Back leaves dialogs first, then one folder at a time with its place, and very deep folders still lead home', () => {
  const stack = new NavigationStack(), device = usbServer('removable_sda1'), files = (folder: string) => ({ page: 'files', device, folder, title: folder }) as const, place = (focusId: string) => ({ focusId, scrollTop: 7 });
  stack.push(files('a'), place('device-1')); stack.push(files('a/b'), place('file-3')); stack.openModal('player', place('file-9')); assert.throws(() => stack.push({ page: 'settings' }, place('x'))); assert.throws(() => stack.openModal('player', place('x')));
  assert.deepEqual(stack.back(), { kind: 'modal', id: 'player', anchor: place('file-9') }); assert.deepEqual(stack.back(), { kind: 'page', entry: { route: files('a'), anchor: place('file-3') } }); stack.back(); assert.deepEqual(stack.current, { route: { page: 'home' }, anchor: place('device-1') }); assert.equal(stack.back().kind, 'root');
  for (let i = 0; i < PAGE_LIMIT + 10; i++) stack.push(files(`f${i}`), place('x')); assert.equal(stack.depth, PAGE_LIMIT); while (stack.depth > 1) stack.back(); assert.equal(stack.current.route.page, 'home');
  for (let i = 0; i < MODAL_LIMIT; i++) stack.openModal(`m${i}`, place('x')); assert.throws(() => stack.openModal('more', place('x'))); assert.throws(() => stack.push({ page: 'files', device: { ...device, base: 'usb://../x' }, folder: '', title: '' }, place('x')));
});
