import '../ui/old-tv.ts';
import type { PageRoute } from '../contracts/navigation.ts';
import { askNas } from '../platform/nas-client.ts';
import { nasStore } from '../platform/nas-store.ts';
import { pinLock } from '../platform/pin.ts';
import { planStore } from '../platform/plan-store.ts';
import { Presence } from '../platform/presence.ts';
import { exitApplication, isBack, mediaCommand, playerAvailable, registerMediaKeys, watchNetwork } from '../platform/samsung.ts';
import { Unlock } from '../platform/unlock.ts';
import { t, useLanguage } from '../ui/words.ts';
import { cardsPage } from './cards.ts';
import { addPage } from './devices.ts';
import { choose } from './dialogs.ts';
import { kidsPage } from './kids.ts';
import { countKidsTime, restPage } from './kids-time.ts';
import { filesPage } from './files.ts';
import { framePage } from './frame.ts';
import { fullPage } from './full.ts';
import { homePage } from './home.ts';
import { onScreen } from './nas-player.ts';
import { whereIs, type App } from './library.ts';
import { pickPage } from './pick.ts';
import { privatePage, pinPage } from './private.ts';
import type { ResourceOwner } from './resource-owner.ts';
import { settingsPage } from './settings.ts';
import { TvShell } from './tv-shell.ts';
import { leaveQuestion } from '../ui/kids-art.ts';
const part = (id: string) => document.getElementById(id)!, feedback = part('feedback'), notice = part('notice'), store = nasStore();
/** The unlock service's address and public key stand in index.html, the address also in what the page may connect to. Without them nothing can be bought. */
const named = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? '', plan = planStore(named('unlock-key')), unlock = new Unlock(plan, named('unlock-service'), named('unlock-key'));
let sayTimer: ReturnType<typeof setTimeout> | undefined, connected = true;
/** Written with textContent only; hidden during a video unless it is new. */
function drawNotice(): void { notice.hidden = connected; notice.textContent = connected ? '' : t('offline'); notice.classList.remove('seen'); clearTimeout(noticeTimer); if (!connected) noticeTimer = setTimeout(() => notice.classList.add('seen'), 10000); }
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
const language = () => { document.documentElement.lang = useLanguage(store.view().language, navigator.language); if (!connected) drawNotice(); }; language();
/** Every page comes through here, so nothing leads around the PIN: children get their own pages, and leaving the private ones locks them again. */
const factory = (route: PageRoute, owner: ResourceOwner): HTMLElement => {
  const where = route.page === 'files' ? whereIs(app, route.device, route.folder) : undefined, tending = store.tending &&= (route.page === 'pick' || route.page === 'frame') && route.kind === 'kids', forKids = store.kids && !tending; document.body.classList.toggle('for-kids', forKids); if (forKids) { store.open = false; if (store.kidsLeft() <= 0) return restPage(app); return route.page === 'files' && store.forKids(where!) ? filesPage(owner, app, route) : kidsPage(owner, app); }
  if (route.page !== 'private' && !((route.page === 'pick' || route.page === 'frame') && route.kind === 'private') && !(where && store.hidden(where))) { store.open = false; return page(route, owner); }
  return store.open ? page(route, owner) : pinPage(app, route);
};
const page = (route: PageRoute, owner: ResourceOwner): HTMLElement => route.page === 'files' ? filesPage(owner, app, route) : route.page === 'pick' ? pickPage(owner, app, route) : route.page === 'private' ? privatePage(owner, app) : route.page === 'add' ? addPage(owner, app) : route.page === 'cards' ? cardsPage(owner, app) : route.page === 'frame' ? framePage(owner, app, route.kind) : route.page === 'full' ? fullPage(owner, app, !!route.restore) : route.page === 'settings' ? settingsPage(owner, app, language) : homePage(owner, app);
/** Samsung asks for this question; the app ends only on a yes. */
function askExit(): void { if (shell.restartRequired) { exitApplication(); return; } if (store.kids) { shell.openModal('exit', () => leaveQuestion(() => { void shell.back(); }, exitApplication)); return; } choose(shell, 'exit', t('exitAsk'), '', [[t('exitYes'), exitApplication], [t('exitNo'), () => {}]]); }
const shell: TvShell = new TvShell(document, part('pages'), part('overlays'), factory, isBack, askExit, 6000, undefined, mediaCommand);
const app: App = { shell, store, plan, unlock, get connected() { return connected; }, pin: pinLock(), presence: new Presence(async device => { const found = await askNas(device); if (found) store.learn(found); return !!found; }), above: new Map(), playable: playerAvailable(), searched: false, listings: new Map(), say(text) { feedback.textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { feedback.textContent = ''; }, 6000); } };
registerMediaKeys(); watchNetwork(now => { if (now === connected) return; connected = now; drawNotice(); });
// Something else in front: a video stops for it and goes on afterwards; any other page is drawn anew. What is private closes and asks for the PIN again.
document.addEventListener('visibilitychange', () => { const { player } = onScreen; if (document.hidden) { const secret = store.open; store.open = store.tending = false; if (player && !secret) player.leave(); else void shell.suspend(); } else { come(); player?.back(); void shell.resume(async () => {}); } });
/** The app comes to the front: another day of the free month, and somebody may have paid since it was left. Kids mode asks nobody. */
function come(): void { plan.opened(); void plan.prove(); if (!store.kids) void unlock.settle().then(paid => { if (paid) app.say(t('fullThanks')); }); }
come(); countKidsTime(app); void shell.start();
