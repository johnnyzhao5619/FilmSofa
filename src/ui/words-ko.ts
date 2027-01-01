import type { Word } from './words.ts';
/** Korean. */
export const KO: Readonly<Record<Word, string>> = {
  // general
  back: '뒤로', retry: '다시 시도', cancel: '취소', on: '켬', off: '끔',
  opening: '여는 중…', pageFailed: '지금은 이 페이지를 열 수 없습니다', restart: '앱을 닫고 다시 열어 주세요',
  offline: 'TV가 네트워크에 연결되어 있지 않습니다. USB 드라이브의 동영상은 계속 볼 수 있습니다. 다른 기기의 동영상을 보려면 TV의 네트워크 설정을 확인하세요.',
  exitAsk: 'FilmSofa를 종료할까요?', exitYes: '종료', exitNo: '계속 보기',
  // home
  continueWatching: '이어서 보기', devices: '내 기기', add: '기기 추가', settings: '설정',
  usb: 'USB 드라이브', usbNumber: 'USB 드라이브 {0}', usbNote: 'TV에 연결됨', library: '동영상 보관함', share: '공유 폴더',
  searching: '집에 있는 동영상을 찾는 중…', searchingPercent: '집에 있는 동영상을 찾는 중… {0}%',
  hintTitle: '시작하는 두 가지 방법',
  hintUsb: 'USB 드라이브 연결하기', hintUsbMore: 'TV 뒷면이나 옆면의 USB 포트에 꽂으면 몇 초 뒤 여기에 나타납니다.',
  hintShare: '컴퓨터나 NAS의 폴더 공유하기', hintShareMore: '컴퓨터나 NAS에서 파일 공유를 켜고 TV와 같은 네트워크에 연결한 다음 ‘기기 추가’를 선택하세요.',
  deviceAway: '연결 안 됨', deviceMoved: '‘{0}’의 네트워크 주소가 바뀌어 다시 찾았습니다', movedAsk: '‘{0}’의 주소가 바뀌었나요?', movedNote: '이전 주소는 응답하지 않지만 이름이 같은 기기가 있습니다. 같은 기기라면 선택한 폴더, 시청 기록, 저장된 비밀번호를 그대로 옮깁니다.', movedYes: '같은 기기입니다', movedNo: '다른 기기입니다', skipped: '{0}에 연결되지 않아 나머지를 재생합니다', watchedTo: '{0}까지 봄', watched: '다 봄', left: '{0} 남음',
  gone: '이 동영상이 원래 위치에 없습니다', folderGone: '이 폴더가 원래 위치에 없습니다', usbGone: 'USB 드라이브를 찾을 수 없습니다. 다시 꽂은 뒤 시도해 주세요',
  // files
  folders: '폴더 {0}개', videos: '동영상 {0}개', reading: '읽는 중 {0} / {1}', noVideos: '여기에는 동영상이 없습니다', empty: '여기에는 동영상이나 사진이 없습니다',
  random: '무작위 재생', randomSearch: '동영상을 고르는 중…', refresh: '새로 고침', more: '더 보기', byName: '이름순', byDate: '최신순', otherUser: '다른 사용자로 로그인',
  noPlayer: '이 기기에는 동영상 플레이어가 없습니다', folder: '폴더 {0}',
  errLogin: '사용자 이름과 비밀번호가 필요합니다', errPermission: '이 사용자는 이 폴더를 열 수 없습니다', errTimeout: '기기가 응답하지 않습니다. 디스크가 켜지는 중일 수 있으니 다시 시도하세요', errUnsupported: 'TV에서 사용할 수 없는 공유 방식입니다', errNetwork: '기기에 연결할 수 없습니다. 전원이 켜져 있고 TV와 같은 네트워크에 있는지 확인하세요',
  resumeAsk: '어디서부터 볼까요?', resumeFrom: '{0}부터 이어서 보기', resumeStart: '처음부터 재생',
  // add a device, sign in
  addNone: '기기를 찾지 못했습니다. 컴퓨터나 NAS가 켜져 있고, 파일 공유가 켜져 있으며, TV와 같은 네트워크에 있는지 확인하세요.', addPick: '기기를 선택하세요', added: '추가됨', again: '다시 찾기',
  missing: '기기가 목록에 없나요?', missingNote: '기기의 네트워크 주소를 입력하세요. 보통 컴퓨터나 NAS의 네트워크 설정에 있습니다.', address: '예: 192.168.1.20', connect: '연결', connecting: '연결 중…', badAddress: '집 네트워크의 주소를 입력하세요. 예: 192.168.1.20',
  signIn: '{0}에 로그인', signInNote: '이 기기의 사용자 이름과 비밀번호를 입력하세요.', user: '사용자 이름', password: '비밀번호', remember: '로그인 기억: {0}', rememberNote: '사용자 이름과 비밀번호는 암호화되어 이 TV에 저장됩니다.', forgetNote: '앱을 닫으면 지워집니다.', wrong: '사용자 이름이나 비밀번호가 맞지 않습니다', notKept: '비밀번호를 저장하지 못했습니다. 다음에 다시 입력해야 합니다',
  // settings
  language: '언어', languageAuto: 'TV와 동일', resume: '보다 만 동영상', resumeContinue: '멈춘 곳부터 이어서', resumeAskFirst: '매번 물어보기', resumeAlways: '항상 처음부터', resumeOff: '기억하지 않기',
  clear: '시청 기록 지우기', clearNote: '저장된 위치와 ‘이어서 보기’ 목록을 모두 지웁니다. 동영상 파일은 그대로 있습니다.', clearYes: '지우기', cleared: '시청 기록을 지웠습니다', manage: '기기 관리', manageNote: '제거할 기기를 선택하세요.', manageNone: '아직 네트워크 기기가 없습니다. USB 드라이브는 꽂으면 저절로 나타납니다.', remove: '{0}: 제거할까요?', removeNote: '저장된 비밀번호와 ‘이어서 보기’ 항목도 함께 지워집니다. 기기의 파일은 그대로 있습니다.', removeYes: '제거', removed: '제거했습니다: {0}',
  about: '정보', version: '버전 {0}', aboutText: 'FilmSofa는 USB 드라이브, NAS, 컴퓨터 공유 폴더에 있는 내 동영상과 사진을 재생합니다. 읽기만 하며 파일을 절대 바꾸지 않습니다. 데이터를 수집하지 않고, 비밀번호와 시청 기록은 이 TV에만 남습니다.', aboutSource: 'MIT 라이선스의 오픈 소스 소프트웨어입니다. 소스 코드와 타사 라이선스: github.com/johnnyzhao5619/FilmSofa',
  // player
  previous: '이전', pause: '일시 정지', play: '재생', next: '다음', subtitles: '자막', sound: '소리', playlist: '재생 목록', playlistAt: '재생 목록 {0} / {1}', watchAgain: '다시 보기', showControls: '재생 버튼 표시',
  speed: '재생 속도: {0}', speedTitle: '재생 속도', speedNormal: '보통', speedNote: '이번에만 바뀝니다. 계속 쓰려면 ‘앞으로 모든 동영상을 이렇게 재생’을 선택하세요', speedUnsupported: '이 동영상은 그 속도로 재생할 수 없습니다', speedBusy: '지금은 속도를 바꿀 수 없습니다. 잠시 후 다시 시도하세요',
  pictureShape: '화면: {0}', pictureOriginal: '원본 비율', pictureFill: '화면 채우기', pictureRefused: 'TV에서 화면을 바꾸지 못했습니다', captionSize: '자막 크기: {0}', small: '작게', medium: '보통', large: '크게',
  captionShift: '자막 시간: ‹ {0} ›', shiftNone: '그대로', shiftLater: '{0}초 늦게', shiftEarlier: '{0}초 빠르게', autoNext: '다음 동영상 자동 재생: {0}',
  keepDefault: '앞으로 모든 동영상을 이렇게 재생', keptDefault: '모든 동영상을 이렇게 재생합니다', playDefaults: '모든 동영상이 이렇게 시작됩니다. 재생 중에 바꾼 것은 그때만 적용됩니다.', soundLanguage: '소리 언어', subtitleLanguage: '자막 언어', soundAuto: '동영상 그대로', subtitleAuto: '내 언어 먼저',
  seekBar: '재생 위치. 왼쪽과 오른쪽으로 고르고 확인을 누르면 이동합니다', seekAt: '전체 {1} 중 {0}', seekPreview: '{0}(으)로 이동, 전체 {1}',
  loading: '동영상을 여는 중', seeking: '이동 중', buffering: '불러오는 중', continued: '{0}부터 이어서 재생합니다', ended: '재생이 끝났습니다', allEnded: '모든 동영상을 재생했습니다', notClosed: '이전 동영상이 제대로 닫히지 않았습니다. 앱을 종료하고 다시 열어 주세요',
  reconnecting: '연결이 끊겼습니다. 다시 연결하는 중…', waking: '디스크가 켜지는 중일 수 있습니다. 다시 시도하고 있습니다', interrupted: '재생이 멈췄습니다. 기기가 켜져 있거나 꽂혀 있는지 확인한 뒤 ‘재시도’를 누르면 {0}부터 이어집니다', failRetry: '재시도', failNext: '{0}. 다음 동영상을 재생합니다',
  failUnsupported: 'TV에서 재생할 수 없는 형식입니다. 다른 동영상을 선택하세요', failPermission: '이 파일을 열 권한이 없습니다. 사용자 이름과 비밀번호를 확인하세요', failTimeout: '기기가 오랫동안 응답하지 않습니다. 켜져 있는지 확인한 뒤 다시 시도하세요', failOther: '재생하지 못했습니다. 기기 연결이 끊겼거나 TV가 지원하지 않는 형식입니다',
  notReadable: '지금은 기기를 읽을 수 없습니다. 나중에 다시 시도하세요', noPrevious: '첫 번째 동영상입니다', noNext: '마지막 동영상입니다',
  track: '트랙 {0}', surround: '서라운드', maySilent: '{0} (TV에서 소리가 나지 않을 수 있음)', noSound: 'TV에서 이 동영상의 소리가 나지 않을 수 있습니다. ‘소리’를 열어 다른 트랙을 선택해 보세요', noSoundShare: 'TV에서 이 동영상의 소리가 나지 않을 수 있습니다. 같은 기기의 ‘공유 폴더’에서 열면 소리가 납니다', soundNone: '이 동영상에는 소리 트랙이 하나뿐입니다', soundMissing: 'TV에서 이 동영상의 소리를 재생할 수 없습니다',
  subtitlesReading: '자막을 읽는 중입니다. 잠시 후 다시 여세요', subtitlesOff: '자막 없음', subtitlesNone: '이 동영상에는 자막이 없습니다. 이름이 같은 자막 파일을 동영상 옆에 두면 여기에 나타납니다', hiddenSound: 'TV에서 재생할 수 없는 소리가 {0}개 더 있습니다', hiddenSubtitles: '표시할 수 없는 자막이 {0}개 더 있습니다', switchBusy: '재생 중에 바꿔 주세요', switchRefused: 'TV에서 바꾸지 못했습니다',
  // photos and the photo frame
  photos: '사진 {0}장', photosTitle: '사진', noPhotos: '여기에는 사진이 없습니다', slideshow: '슬라이드쇼', photoSearch: '사진을 찾는 중…',
  frame: '디지털 액자', frameAdd: '디지털 액자에 추가', frameHas: '디지털 액자에서 빼기', frameAdded: '추가했습니다. 첫 화면의 ‘디지털 액자’에서 시작하세요', frameTaken: '디지털 액자에서 뺐습니다',
  frameStart: '시작', framePlaces: '보여 줄 폴더', framePlacesNone: '아직 없음', frameFolder: '폴더 추가', framePick: '기기를 고른 다음 폴더를 선택하세요.', frameNoDevice: '아직 기기가 없습니다. USB 드라이브를 꽂거나 첫 화면에서 기기를 추가하세요.', framePlaceNote: '파일은 그대로 있습니다.',
  frameKinds: '보여 줄 내용', kindsBoth: '사진과 동영상', kindsVideos: '동영상',
  frameOrder: '순서', orderShuffle: '전부 함께 섞기', orderAlbums: '폴더는 무작위, 안에서는 순서대로', orderName: '이름순',
  frameSeconds: '사진당 시간', seconds: '{0}초', minutes: '{0}분', frameFit: '사진 크기', fitWhole: '사진 전체',
  frameWords: '화면에 표시할 글자', wordsNone: '표시 안 함', wordsClock: '시간', wordsPhoto: '촬영 날짜와 폴더', wordsBoth: '모두 표시',
  photoOptions: '슬라이드쇼 설정', photoPlaying: '왼쪽/오른쪽: 사진 바꾸기, 확인: 일시 정지, 아래: 설정', photoPaused: '왼쪽/오른쪽: 사진 바꾸기, 확인: 슬라이드쇼, 아래: 설정',
  photoOpening: '사진을 여는 중…', photoFormat: 'TV에서 볼 수 없는 형식의 사진입니다({0})', photoFormats: '여기 있는 사진은 TV가 지원하지 않는 형식입니다', photoFailed: '이 사진을 열 수 없습니다', photoLost: '사진을 읽을 수 없습니다. 기기가 켜져 있거나 꽂혀 있는지 확인하세요. 연결되면 저절로 이어집니다',
  // sets to play, private folders, kids mode
  plays: '이어서 재생', homeCards: '첫 화면 편집', homeCardsNote: '카드와 재생 목록', cardsNote: '카드를 골라 재생할 내용, 표시 여부, 위치를 바꾸세요.', cardHidden: '숨김', cardShown: '첫 화면에 표시', cardAt: '첫 화면에서의 위치', placeFirst: '맨 앞', placeAfter: '‘{0}’ 뒤', listNew: '새 재생 목록', listName: '재생 목록 이름', listType: '이름 직접 입력…', listSave: '저장', listAdd: '재생 목록에 추가', listAdded: '‘{0}’에 추가했습니다. 첫 화면에서 재생하세요', listTaken: '‘{0}’에서 뺐습니다', listDelete: '재생 목록 삭제', listDeleteNote: '재생 목록만 삭제되며 동영상 파일은 그대로입니다.', listFull: '재생 목록이 가득 찼습니다. 먼저 하나를 삭제하세요', nameWeekend: '주말 영화', nameCartoons: '만화 영화', nameFamily: '가족 시간', nameTravel: '여행', nameMusic: '음악', allPhotos: '모든 사진', allVideos: '모든 동영상', filmsAuto: '이름이 ‘영화’인 폴더', filmsNone: '이름이 ‘영화’인 폴더가 없습니다. 영화가 있는 폴더를 선택하세요', films: '영화', chosen: '{0}개 선택함', orderNext: '이름순, 본 것은 건너뛰기', tidy: '기록 정리', tidyNote: '확인 버튼을 누르면 하나씩 지워집니다. 동영상 파일은 그대로 있습니다.', tidyAll: '모두 지우기', pickHint: '확인으로 선택, 오른쪽으로 폴더 열기, 뒤로로 완료', pickNone: '안에 다른 폴더가 없습니다', pickWhole: '‘{0}’ 전체', pickInside: '위 폴더를 선택해서 여기도 포함됩니다', private: '비공개', privateFolders: '비공개 폴더', privateNote: '이 폴더들은 목록, 무작위 재생, 디지털 액자에 나오지 않습니다. 비밀번호는 FilmSofa만 보호하며 TV의 다른 앱에서는 파일이 보입니다. 같은 기기가 첫 화면에 두 번 있으면 각각 추가하세요.',
  privateAdd: '비공개로 하기', privateTake: '비공개 해제', privateAdded: '비공개로 했습니다. 첫 화면의 ‘비공개’에서 여세요', privateTaken: '비공개를 해제했습니다', pinEnter: '네 자리 비밀번호 입력', pinNew: '네 자리 비밀번호 정하기', pinNote: '비공개를 열 때와 키즈 모드를 끝낼 때 씁니다. 꼭 기억하세요.', pinAgain: '한 번 더 입력하세요', pinDiffers: '두 번호가 다릅니다. 다시 정하세요', pinEasy: '같은 숫자 네 개는 쓸 수 없습니다. 아이가 계속 누르기만 해도 열립니다', pinWrong: '비밀번호가 틀렸습니다', pinWait: '여러 번 틀렸습니다. {0}초 기다리세요', pinForgot: '잊었다면 TV에서 FilmSofa를 삭제하고 다시 설치하세요. 기기, 비밀번호, 기록도 지워지지만 동영상과 사진은 그대로 있습니다.',
  pinDelete: '지우기', pinTyped: '네 자리 중 {0}자리 입력', pinSaved: '비밀번호를 저장했습니다', pinChange: '비밀번호 바꾸기', kids: '키즈 모드', kidsNote: '선택한 동영상만 볼 수 있고 다른 내용과 설정은 보이지 않습니다. 시작할 때는 비밀번호가 필요 없고 끝낼 때만 필요합니다. 앱을 닫았다 열어도 계속됩니다.', kidsStart: '키즈 모드 시작', kidsHint: '아이가 볼 것을 고른 뒤 맨 위의 ‘키즈 모드 시작’을 누르세요. 오른쪽 키로 폴더를 엽니다', kidsPlaces: '볼 수 있는 것 선택', kidsPin: '종료 비밀번호', pinSet: '설정됨', pinNone: '아직 없음', kidsPick: '내가 골라 줄게', kidsHelp: '어른에게 도와 달라고 해요. {0}', kidsMinutes: '평소 한 번에 볼 시간', kidsNoLimit: '제한 없음',
  kidsMinutesNote: '실제로 재생한 시간만 셉니다. 시간이 되면 거의 끝난 동영상은 끝까지 재생한 뒤 멈춥니다. 시간을 더 주려면 비밀번호가 필요합니다. 매일 새로 시작합니다.', kidsRest: '다 봤어요. 이제 쉬어요', kidsMore: '지금부터 {0} 보기', kidsEnd: '키즈 모드 끝내기', kidsLeave: '보호자 설정', kidsNow: '이번에 볼 시간', kidsNowNote: '지금부터 이번 한 번만 적용됩니다. 평소 시간은 그대로입니다.', kidsClock: '남은 시간 보기', kidsUntil: '{0}쯤까지, {1} 남음',
  // the free month, paying once
  planTitle: '광고 없는 FilmSofa', planDays: '광고 없는 기간 {0}일 남음', planFree: '무료 버전', planFull: '구매함, 광고 없음',
  planNote: '첫 한 달은 광고가 없습니다. 그 뒤에도 모든 기능은 무료이며 광고가 조금 나옵니다. 그때 {0}를 한 번 내면 광고가 영원히 나오지 않게 할 수도 있습니다.', neverAds: '키즈 모드에는 광고가 나오지 않습니다.', overTitle: '광고 없는 한 달이 끝났습니다', overNote: '모든 기능은 계속 무료이고, 이제 광고가 조금 나옵니다. {0}를 한 번 내면 광고가 영원히 나오지 않습니다.',
  payOnce: '한 번만 결제, {0}', keepFree: '계속 무료로 쓰기', paidBefore: '이미 구매했어요', payTitle: '한 번 결제로 광고 없이',
  payShort: '{0}, 갱신 없음', payTax: '미국 달러, 현지 세금 별도', stepScan: '휴대폰으로 왼쪽 코드를 스캔하세요', stepPay: '휴대폰에서 결제하세요',
  stepKey: '영수증에 있는 구매 키를 붙여 넣으세요', stepDone: '이 TV에서 광고가 저절로 사라집니다', codeHand: '스캔이 안 되면 휴대폰에서 {0}를 열고 {1}를 입력하세요', payTerms: '집에 있는 TV 5대까지 쓸 수 있습니다. 갱신이 없고 14일 안에 환불됩니다.',
  restoreTerms: '영수증이 없으면 결제할 때 쓴 이메일로 휴대폰 화면에서 찾을 수 있습니다.\n한 번 구매로 TV 5대까지 쓸 수 있습니다. 예전 TV는 휴대폰에서 뺄 수 있습니다.', codeGetting: '코드를 준비하고 있습니다…', payWait: '휴대폰 결제를 기다리고 있습니다…', restoreWait: '휴대폰을 기다리고 있습니다…',
  codeFailed: '인터넷에 연결할 수 없어 코드를 표시하지 못했습니다. TV의 네트워크를 확인한 뒤 ‘다시 시도’를 선택하세요. 동영상은 인터넷 없이도 볼 수 있습니다.', codeWaitNet: '연결이 끊겨 다시 시도하고 있습니다. 이미 결제했다면 사라지지 않습니다.', codeOver: '이 코드는 만료되었습니다. ‘다시 시도’를 선택하면 새 코드가 나옵니다.', fullThanks: '감사합니다. 이 TV에는 이제 광고가 나오지 않습니다',
  fullKey: '구매 키는 영수증에 있습니다. 다른 TV에서나 다시 설치한 뒤에 쓰세요.', goHome: '첫 화면으로',
};
