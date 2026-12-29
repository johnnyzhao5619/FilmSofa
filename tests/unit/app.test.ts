import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MODAL_LIMIT, NavigationStack, PAGE_LIMIT } from '../../src/app/navigation.ts';
import { usbServer } from '../../src/contracts/nas.ts';
import { parsePageRoute } from '../../src/contracts/navigation.ts';
import { NasStore } from '../../src/platform/nas-store.ts';
import { LANGUAGES, dated, languageName, t, useLanguage, WORD_LIST } from '../../src/ui/words.ts';
test('every text exists in both languages, asks for the same values and names no technology', () => {
  for (const [name, en] of Object.entries(WORD_LIST.en)) {
    const zh = WORD_LIST.zh[name as keyof typeof WORD_LIST.zh];
    const holes = (text: string) => [...new Set(text.match(/\{\d\}/g) ?? [])].sort().join(); assert.ok(zh.trim() && en.trim(), name); assert.equal(holes(zh), holes(en.split('|').at(-1)!), name); assert.match(zh, /[\u4e00-\u9fff]/, name); assert.doesNotMatch(en, /[\u4e00-\u9fff]/, name);
    assert.doesNotMatch(zh + en, /DLNA|SMB|UPnP|\bIP\b|MKV|DTS|AC-?3|编码|解码|codec|端口|协议/i, name);
  }
});
test('Spanish, French, Japanese and Korean say everything, ask for the same values and are really written in that language', () => {
  const holes = (text: string) => [...new Set(text.match(/\{\d\}/g) ?? [])].sort().join(), latin = /^[^\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+$/, script = { es: latin, fr: latin, ja: /[\u3040-\u30ff\u4e00-\u9fff]|\{/, ko: /[\uac00-\ud7af]|\{/ };
  for (const language of ['es', 'fr', 'ja', 'ko'] as const) { assert.deepEqual(Object.keys(WORD_LIST[language]), Object.keys(WORD_LIST.en)); for (const [name, text] of Object.entries(WORD_LIST[language])) { const en = WORD_LIST.en[name as keyof typeof WORD_LIST.en]; for (const part of text.split('|')) assert.equal(holes(part), holes(en.split('|').at(-1)!), `${language} ${name}`); assert.match(text, script[language], `${language} ${name}`); assert.doesNotMatch(text, /DLNA|SMB|UPnP|\bIP\b|MKV|DTS|codec| [;?!]/i, `${language} ${name}`); } }
  assert.deepEqual(LANGUAGES.map(([, name]) => name), ['简体中文', 'English', 'Español', 'Français', '日本語', '한국어']);
  for (const [name, text] of Object.entries(WORD_LIST.es)) assert.equal(text.match(/¿/g)?.length, text.match(/\?/g)?.length, name);
  const data = new Map<string, string>(), store = new NasStore({ getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: k => { data.delete(k); } }); for (const [language] of LANGUAGES) { store.keepView({ language }); assert.equal(store.view().language, language); }
});
test('the texts follow the TV unless the viewer chose, and count in English', () => {
  assert.equal(useLanguage('auto', 'zh-HK'), 'zh-CN'); assert.equal(t('videos', 1), '1 个视频'); assert.equal(languageName('jpn'), '日语');
  assert.equal(useLanguage('auto', 'de-DE'), 'en'); assert.deepEqual([t('videos', 1), t('videos', 2), t('back')], ['1 video', '2 videos', 'Back']); assert.equal(languageName('xx-bad-'), ''); assert.equal(useLanguage('en', 'zh-CN'), 'en'); assert.equal(useLanguage('zh', 'en-US'), 'zh-CN');
  assert.equal(useLanguage('auto', 'fr-CA'), 'fr'); assert.deepEqual([t('videos', 0), t('videos', 1), t('videos', 2)], ['0 vidéo', '1 vidéo', '2 vidéos']); assert.equal(dated(new Date(2024, 4, 3), { year: 'numeric', month: 'long', day: 'numeric' }), '3 mai 2024');
  assert.equal(useLanguage('auto', 'es-MX'), 'es'); assert.deepEqual([t('videos', 0), t('videos', 1), t('videos', 2), t('back')], ['0 videos', '1 video', '2 videos', 'Volver']); assert.equal(languageName('eng'), 'inglés');
  assert.equal(useLanguage('auto', 'ja-JP'), 'ja'); assert.equal(t('videos', 1), '動画 1 本'); assert.equal(useLanguage('auto', 'ko-KR'), 'ko'); assert.equal(t('back'), '뒤로'); assert.equal(languageName('fre'), '프랑스어'); useLanguage('zh', '');
});
test('a 2022 TV, whose browser knows only the newer code of a language, still names the older one that films carry', () => {
  const Real = Intl.DisplayNames, intl = Intl as { DisplayNames: typeof Real }, older = 'alb arm baq bur chi cze dut fre geo ger gre ice mac mao may per rum slo tib wel'.split(' '); useLanguage('en', 'en-US');
  intl.DisplayNames = class extends Real { override of(code: string) { return older.includes(code.toLowerCase()) ? code : super.of(code); } } as typeof Real;
  try { assert.deepEqual(['chi', 'FRE', 'ger', 'zho', 'zh', 'eng'].map(languageName), ['Chinese', 'French', 'German', 'Chinese', 'Chinese', 'English']); assert.deepEqual(older.filter(code => !languageName(code)), []); } finally { intl.DisplayNames = Real; }
});
test('Back leaves dialogs first, then one folder at a time with its place, and very deep folders still lead home', () => {
  const stack = new NavigationStack(), device = usbServer('removable_sda1'), files = (folder: string) => ({ page: 'files', device, folder, title: folder }) as const, place = (focusId: string) => ({ focusId, scrollTop: 7 });
  stack.push(files('a'), place('device-1')); stack.push(files('a/b'), place('file-3')); stack.openModal('player', place('file-9')); assert.throws(() => stack.push({ page: 'settings' }, place('x'))); assert.throws(() => stack.openModal('player', place('x')));
  assert.deepEqual(stack.back(), { kind: 'modal', id: 'player', anchor: place('file-9') }); assert.deepEqual(stack.back(), { kind: 'page', entry: { route: files('a'), anchor: place('file-3') } }); stack.back(); assert.deepEqual(stack.current, { route: { page: 'home' }, anchor: place('device-1') }); assert.equal(stack.back().kind, 'root');
  for (let i = 0; i < PAGE_LIMIT + 10; i++) stack.push(files(`f${i}`), place('x')); assert.equal(stack.depth, PAGE_LIMIT); while (stack.depth > 1) stack.back(); assert.equal(stack.current.route.page, 'home');
  for (let i = 0; i < MODAL_LIMIT; i++) stack.openModal(`m${i}`, place('x')); assert.throws(() => stack.openModal('more', place('x'))); assert.throws(() => stack.push({ page: 'files', device: { ...device, base: 'usb://../x' }, folder: '', title: '' }, place('x')));
});
test('the app connects to the home network, and on the internet only to the unlock service that index.html names', async () => {
  const page = await readFile(new URL('../../app/index.html', import.meta.url), 'utf8'), named = (name: string) => new RegExp(`<meta name="${name}" content="([^"]*)">`).exec(page)![1]!, service = named('unlock-service');
  assert.match(service, /^(https:\/\/[a-z0-9.-]+)?$/); assert.equal(!!service, !!named('unlock-key')); assert.deepEqual(/connect-src ([^;]*);/.exec(page)![1]!.split(' '), ["'self'", 'http://*:8200', 'http://*:9000', ...(service ? [service] : [])]);
});
test('the page for paying has two looks and nothing else', () => { assert.deepEqual(parsePageRoute({ page: 'full' }), { page: 'full' }); assert.deepEqual(parsePageRoute({ page: 'full', restore: true }), { page: 'full', restore: true }); assert.deepEqual(parsePageRoute({ page: 'full', restore: 'x' as unknown as boolean }), { page: 'full' }); });
