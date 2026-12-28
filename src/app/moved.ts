import { hostOf, isShare, type NasServer } from '../contracts/nas.ts';
import { nasShare } from '../platform/nas-share.ts';
import { t } from '../ui/words.ts';
import { choose } from './dialogs.ts';
import { search, type App } from './library.ts';
const AGAIN_MS = 600000;
/** When a device was last looked for, and which pairs the viewer said are two devices. */
const looked = new Map<string, number>(), apart = new Set<string>();
/** A router may give a device another address. A media server is known by its own number, and shared folders move with a server of the same machine.
 * Only the same name is not enough: a saved password goes there, so the viewer is asked. */
export async function findMoved(app: App, gone: readonly NasServer[], signal: AbortSignal, moved: () => void): Promise<void> {
  const due = gone.filter(d => Date.now() - (looked.get(d.base) ?? -Infinity) >= AGAIN_MS); if (!due.length) return;
  const found = await search(signal, () => {}); if (signal.aborted) return; const hosts = new Map<string, string>(), { store } = app; let ask: (() => void) | undefined;
  const move = (from: NasServer, to: NasServer) => {
    store.move(from, to); hosts.set(hostOf(from.base), hostOf(to.base)); app.presence.heard(to); app.listings.clear(); app.above.clear(); app.say(t('deviceMoved', to.name)); if (isShare(from)) void nasShare().logins.move(hostOf(from.base), hostOf(to.base)); moved();
  };
  for (const device of [...due].sort((a, b) => Number(isShare(a)) - Number(isShare(b)))) {
    looked.set(device.base, Date.now()); const others = found.filter(d => d.base !== device.base && isShare(d) === isShare(device)), same = others.find(d => device.id && d.id === device.id) ?? others.find(d => isShare(d) && hosts.get(hostOf(device.base)) === hostOf(d.base)); if (same) { move(device, same); continue; }
    // A computer that tells no name is called by its address, which says nothing.
    const named = others.filter(d => d.name === device.name && device.name !== hostOf(device.base) && !(device.id && d.id) && !store.devices().some(k => k.base === d.base)), [one] = named, pair = `${device.base}|${one?.base}`; if (named.length !== 1 || apart.has(pair)) continue;
    ask ??= () => choose(app.shell, 'moved', t('movedAsk', device.name), t('movedNote'), [[t('movedNo'), () => { apart.add(pair); }], [t('movedYes'), () => move(device, one!)]]);
  }
  if (!ask) return; if (!document.querySelector('#overlays>section')) ask(); else for (const device of due) looked.delete(device.base);
}
