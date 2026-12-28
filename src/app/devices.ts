import { coded } from '../contracts/index.ts';
import { hostOf, shareServer, type NasServer } from '../contracts/nas.ts';
import { connectNas } from '../platform/nas-client.ts';
import { nasShare } from '../platform/nas-share.ts';
import { button, el } from '../ui/dom.ts';
import { t } from '../ui/words.ts';
import { kindOf, search, type App } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
export function field(id: string, label: string, next: string, value: string, type = 'text'): HTMLInputElement {
  const input = el('input'); input.type = type; input.value = value; input.placeholder = label; input.maxLength = 120; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', label); input.dataset.focusId = id; input.dataset.returnFocusId = next; return input;
}
export function form(title: string, note: string, ...rows: HTMLElement[]): { node: HTMLElement; status: HTMLElement } {
  const node = el('section', 'form'), status = el('p', '', note); status.setAttribute('role', 'status'); node.append(el('h2', '', title), status, ...rows); return { node, status };
}
/** The name and password of a shared folder, asked only after the device refused a visitor. */
export function signIn(app: App, device: NasServer, done: () => void, refused = false): void {
  const host = hostOf(device.base), { logins } = nasShare(), before = logins.read(host);
  app.shell.openModal('sign-in', owner => {
    let remember = true;
    const user = field('sign-in-user', t('user'), 'sign-in-password', before?.user ?? ''), password = field('sign-in-password', t('password'), 'sign-in-connect', '', 'password');
    const connect = button('sign-in-connect', t('connect'), () => {
      const name = user.value.trim(); if (!name) { user.focus(); return; } status.textContent = t('connecting'); const login = { host, user: name, password: password.value };
      void nasShare().connect(host, login, owner.signal).then(async () => {
        if (owner.signal.aborted) return; if (!await logins.keep(login, remember) && remember) app.say(t('notKept')); if (!owner.signal.aborted) await app.shell.back(); done();
      }, error => { if (!owner.signal.aborted) status.textContent = t(coded(error) === 'login' ? 'wrong' : coded(error) === 'unsupported' ? 'errUnsupported' : 'errNetwork'); });
    });
    const keep = button('sign-in-remember', t('remember', t('on')), () => { remember = !remember; keep.textContent = t('remember', t(remember ? 'on' : 'off')); keep.setAttribute('aria-pressed', String(remember)); status.textContent = t(remember ? 'rememberNote' : 'forgetNote'); }); keep.setAttribute('aria-pressed', 'true');
    const { node, status } = form(t('signIn', device.name), refused ? t('wrong') : t('signInNote'), user, password, keep, connect); node.dataset.initialFocusId = before ? 'sign-in-password' : 'sign-in-user'; return node;
  });
}
/** A typed address: whatever answers there is offered, a media server and shared folders alike. */
function manual(app: App, found: (devices: NasServer[]) => void): void {
  app.shell.openModal('manual', owner => {
    const address = field('manual-address', t('address'), 'manual-connect', ''); address.inputMode = 'decimal'; address.maxLength = 15;
    const connect = button('manual-connect', t('connect'), () => {
      const typed = address.value.trim(); let share: NasServer; try { share = shareServer(typed, typed); } catch { status.textContent = t('badAddress'); return; } status.textContent = t('connecting');
      const { logins } = nasShare(), folders = nasShare().connect(typed, logins.read(typed), owner.signal).catch((error: unknown) => { if (coded(error) === 'login') return share; throw error; });
      void Promise.allSettled([connectNas(typed, owner.signal), folders]).then(answers => {
        if (owner.signal.aborted) return; const devices = answers.flatMap(a => a.status === 'fulfilled' ? [a.value] : []);
        if (devices.length) void app.shell.back().then(() => found(devices)); else status.textContent = t('errNetwork');
      });
    });
    const { node, status } = form(t('missing'), t('missingNote'), address, connect); node.dataset.initialFocusId = 'manual-address'; return node;
  });
}
/** Looks for devices as soon as it opens. */
export function addPage(owner: ResourceOwner, app: App): HTMLElement {
  const node = el('section', 'page'), status = el('p', 'status'), rows = el('div', 'rows'), tools = el('div', 'tools'); status.setAttribute('role', 'status'); let reading: AbortController | undefined;
  const again = button('add-again', t('again'), () => { void scan(); }), missing = button('add-missing', t('missing'), () => manual(app, show)); tools.append(again, missing);
  function show(devices: NasServer[]): void {
    const had = new Set(app.store.devices().map(d => d.base)); status.textContent = t(devices.length ? 'addPick' : 'addNone');
    rows.replaceChildren(...devices.map((device, i) => {
      const b = button(`add-found-${i}`, '', () => { app.store.remember(device); void app.shell.navigate({ page: 'files', device, folder: '', title: device.name }, true); }); b.className = 'row';
      b.append(el('span', 'row-name', device.name), el('span', 'row-note', kindOf(device) + (had.has(device.base) ? ` · ${t('added')}` : ''))); return b;
    }));
    const active = document.activeElement; if (!active || active === document.body || node.contains(active)) (rows.querySelector('button') ?? missing).focus();
  }
  async function scan(): Promise<void> {
    reading?.abort(); const { signal } = reading = new AbortController(); rows.replaceChildren(); status.textContent = t('searching');
    const devices = await search(signal, percent => { if (!signal.aborted) status.textContent = t('searchingPercent', percent); }); if (!signal.aborted) show(devices);
  }
  owner.add('add-page', () => reading?.abort()); node.append(el('h1', '', t('add')), status, rows, tools); node.dataset.initialFocusId = 'add-again'; void scan(); return node;
}
