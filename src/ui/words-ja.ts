import type { Word } from './words.ts';
/** Japanese. */
export const JA: Readonly<Record<Word, string>> = {
  // general
  back: '戻る', retry: 'もう一度試す', cancel: 'キャンセル', on: 'オン', off: 'オフ',
  opening: '開いています…', pageFailed: 'このページは今開けません', restart: 'アプリを閉じて、もう一度開いてください',
  offline: 'テレビがネットワークにつながっていません。USBメモリの動画は見られます。ほかの機器の動画を見るには、テレビのネットワーク設定を確認してください。',
  exitAsk: 'FilmSofaを終了しますか？', exitYes: '終了する', exitNo: '続ける',
  // home
  continueWatching: '続きを見る', devices: 'マイデバイス', add: '機器を追加', settings: '設定',
  usb: 'USBメモリ', usbNumber: 'USBメモリ {0}', usbNote: 'テレビに接続中', library: 'ビデオライブラリ', share: '共有フォルダー',
  searching: '家の中の動画を探しています…', searchingPercent: '家の中の動画を探しています… {0}%',
  hintTitle: 'はじめかたは2つ',
  hintUsb: 'USBメモリやハードディスクをつなぐ', hintUsbMore: 'テレビの背面か側面のUSB端子につなぐと、数秒でここに表示されます。',
  hintShare: 'パソコンやNASのフォルダーを共有する', hintShareMore: 'パソコンやNASでファイル共有をオンにし、テレビと同じネットワークにつないでから「機器を追加」を選んでください。',
  deviceAway: 'つながっていません', deviceMoved: '「{0}」のネットワークアドレスが変わりましたが、見つけ直しました', movedAsk: '「{0}」のアドレスが変わりましたか？', movedNote: '元のアドレスからは応答がありませんが、同じ名前の機器があります。同じ機器なら、選んだフォルダー、視聴履歴、保存したパスワードを引き継ぎます。', movedYes: '同じ機器です', movedNo: '違います', skipped: '{0} につながらないため、ほかを再生します', watchedTo: '{0} まで視聴', watched: '視聴済み', left: '残り {0}',
  gone: 'この動画は元の場所にありません', folderGone: 'このフォルダーは元の場所にありません', usbGone: 'USBメモリが見つかりません。つなぎ直して、もう一度試してください',
  // files
  folders: 'フォルダー {0} 個', videos: '動画 {0} 本', reading: '読み込み中 {0} / {1}', noVideos: 'ここに動画はありません', empty: 'ここに動画も写真もありません',
  random: 'シャッフル再生', randomSearch: '動画を選んでいます…', refresh: '更新', more: 'その他', byName: '名前順', byDate: '新しい順', otherUser: '別のユーザーでログイン',
  noPlayer: 'この機器には動画プレーヤーがありません', folder: 'フォルダー {0}',
  errLogin: 'ユーザー名とパスワードが必要です', errPermission: 'このユーザーはこのフォルダーを開けません', errTimeout: '機器から応答がありません。ディスクが起動中かもしれないので、もう一度試してください', errUnsupported: 'この共有方法はテレビで使えません', errNetwork: '機器につながりません。電源が入っていて、テレビと同じネットワークにあるか確認してください',
  resumeAsk: 'どこから見ますか？', resumeFrom: '{0} から続ける', resumeStart: '最初から再生',
  // add a device, sign in
  addNone: '機器が見つかりません。パソコンやNASの電源が入っていて、ファイル共有がオンで、テレビと同じネットワークにあるか確認してください。', addPick: '機器を選んでください', added: '追加済み', again: 'もう一度探す',
  missing: '機器が見つからないとき', missingNote: '機器のネットワークアドレスを入力してください。パソコンやNASのネットワーク設定で確認できます。', address: '例：192.168.1.20', connect: '接続', connecting: '接続しています…', badAddress: '家のネットワークのアドレスを入力してください。例：192.168.1.20',
  signIn: '{0} にログイン', signInNote: 'この機器のユーザー名とパスワードを入力してください。', user: 'ユーザー名', password: 'パスワード', remember: 'ログインを記憶：{0}', rememberNote: 'ユーザー名とパスワードは暗号化してこのテレビに保存します。', forgetNote: 'アプリを閉じると消えます。', wrong: 'ユーザー名かパスワードが違います', notKept: 'パスワードを保存できませんでした。次回もう一度入力してください',
  // settings
  language: '言語', languageAuto: 'テレビと同じ', resume: '途中まで見た動画', resumeContinue: '前回の続きから再生', resumeAskFirst: '毎回たずねる', resumeAlways: 'いつも最初から再生', resumeOff: '記録しない',
  clear: '視聴履歴を消去', clearNote: '保存した再生位置と「続きを見る」をすべて消去します。動画ファイルはそのまま残ります。', clearYes: '消去', cleared: '視聴履歴を消去しました', manage: '機器の管理', manageNote: '削除する機器を選んでください。', manageNone: 'ネットワーク機器はまだありません。USBメモリはつなぐと自動で表示されます。', remove: '{0} を削除しますか？', removeNote: '保存したパスワードと「続きを見る」の項目も消えます。機器のファイルはそのまま残ります。', removeYes: '削除', removed: '{0} を削除しました',
  about: 'このアプリについて', version: 'バージョン {0}', aboutText: 'FilmSofaは、USBメモリ、NAS、パソコンの共有フォルダーにある自分の動画や写真を再生します。読み取るだけで、ファイルを変更することはありません。データは収集せず、パスワードと視聴履歴はこのテレビにだけ保存されます。', aboutSource: 'MITライセンスのオープンソースソフトウェアです。ソースコードと第三者ライセンス：github.com/johnnyzhao5619/FilmSofa',
  // player
  previous: '前へ', pause: '一時停止', play: '再生', next: '次へ', subtitles: '字幕', sound: '音声', playlist: '再生リスト', playlistAt: '再生リスト {0} / {1}', watchAgain: 'もう一度見る', showControls: '操作ボタンを表示',
  speed: '再生速度：{0}', speedTitle: '再生速度', speedNormal: '標準', speedNote: '今回だけ変わります。いつも使うには「これからの動画もこの設定で再生」を選びます', speedUnsupported: 'この動画はその速度で再生できません', speedBusy: '今は速度を変えられません。少し待ってください',
  pictureShape: '画面：{0}', pictureOriginal: '元の比率', pictureFill: '画面いっぱい', pictureRefused: 'テレビが画面を変更できませんでした', captionSize: '字幕の大きさ：{0}', small: '小', medium: '中', large: '大',
  captionShift: '字幕のタイミング：‹ {0} ›', shiftNone: 'そのまま', shiftLater: '{0} 秒遅く', shiftEarlier: '{0} 秒早く', autoNext: '次の動画を自動再生：{0}',
  keepDefault: 'これからの動画もこの設定で再生', keptDefault: 'どの動画もこの設定で再生します', playDefaults: 'どの動画もこの設定で始まります。再生中の変更はその時だけです。', soundLanguage: '音声の言語', subtitleLanguage: '字幕の言語', soundAuto: '動画のまま', subtitleAuto: '自分の言語を優先',
  seekBar: '再生位置。左右で場所を選び、決定で移動します', seekAt: '{1} 中 {0}', seekPreview: '{0} へ移動（全体 {1}）',
  loading: '動画を開いています', seeking: '移動しています', buffering: '読み込んでいます', continued: '{0} から再開しました', ended: '再生が終わりました', allEnded: 'すべての動画を再生しました', notClosed: '前の動画を正しく閉じられませんでした。アプリを終了して、もう一度開いてください',
  reconnecting: '接続が切れました。つなぎ直しています…', waking: 'ディスクが起動中かもしれません。もう一度試しています', interrupted: '再生が止まりました。機器の電源や接続を確認し、「再試行」を押すと {0} から続けられます', failRetry: '再試行', failNext: '{0}。次の動画を再生します',
  failUnsupported: 'この形式の動画はテレビで再生できません。別の動画を試してください', failPermission: 'このファイルを開く権限がありません。ユーザー名とパスワードを確認してください', failTimeout: '機器から長い間応答がありません。電源を確認して、もう一度試してください', failOther: '再生できませんでした。機器の接続が切れたか、テレビが対応していない形式です',
  notReadable: '今は機器を読み込めません。あとでもう一度試してください', noPrevious: '最初の動画です', noNext: '最後の動画です',
  track: 'トラック {0}', surround: 'サラウンド', maySilent: '{0}（テレビで音が出ないことがあります）', noSound: 'この動画の音声はテレビで再生できないことがあります。「音声」を開いて別のトラックを試してください', noSoundShare: 'この動画の音声はテレビで再生できないことがあります。同じ機器の「共有フォルダー」から開くと音が出ます', soundNone: 'この動画の音声は1つだけです', soundMissing: 'この動画の音声はテレビで再生できません',
  subtitlesReading: '字幕を読み込んでいます。少し待ってから開いてください', subtitlesOff: '字幕なし', subtitlesNone: 'この動画に字幕はありません。同じ名前の字幕ファイルを動画と同じ場所に置くと、ここに表示されます', hiddenSound: 'ほかの {0} 件の音声はテレビで再生できません', hiddenSubtitles: 'ほかの {0} 件の字幕は表示できません', switchBusy: '再生中に切り替えてください', switchRefused: 'テレビが切り替えられませんでした',
  // photos and the photo frame
  photos: '写真 {0} 枚', photosTitle: '写真', noPhotos: 'ここに写真はありません', slideshow: 'スライドショー', photoSearch: '写真を探しています…',
  frame: 'フォトフレーム', frameAdd: 'フォトフレームに追加', frameHas: 'フォトフレームから外す', frameAdded: '追加しました。最初の画面の「フォトフレーム」から始められます', frameTaken: 'フォトフレームから外しました',
  frameStart: '始める', framePlaces: '表示するフォルダー', framePlacesNone: '未選択', frameFolder: 'フォルダーを追加', framePick: '機器を選んでから、フォルダーを選択してください。', frameNoDevice: '機器がまだありません。USBメモリをつなぐか、最初の画面で機器を追加してください。', framePlaceNote: 'ファイルはそのまま残ります。',
  frameKinds: '表示するもの', kindsBoth: '写真と動画', kindsVideos: '動画',
  frameOrder: '順番', orderShuffle: '全部まとめてシャッフル', orderAlbums: 'フォルダーは順不同、中は順番どおり', orderName: '名前順',
  frameSeconds: '1枚の表示時間', seconds: '{0} 秒', minutes: '{0} 分', frameFit: '写真の大きさ', fitWhole: '全体を表示',
  frameWords: '画面の文字', wordsNone: '表示しない', wordsClock: '時刻', wordsPhoto: '撮影日とフォルダー', wordsBoth: '両方',
  photoOptions: 'スライドショーの設定', photoPlaying: '左右で写真を変更、決定で一時停止、下で設定', photoPaused: '左右で写真を変更、決定でスライドショー、下で設定',
  photoOpening: '写真を開いています…', photoFormat: 'この形式の写真はテレビで表示できません（{0}）', photoFormats: 'ここの写真はテレビが対応していない形式です', photoFailed: 'この写真は開けません', photoLost: '写真を読み込めません。機器の電源や接続を確認してください。つながると自動で再開します',
  // sets to play, private folders, kids mode
  plays: '続けて再生', homeCards: 'ホームを編集', homeCardsNote: 'カードと再生リスト', cardsNote: 'カードを選んで、再生する内容、表示するかどうか、場所を変えます。', cardHidden: '非表示', cardShown: 'ホームに表示', cardAt: 'ホームでの場所', placeFirst: '先頭', placeAfter: '「{0}」の後', listNew: '再生リストを作る', listName: '再生リストの名前', listType: '名前を入力…', listSave: '保存', listAdd: '再生リストに追加', listAdded: '「{0}」に追加しました。ホームから再生できます', listTaken: '「{0}」から外しました', listDelete: '再生リストを削除', listDeleteNote: 'リストだけを削除します。動画ファイルはそのままです。', listFull: '再生リストがいっぱいです。先に1つ削除してください', nameWeekend: '週末の映画', nameCartoons: 'アニメ', nameFamily: '家族の時間', nameTravel: '旅行', nameMusic: '音楽', allPhotos: 'すべての写真', allVideos: 'すべての動画', filmsAuto: '「映画」フォルダー', filmsNone: '「映画」という名前のフォルダーがありません。映画の入ったフォルダーを選択してください', films: '映画', chosen: '{0} 件を選択中', orderNext: '名前順（見たものは飛ばす）', tidy: '履歴を整理', tidyNote: '決定ボタンで1件ずつ消せます。動画ファイルはそのまま残ります。', tidyAll: 'すべて消去', pickHint: '決定で選択、右でフォルダーを開く、戻るで完了', pickNone: '中にフォルダーはありません', pickWhole: '「{0}」全体', pickInside: '上のフォルダーが選択済みなので、ここも含まれます', private: '非公開', privateFolders: '非公開フォルダー', privateNote: 'ここのフォルダーは一覧、シャッフル、フォトフレームに出ません。暗証番号が守るのはFilmSofaだけで、テレビのほかのアプリからはファイルが見えます。最初の画面に同じ機器が2つあるときは、それぞれで追加してください。',
  privateAdd: '非公開にする', privateTake: '非公開をやめる', privateAdded: '非公開にしました。最初の画面の「非公開」から開けます', privateTaken: '非公開をやめました', pinEnter: '4桁の暗証番号を入力', pinNew: '4桁の暗証番号を決める', pinNote: '非公開を開くときと、キッズモードを終えるときに使います。忘れないようにしてください。', pinAgain: 'もう一度入力してください', pinDiffers: '2回の番号が違います。もう一度決めてください', pinEasy: '同じ数字4つは使えません。続けて押すだけで開いてしまいます', pinWrong: '暗証番号が違います', pinWait: '間違いが続きました。{0} 秒待ってください', pinForgot: '忘れたときは、テレビからFilmSofaを削除して入れ直してください。機器、パスワード、履歴も消えますが、動画と写真はそのまま残ります。',
  pinDelete: '消す', pinTyped: '4桁のうち {0} 桁を入力', pinSaved: '暗証番号を保存しました', pinChange: '暗証番号を変える', kids: 'キッズモード', kidsNote: '選んだ動画だけが見られます。ほかの内容や設定は表示されません。始めるのに暗証番号は不要で、終えるときだけ必要です。アプリを閉じても続きます。', kidsStart: 'キッズモードを始める', kidsHint: '子どもに見せるものを選び、一番上の「キッズモードを始める」を押します。右キーでフォルダーを開きます', kidsPlaces: '見てよいものを選ぶ', kidsPin: '終了用の暗証番号', pinSet: '設定済み', pinNone: '未設定', kidsPick: 'えらんであげるね', kidsHelp: 'おとなの ひとを よんでね。{0}', kidsMinutes: 'いつもの時間（1回）', kidsNoLimit: '制限なし',
  kidsMinutesNote: '再生している時間だけを数えます。時間になると、もうすぐ終わる動画は最後まで流して止まります。延長には暗証番号が必要です。毎日リセットされます。', kidsRest: 'おしまい。ひとやすみしよう', kidsMore: '今から {0} 見る', kidsEnd: 'キッズモードを終える', kidsLeave: '保護者用', kidsNow: '今回見られる時間', kidsNowNote: '今から数えて、今回だけの時間です。いつもの時間は変わりません。', kidsClock: '残り時間を見る', kidsUntil: '{0} ごろまで、あと {1}',
  // the free month, paying once
  planTitle: '広告なしのFilmSofa', planDays: '広告なしの期間はあと {0} 日', planFree: '無料版', planFull: '購入済み・広告なし',
  planNote: '最初の1か月は広告がありません。その後もすべて無料で使えますが、広告が少し出ます。{0} を一度払えば、広告がずっと出ないようにもできるようになります。', neverAds: 'キッズモードには広告が出ません。', overTitle: '広告なしの1か月が終わりました', overNote: 'これからもすべて無料で使えますが、広告が少し出ます。{0} を一度払えば、広告はずっと出ません。',
  payOnce: '一度だけ払う（{0}）', keepFree: '無料のまま使う', paidBefore: '購入済みの方', payTitle: '一度払えば広告なし',
  payShort: '{0}、更新なし', payTax: '米ドル、別途税がかかります', stepScan: 'スマートフォンで左のコードを読み取る', stepPay: 'スマートフォンで支払う',
  stepKey: '領収書にある購入キーを貼り付ける', stepDone: 'このテレビから広告が自動で消えます', codeHand: '読み取れないときは、スマートフォンで {0} を開いて {1} を入力してください', payTerms: '家のテレビ5台まで使えます。更新は不要で、14日以内なら返金できます。',
  restoreTerms: '領収書がないときは、支払いに使ったメールアドレスからスマートフォンの画面で探せます。\n一度の購入でテレビ5台まで使えます。古いテレビはスマートフォンで外せます。', codeGetting: 'コードを準備しています…', payWait: 'スマートフォンでの支払いを待っています…', restoreWait: 'スマートフォンを待っています…',
  codeFailed: 'インターネットにつながらないため、コードを表示できません。テレビのネットワークを確認して「もう一度試す」を選んでください。動画はインターネットなしでも見られます。', codeWaitNet: '接続が切れました。再接続しています。支払い済みの場合も失われません。', codeOver: 'このコードは期限切れです。「もう一度試す」で新しいコードを表示します。', fullThanks: 'ありがとうございます。このテレビにはもう広告が出ません',
  fullKey: '購入キーは領収書にあります。別のテレビや入れ直したときに使えます。', goHome: '最初の画面へ',
};
