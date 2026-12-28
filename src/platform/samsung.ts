import { AvplayBackend, type AvplayApi, type ScreenSaverApi } from './avplay.ts';
import type { KeyManagerDataApi } from './keymanager-data-api.ts';
import { nasUrl } from '../contracts/nas.ts';
import type { MediaCommand } from '../ui/input.ts';
interface SamsungGlobals {
  tizen?: { tvinputdevice?: { getSupportedKeys(): { name: string; code: number }[]; registerKey(name: string): void }; keymanager?: KeyManagerDataApi; systeminfo?: { getPropertyValue?(name: string, success: (value: { ipAddress?: unknown; status?: unknown }) => void, error: () => void): void }; application?: { getCurrentApplication(): { exit(): void } } };
  webapis?: { avplay?: unknown; appcommon?: unknown; network?: { isConnectedToGateway?(): boolean; addNetworkStateChangeListener?(changed: (state: number) => void): number; NetworkState?: { GATEWAY_DISCONNECTED: number; GATEWAY_CONNECTED: number } } };
}
const platform = globalThis as unknown as SamsungGlobals;
export function isBack(event: KeyboardEvent): boolean { return event.keyCode === 10009 || event.key === 'Escape'; }
const MEDIA_KEYS = new Map<string, MediaCommand>([['MediaPlayPause', 'play-pause'], ['MediaPlay', 'play'], ['MediaPause', 'pause'], ['MediaStop', 'stop'], ['MediaFastForward', 'forward'], ['MediaRewind', 'rewind']]);
// Samsung remote defaults; a TV's own getSupportedKeys() codes replace them once registered.
const mediaCodes = new Map<number, MediaCommand>([[10252, 'play-pause'], [415, 'play'], [19, 'pause'], [413, 'stop'], [417, 'forward'], [412, 'rewind']]);
/** Registers only the media keys the TV reports. Arrows, OK and Back need no registration, so a failure leaves them untouched. */
export function registerMediaKeys(): void {
  try {
    const input = platform.tizen!.tvinputdevice!;
    for (const key of input.getSupportedKeys().slice(0, 256)) {
      const command = MEDIA_KEYS.get(key.name); if (!command || !Number.isSafeInteger(key.code)) continue;
      try { input.registerKey(key.name); mediaCodes.set(key.code, command); } catch { /* this key stays with the TV */ }
    }
  } catch { /* no such remote */ }
}
export function mediaCommand(event: Pick<KeyboardEvent, 'key' | 'keyCode'>): MediaCommand | undefined { return mediaCodes.get(event.keyCode) ?? MEDIA_KEYS.get(event.key); }
export function exitApplication(): void { try { platform.tizen!.application!.getCurrentApplication().exit(); } catch { /* not on a TV */ } }
/** The TV's screen saver is off while photos follow each other by themselves, and on again when they stop. */
export function keepAwake(on: boolean): void {
  try { const saver = platform.webapis!.appcommon as ScreenSaverApi, { SCREEN_SAVER_OFF, SCREEN_SAVER_ON } = saver.AppCommonScreenSaverState; saver.setScreenSaver(on ? SCREEN_SAVER_OFF : SCREEN_SAVER_ON, () => {}, () => {}); } catch { /* not on a TV */ }
}
/** Tells at once and on every change whether the TV has a network. */
export function watchNetwork(changed: (connected: boolean) => void): void {
  const network = platform.webapis?.network;
  try {
    const states = network!.NetworkState!; network!.addNetworkStateChangeListener!(state => { if (state === states.GATEWAY_DISCONNECTED) changed(false); else if (state === states.GATEWAY_CONNECTED) changed(true); });
    changed(network!.isConnectedToGateway!()); return;
  } catch { /* the browser's own word for it */ }
  addEventListener('online', () => changed(true)); addEventListener('offline', () => changed(false)); changed(navigator.onLine !== false);
}
/** The TV's own address, to look for devices beside it. Never shown, kept or sent. */
export async function ownAddress(): Promise<string | undefined> {
  const system = platform.tizen?.systeminfo; if (!system?.getPropertyValue) return undefined;
  const read = (property: string) => new Promise<string | undefined>(resolve => {
    const timer = setTimeout(() => resolve(undefined), 1500), finish = (value?: string) => { clearTimeout(timer); resolve(value); };
    try { system.getPropertyValue!(property, value => {
      const address = value.ipAddress;
      finish(value.status === (property === 'WIFI_NETWORK' ? 'ON' : 'CONNECTED') && typeof address === 'string' && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(address) ? address : undefined);
    }, () => finish()); } catch { finish(); }
  });
  const [wired, wifi] = await Promise.all([read('ETHERNET_NETWORK'), read('WIFI_NETWORK')]); return wired ?? wifi;
}
export function playerAvailable(): boolean {
  const api = platform.webapis?.avplay as Record<string, unknown> | undefined;
  return !!api && !!(platform.webapis?.appcommon as ScreenSaverApi | undefined)?.AppCommonScreenSaverState && ['open', 'getState', 'setListener', 'setDisplayRect', 'prepareAsync', 'play', 'pause', 'seekTo', 'stop', 'close'].every(key => typeof api[key] === 'function');
}
/** The TV's player opens a video on a private address, the app's own loopback address, or a file on a USB drive.
 * `fedHere`: this page itself reads the bytes. The TV's seekTo returns only once data came, so it would wait for ever: such a jump opens the file anew. */
export function createNasPlayer(url: string, fedHere = false): AvplayBackend | undefined {
  const local = url.startsWith('/'); try { if (!local && !/^http:\/\/127\.0\.0\.1:4034\d\/[a-f0-9]{32}\/video\.\w{1,5}$/.test(url) && nasUrl(url) !== url) return undefined; } catch { return undefined; }
  if (!playerAvailable()) return undefined; const api = platform.webapis!.avplay as AvplayApi, saver = platform.webapis!.appcommon as ScreenSaverApi;
  return new AvplayBackend(api, saver, address => { if (address !== url) throw new Error('another address'); return address; }, !local, fedHere);
}
export function keyManagerDataApi(): KeyManagerDataApi | undefined { return platform.tizen?.keymanager; }
