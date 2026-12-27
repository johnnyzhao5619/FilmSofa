/** Every text the viewer sees, in Chinese and in English. `{0}` is filled in; `one|many` picks by the first value. */
const WORDS = {
  // general
  back: ['返回', 'Back'], retry: ['再试一次', 'Try again'], cancel: ['取消', 'Cancel'], on: ['开', 'On'], off: ['关', 'Off'],
  opening: ['正在打开…', 'Opening…'], pageFailed: ['这一页暂时打不开', 'This page cannot be opened right now'], restart: ['请关闭应用，再重新打开', 'Please close the app and open it again'],
  offline: ['电视没有连上网络。U 盘里的视频仍然可以看；要看其他设备上的视频，请检查电视的网络设置。', 'The TV is not connected to a network. Videos on a USB drive still play; for other devices, check the TV’s network settings.'],
  exitAsk: ['退出 FilmSofa？', 'Exit FilmSofa?'], exitYes: ['退出', 'Exit'], exitNo: ['继续看', 'Stay'],
  // home
  continueWatching: ['继续观看', 'Continue watching'], devices: ['我的设备', 'My devices'], add: ['添加设备', 'Add device'], settings: ['设置', 'Settings'],
  usb: ['U 盘', 'USB drive'], usbNumber: ['U 盘 {0}', 'USB drive {0}'], usbNote: ['已插在电视上', 'Plugged into this TV'], library: ['视频库', 'Video library'], share: ['共享文件夹', 'Shared folders'],
  searching: ['正在找家里的视频…', 'Looking for videos in your home…'], searchingPercent: ['正在找家里的视频… {0}%', 'Looking for videos in your home… {0}%'],
  hintTitle: ['从这里开始', 'Two ways to start'],
  hintUsb: ['插上 U 盘或移动硬盘', 'Plug in a USB drive'], hintUsbMore: ['插到电视背面或侧面的 USB 口，几秒后就会出现在这里。', 'Use the USB port on the back or side of the TV. It appears here after a few seconds.'],
  hintShare: ['共享电脑或 NAS 上的文件夹', 'Share a folder on a computer or NAS'], hintShareMore: ['在电脑或 NAS 上打开“文件共享”，和电视连同一个网络，再选“添加设备”。', 'Turn on file sharing there, use the same network as the TV, then choose Add device.'],
  watchedTo: ['看到 {0}', 'Watched to {0}'], watched: ['看过了', 'Watched'], left: ['还剩 {0}', '{0} left'],
  gone: ['这个视频已经不在原来的地方了', 'This video is no longer where it was'], usbGone: ['找不到这个 U 盘。请重新插好，再试一次', 'The USB drive is not there. Plug it in again, then try again'],
  // files
  folders: ['{0} 个文件夹', '1 folder|{0} folders'], videos: ['{0} 个视频', '1 video|{0} videos'], reading: ['正在读取 {0} / {1}', 'Reading {0} of {1}'], noVideos: ['这里没有视频', 'There are no videos here'],
  random: ['随机播放', 'Shuffle'], randomSearch: ['正在随机挑选…', 'Picking a video…'], refresh: ['刷新', 'Refresh'], byName: ['按名称排', 'Sorted by name'], byDate: ['最新的在前', 'Newest first'], otherUser: ['换一个用户登录', 'Sign in as someone else'],
  noPlayer: ['这台设备没有可用的播放器', 'This device has no video player'], folder: ['文件夹 {0}', 'Folder {0}'],
  errLogin: ['需要用户名和密码', 'A user name and password are needed'], errPermission: ['这个用户没有权限打开这个文件夹', 'This user may not open this folder'], errTimeout: ['设备没有回应，硬盘可能刚从休眠中醒来，请再试一次', 'The device did not answer. Its disk may be waking up; try again'], errUnsupported: ['电视连不上这种共享，请换一种共享方式', 'The TV cannot use this kind of sharing'], errNetwork: ['连不上这台设备。请确认它开着，并且和电视在同一个网络', 'The device cannot be reached. Check that it is on and on the same network as the TV'],
  resumeAsk: ['从哪里开始看？', 'Where do you want to start?'], resumeFrom: ['从 {0} 继续', 'Continue from {0}'], resumeStart: ['从头播放', 'Play from the beginning'],
  // add a device, sign in
  addNone: ['没有找到设备。请确认电脑或 NAS 开着、打开了文件共享，并且和电视在同一个网络。', 'No devices found. Check that the computer or NAS is on, shares its files, and is on the same network as the TV.'], addPick: ['选一台设备', 'Choose a device'], added: ['已添加', 'Added'], again: ['再找一次', 'Search again'],
  missing: ['找不到设备？', 'Device not listed?'], missingNote: ['输入设备的网络地址。它通常写在电脑或 NAS 的网络设置里。', 'Enter the device’s network address. You usually find it in the network settings of the computer or NAS.'], address: ['例如 192.168.1.20', 'For example 192.168.1.20'], connect: ['连接', 'Connect'], connecting: ['正在连接…', 'Connecting…'], badAddress: ['请输入家里网络的地址，例如 192.168.1.20', 'Enter an address in your home network, for example 192.168.1.20'],
  signIn: ['登录 {0}', 'Sign in to {0}'], signInNote: ['输入这台设备自己的用户名和密码。', 'Enter the user name and password of this device.'], user: ['用户名', 'User name'], password: ['密码', 'Password'], remember: ['记住登录：{0}', 'Remember sign-in: {0}'], rememberNote: ['用户名和密码会加密保存在这台电视里。', 'The user name and password are kept encrypted on this TV.'], forgetNote: ['关闭应用后就忘掉，下次需要重新输入。', 'They are forgotten when the app closes.'], wrong: ['用户名或密码不对', 'The user name or password is wrong'], notKept: ['没能保存密码，下次打开应用需要重新输入', 'The password could not be saved; you will need it again next time'],
  // settings
  language: ['语言', 'Language'], languageAuto: ['跟随电视', 'Same as the TV'], resume: ['看过一半的视频', 'Half-watched videos'], resumeContinue: ['从上次的位置继续', 'Continue where I stopped'], resumeAskFirst: ['每次先问我', 'Ask me each time'], resumeAlways: ['总是从头播放', 'Always start from the beginning'], resumeOff: ['不记录', 'Do not remember'],
  clear: ['清除观看记录', 'Clear watch history'], clearNote: ['会删除所有“看到哪里”和“继续观看”。视频文件不受影响。', 'Removes every saved position and the Continue watching row. Your video files are not touched.'], clearYes: ['清除', 'Clear'], cleared: ['已清除观看记录', 'Watch history cleared'], manage: ['管理设备', 'Manage devices'], manageNote: ['选一台设备把它移除。', 'Choose a device to remove it.'], manageNone: ['还没有添加网络设备。U 盘插上就会自动出现。', 'No network devices yet. USB drives appear by themselves.'], remove: ['移除 {0}？', 'Remove {0}?'], removeNote: ['保存的密码和它的“继续观看”会一起删除。设备上的文件不受影响。', 'Its saved password and Continue watching entries go too. Files on the device are not touched.'], removeYes: ['移除', 'Remove'], removed: ['已移除 {0}', '{0} removed'],
  about: ['关于', 'About'], version: ['版本 {0}', 'Version {0}'], aboutText: ['FilmSofa 播放你自己的视频：U 盘、NAS，以及电脑共享的文件夹。它只读取，不会修改你的文件；不收集任何数据，密码和观看记录只留在这台电视上。', 'FilmSofa plays your own videos from USB drives, a NAS and folders shared by a computer. It only reads and never changes your files. It collects no data; passwords and watch history stay on this TV.'], aboutSource: ['开源软件，MIT 许可证。源代码和第三方许可证：github.com/johnnyzhao5619/FilmSofa', 'Open source under the MIT License. Source code and third-party licenses: github.com/johnnyzhao5619/FilmSofa'],
  // player
  previous: ['上一个', 'Previous'], pause: ['暂停', 'Pause'], play: ['播放', 'Play'], next: ['下一个', 'Next'], subtitles: ['字幕', 'Subtitles'], sound: ['声音', 'Sound'], playlist: ['播放列表', 'Playlist'], playlistAt: ['播放列表 {0} / {1}', 'Playlist {0} of {1}'], watchAgain: ['再看一遍', 'Play again'], showControls: ['显示播放控制', 'Show the controls'],
  speed: ['播放速度：{0}', 'Speed: {0}'], speedTitle: ['播放速度', 'Playback speed'], speedNormal: ['正常', 'Normal'], speedNote: ['选好后立即生效', 'Takes effect at once'], speedUnsupported: ['这个视频不能用这个速度', 'This video cannot play at that speed'], speedBusy: ['现在不能改变速度，请稍后再试', 'The speed cannot be changed right now'],
  pictureShape: ['画面：{0}', 'Picture: {0}'], pictureOriginal: ['原始比例', 'Original shape'], pictureFill: ['铺满屏幕', 'Fill the screen'], pictureRefused: ['电视没有接受这次画面调整', 'The TV did not change the picture'], captionSize: ['字幕大小：{0}', 'Subtitle size: {0}'], small: ['小', 'Small'], medium: ['中', 'Medium'], large: ['大', 'Large'],
  captionShift: ['字幕早晚：‹ {0} ›', 'Subtitle timing: ‹ {0} ›'], shiftNone: ['准时', 'On time'], shiftLater: ['晚 {0} 秒', '{0} s later'], shiftEarlier: ['早 {0} 秒', '{0} s earlier'], autoNext: ['自动播放下一个：{0}', 'Play the next video: {0}'],
  seekBar: ['播放进度。左右键选位置，确认键跳过去', 'Position. Left and right choose a place, OK jumps there'], seekAt: ['{0}，共 {1}', '{0} of {1}'], seekPreview: ['跳到 {0}，共 {1}', 'Jump to {0} of {1}'],
  loading: ['正在打开视频', 'Opening the video'], seeking: ['正在跳转', 'Jumping'], buffering: ['正在缓冲', 'Buffering'], continued: ['已从 {0} 继续', 'Continued from {0}'], ended: ['播放结束', 'The video has ended'], allEnded: ['已全部播完', 'All videos have been played'], notClosed: ['上一个视频没有完全关闭，请退出应用再重新打开', 'The last video did not close properly. Please exit the app and open it again'],
  waking: ['硬盘可能刚从休眠中醒来，正在再试一次', 'The disk may be waking up. Trying again'], interrupted: ['播放断开了。请检查设备是否还开着或插着，然后按“重试”从 {0} 继续', 'Playback stopped. Check that the device is still on or plugged in, then press Retry to continue from {0}'], failRetry: ['重试', 'Retry'], failNext: ['{0}。马上播放下一个', '{0}. Playing the next video'],
  failUnsupported: ['电视放不了这个视频的格式，请换一个视频', 'The TV cannot play this kind of video. Try another one'], failPermission: ['没有权限打开这个文件，请检查用户名和密码', 'This file may not be opened. Check the user name and password'], failTimeout: ['设备很久没有回应，请确认它开着再重试', 'The device did not answer for a long time. Check that it is on, then retry'], failOther: ['没能播放。设备可能断开了，或电视放不了这种格式', 'The video could not be played. The device may be disconnected, or the TV cannot play this format'],
  notReadable: ['暂时读不到这台设备，请稍后再试', 'The device cannot be read right now. Try again later'], noPrevious: ['前面没有视频了', 'This is the first video'], noNext: ['后面没有视频了', 'This is the last video'],
  track: ['第 {0} 条', 'Track {0}'], surround: ['环绕声', 'Surround'], maySilent: ['{0}（电视可能放不出）', '{0} (may be silent on this TV)'], noSound: ['电视可能放不出这个视频的声音。打开“声音”，换一条试试', 'The TV may not play this video’s sound. Open Sound and try another track'], noSoundShare: ['电视可能放不出这个视频的声音。从同一台设备的“共享文件夹”打开它，就会有声音', 'The TV may not play this video’s sound. Open it from Shared folders on the same device to hear it'], soundNone: ['这个视频只有一条声音', 'This video has only one sound track'], soundMissing: ['这个视频的声音电视放不出来', 'The TV cannot play this video’s sound'],
  subtitlesReading: ['正在读取字幕，请稍后再打开', 'Reading the subtitles. Open this again in a moment'], subtitlesOff: ['不显示字幕', 'No subtitles'], subtitlesNone: ['这个视频没有字幕。把同名的字幕文件放在视频旁边，下次就会出现', 'This video has no subtitles. Put a subtitle file with the same name beside it and it will show up here'], hiddenSound: ['还有 {0} 条声音电视放不出来', '1 more track cannot be played by this TV|{0} more tracks cannot be played by this TV'], hiddenSubtitles: ['还有 {0} 条字幕显示不了', '1 more subtitle cannot be shown|{0} more subtitles cannot be shown'], switchBusy: ['请在播放时切换', 'Switch while the video is playing'], switchRefused: ['电视没有接受这次切换', 'The TV did not switch'],
} as const satisfies Record<string, readonly [string, string]>;
export type Word = keyof typeof WORDS;
export type LanguageChoice = 'auto' | 'en' | 'zh';
let chosen: 0 | 1 = 1, spoken = 'en';
/** Follows the TV unless the viewer chose; returns the page's language tag. */
export function useLanguage(choice: LanguageChoice, tv: string): string {
  chosen = choice === 'zh' || choice === 'auto' && /^zh\b/i.test(tv) ? 0 : 1; spoken = (choice === 'auto' ? tv : choice).slice(0, 2).toLowerCase(); return chosen ? 'en' : 'zh-CN';
}
export function t(word: Word, ...values: (string | number)[]): string {
  const [one, many] = WORDS[word][chosen].split('|'); return (many && values[0] !== 1 ? many : one!).replace(/\{(\d)\}/g, (_all, i: string) => String(values[Number(i)] ?? ''));
}
/** The name of a language, for a track; nothing when the code means nothing. */
export function languageName(code: string): string {
  if (!code || code === 'und') return ''; try { const name = new Intl.DisplayNames([chosen ? 'en' : 'zh-CN'], { type: 'language' }).of(code) ?? ''; return name.toLowerCase() === code.toLowerCase() ? '' : name; } catch { return ''; }
}
const CODES: Readonly<Record<string, RegExp>> = { zh: /^(chi|zho|zh|cmn|yue)\b/i, en: /^(eng?)\b/i, es: /^(spa|es)\b/i, fr: /^(fre|fra|fr)\b/i, de: /^(ger|deu|de)\b/i, pt: /^(por|pt)\b/i, it: /^(ita?)\b/i, ru: /^(rus?)\b/i, ja: /^(jpn|ja)\b/i, ko: /^(kor?)\b/i };
const NAMES: Readonly<Record<string, RegExp>> = { zh: /[中简繁]|\b(?:chs|cht|sc|tc|gb|big5)\b/i, en: /\benglish\b/i };
/** Is this track in the viewer's language? Files often say so only in the track's name. */
export const inViewersLanguage = (track: { language: string; name?: string }): boolean => !!CODES[spoken]?.test(track.language) || !!track.name && !!NAMES[spoken]?.test(track.name);
export const WORD_LIST: Readonly<Record<string, readonly [string, string]>> = WORDS;
