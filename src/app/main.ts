import '../ui/old-tv.ts';
import type { PageRoute } from '../contracts/navigation.ts';
import { nasStore } from '../platform/nas-store.ts';
import { exitApplication, isBack, mediaCommand, playerAvailable, registerMediaKeys, watchNetwork } from '../platform/samsung.ts';
import { t, useLanguage } from '../ui/words.ts';
import { addPage } from './devices.ts';
import { choose } from './dialogs.ts';
import { filesPage } from './files.ts';
import { homePage } from './home.ts';
import { onScreen } from './nas-player.ts';
import type { App } from './library.ts';
import type { ResourceOwner } from './resource-owner.ts';
import { settingsPage } from './settings.ts';
import { TvShell } from './tv-shell.ts';
const part = (id: string) => document.getElementById(id)!, feedback = part('feedback'), notice = part('notice'), store = nasStore();
let sayTimer: ReturnType<typeof setTimeout> | undefined, connected = true;
/** Written with textContent only; hidden during a video unless it is new. */
function drawNotice(): void { notice.hidden = connected; notice.textContent = connected ? '' : t('offline'); notice.classList.remove('seen'); clearTimeout(noticeTimer); if (!connected) noticeTimer = setTimeout(() => notice.classList.add('seen'), 10000); }
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
const language = () => { document.documentElement.lang = useLanguage(store.view().language, navigator.language); if (!connected) drawNotice(); }; language();
const factory = (route: PageRoute, owner: ResourceOwner): HTMLElement => route.page === 'files' ? filesPage(owner, app, route) : route.page === 'add' ? addPage(owner, app) : route.page === 'settings' ? settingsPage(owner, app, language) : homePage(owner, app);
/** Samsung asks for this question; the app ends only on a yes. */
function askExit(): void { if (shell.restartRequired) { exitApplication(); return; } choose(shell, 'exit', t('exitAsk'), '', [[t('exitYes'), exitApplication], [t('exitNo'), () => {}]]); }
const shell: TvShell = new TvShell(document, part('pages'), part('overlays'), factory, isBack, askExit, 6000, undefined, mediaCommand);
const app: App = { shell, store, playable: playerAvailable(), searched: false, listings: new Map(), say(text) { feedback.textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { feedback.textContent = ''; }, 6000); } };
registerMediaKeys(); watchNetwork(now => { if (now === connected) return; connected = now; drawNotice(); });
// Something else in front: a video stops for it and goes on afterwards; any other page is drawn anew.
document.addEventListener('visibilitychange', () => { const { player } = onScreen; if (document.hidden) { if (player) player.leave(); else void shell.suspend(); } else { player?.back(); void shell.resume(async () => {}); } });
void shell.start();
