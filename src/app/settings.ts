import type { NasResume } from '../platform/nas-store.ts';
import { button, el, wire } from '../ui/dom.ts';
import { LANGUAGES, t, type Word } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { forget, kindOf, type App } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
const RESUME: readonly (readonly [NasResume, Word])[] = [['continue', 'resumeContinue'], ['ask', 'resumeAskFirst'], ['start', 'resumeAlways'], ['off', 'resumeOff']];
export function settingsPage(_owner: ResourceOwner, app: App, languageChanged: () => void): HTMLElement {
  const { shell, store } = app, node = el('section', 'page'), rows = el('div', 'rows');
  const languages = [['auto', t('languageAuto')], ...LANGUAGES] as const;
  const row = (id: string, name: string, value: () => string, open: (redraw: () => void) => void) => {
    const note = el('span', 'row-note'), b = button(id, '', () => open(draw)), draw = () => { note.textContent = value(); b.setAttribute('aria-label', [name, value()].filter(Boolean).join(', ')); }; b.className = 'row'; b.append(el('span', 'row-name', name), note); draw(); rows.append(b);
  };
  row('settings-language', t('language'), () => languages.find(([value]) => value === store.view().language)![1], () => {
    const now = languages.findIndex(([value]) => value === store.view().language); choose(shell, 'language', t('language'), '', languages.map(([value, name]) => [name, () => { store.keepView({ language: value }); languageChanged(); void shell.navigate({ page: 'settings' }, true); }] as const), now, now);
  });
  row('settings-resume', t('resume'), () => t(RESUME.find(([value]) => value === store.view().resume)![1]), redraw => {
    const now = RESUME.findIndex(([value]) => value === store.view().resume); choose(shell, 'resume-mode', t('resume'), '', RESUME.map(([value, word]) => [t(word), () => { store.keepView({ resume: value }); redraw(); }] as const), now, now);
  });
  row('settings-kids', t('kids'), () => { const { length } = store.range('kids').places; return length ? t('chosen', length) : ''; }, () => { void shell.navigate({ page: 'frame', kind: 'kids' }); });
  row('settings-private', t('privateFolders'), () => '', () => { void shell.navigate({ page: 'private' }); });
  row('settings-clear', t('clear'), () => '', () => choose(shell, 'clear', t('clear'), t('clearNote'), [[t('cancel'), () => {}], [t('clearYes'), () => { store.clearRecords('home', 'kids'); app.say(t('cleared')); }]]));
  row('settings-devices', t('manage'), () => String(store.devices().length || ''), redraw => {
    const devices = store.devices(); choose(shell, 'manage', t('manage'), t(devices.length ? 'manageNote' : 'manageNone'), devices.length ? devices.map(device => [`${device.name} · ${kindOf(device)}`, () => {
      choose(shell, 'remove', t('remove', device.name), t('removeNote'), [[t('cancel'), () => {}], [t('removeYes'), () => { void forget(app, device).then(() => { app.say(t('removed', device.name)); redraw(); }); }]]);
    }] as const) : [[t('back'), () => {}]]);
  });
  row('settings-about', t('about'), () => t('version', VERSION), () => choose(shell, 'about', `FilmSofa ${VERSION}`, `${t('aboutText')}\n\n${t('aboutSource')}`, [[t('back'), () => {}]]));
  wire([...rows.querySelectorAll('button')].map(b => [b])); node.append(el('h1', '', t('settings')), rows); return node;
}
