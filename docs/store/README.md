# Samsung store material

Texts and pictures for Samsung Seller Office. The account owner registers, accepts the terms and submits.

## The form, field by field

For the first release: free, United States only. The title, description, tags and "What's new" in six languages are in [listing.md](listing.md). Checked against Samsung's pages on 2026-12-28.

| Field | Answer |
| --- | --- |
| Application name, type | FilmSofa, Tizen web app (.wgt). The name cannot be changed later. Default language: English |
| Package | The signed file, renamed to something like `FilmSofa_0_1_13.wgt`: only letters, digits, spaces and `_` are allowed. Every update must be signed with the same author certificate, so keep a copy of it and its password outside this repository |
| Category, age rating | Videos; All. The rating is for the app itself, which contains no films |
| Languages | English, Spanish, French, Simplified Chinese, Japanese, Korean |
| Privacy policy | `https://github.com/johnnyzhao5619/FilmSofa/blob/main/PRIVACY.md` |
| Seller information | The account owner: name, support e-mail, home page, phone and postal address. Samsung's guide marks all of it as shown on the TV. An individual needs no registration number. The group was created on 2026-12-29, a public one for an individual. Its details are the default for the app; later changes in one do not reach the other |
| Country, billing | United States; Free |
| Feature: external device | Yes, a USB drive. The viewer's own videos and photos |
| Feature: player | AVPlay, over HTTP and from the drive. Video H.264, HEVC and others; sound AAC, AC3, DTS and others; MP4, MKV and others; no DRM; subtitles "Other". Under "Other": "Plays the viewer's own files; the TV decides which video formats work. The app turns DTS core sound into AC3 and draws SRT, ASS, PGS and VobSub subtitles itself." |
| Feature: TTS | Yes, every control has a name for Voice Guide. Heard on a TV in English on 2026-12-29 |
| Feature: caption | **Open, see below** |
| Features: in-app ads, Samsung Checkout, Smart View, overlay | No |
| Verification | The interface description in Samsung's template, see below. No geo-blocking, no test account: there is no login of ours |
| Model groups | 2022 and later (Tizen 6.5). Samsung closed certification for 2021 and older on 2026-03-09, with a notice in Seller Office. It closed 2020 and older in March 2025, so 2022 may follow in March 2027. The package itself still runs from Tizen 6.0 on |
| Mandatory update; release with minor defects | No; yes |

The form has no field for a note to the testers. What they need to know, and what to put on a USB drive, is on a page of its own in the interface description.

### Still open

- **Caption.** Samsung does not accept apps without "Caption" and TTS for TVs under the rules of the FCC, so in practice for the United States. By "Caption" it means closed captions of internet video, "not subtitles", and it asks for a video title and address. FilmSofa has no video of its own. It shows the subtitles in the viewer's files and changes their size and timing, but not their colour, font, opacity, edge or background. None of Samsung's pages says what a player for the viewer's own files should answer. Samsung was asked on 2026-12-28 in the 1:1 Q&A; wait for the answer before submitting. Looked up on 2026-12-29: all three questions are still "Submitted", and no title in Samsung's notices since 2017 is about captions.
- **From a real TV:** try subtitles from a USB drive.
- **Voice Guide in English: passed** on a TV (Tizen 10, 2026-12-29). The account owner heard 29 controls read aloud: the first page, settings with their values, the exit question, a folder, the player and its settings. Not listened to: Add device, Kids mode and the page that shows one photo; tests on the computer check their names.
- **Voice Guide speaks one language.** With the TV's menu in English it was silent on the app in Chinese, and the TV's Chinese, Spanish and French voices ended without a word when asked directly. FilmSofa follows the language of the TV unless the viewer picks another one, so nothing in the app was changed. Not tried: the TV's menu in another language.
- **Older TVs: the interface passed in their browsers, not yet on a TV** (2026-12-29, on a computer, with a made-up player). Samsung lists Chromium 85 for 2022, 94 for 2023, 108 for 2024, 120 for 2025 and 130 for 2026. Of 94 interface tests all pass in 94 and 108, and 93 in 85. Chromium 120 does not start on this Mac. Found:
  - 2022: a track with an older language code (chi, fre, ger) was called "Track 1". Fixed in 0.1.13.
  - 2022: DTS sound is probably not converted. Both sound modules need WebAssembly SIMD, which came with Chromium 91; Samsung does not say whether its 2022 TVs have it. The app then says that the TV may not play the sound. In 94 and 108 the real modules convert DTS.
  - 2022: HEIC photos do not open, because the browser has no `VideoDecoder` (Chromium 94). The app says so, and the photo frame leaves them out.
  - Not tested on any TV older than 2026: playing videos, USB drives, shared folders, the remote.
  - Samsung's Remote Test Lab has TVs from 2022 to 2025. On 2026-12-29 its site refused the page's own requests (403), so nothing was installed. The certificate for signing names one TV only, so another TV will probably refuse the package until a certificate names it too.
- **The version** to submit is 0.1.14, signed on 2027-01-01. It is 0.1.13 with the nineteen faults put right that were found while reading the code. This very file was installed over 0.1.13 on a TV (Tizen 10) the same day: it kept the devices and the watch history. Two films from a shared folder each played with their own subtitles, one file of them in an older encoding; the subtitles stayed after a jump back, OK paused and went on, and a long list showed its bar. The account owner then tried the rest with their own devices and found all in order: a private folder on a media server, a film from "Continue watching", OK right after the photo frame was opened, Back during a search, and a USB drive that was pulled out and put back. Not tried on a TV: two shared computers at once, a media server that numbers its folders anew, and the PIN after the clock was set back; tests on the computer check these. If the answer about Caption changes the app, give it a new number, sign again and fill in the interface description again.
- **The privacy policy** at the address above must be the text that belongs to the submitted version. The one online since 2026-12-29 is for 0.1.12 to 0.1.14.

### Before other countries

From the notices in Seller Office, read on 2026-12-29:

- **China on its own.** An app in the Videos category cannot be submitted for China together with other countries, only for China alone (notice of 2018-03-13; ask whether it still holds).
- **European Union**, so also France and Belgium: Samsung asks for a Declaration of Conformity with the European Accessibility Act, issued by the seller and attached under Service Info; Bulgaria is the exception (notice of 2025-05-11). A sample form is attached to the notice.

### When paying is switched on

The question after the free month, the page with the code for the phone and the card on the first page are in the app, but stay hidden until all of this is done:

1. Ask Samsung whether paying on the phone after scanning a code is allowed. Until they say yes, do not submit it.
2. The payment provider and the unlock service run. The app expects what `tests/unlock-service.ts` answers; the service signs with its own private key, which never goes into this repository.
3. In `app/index.html`: the service's address in `unlock-service` and at the end of `connect-src`, its public key in `unlock-key`. A test fails if one of the three is missing.
4. `PRIVACY.md`: FilmSofa goes to the internet only when somebody chooses to pay or to restore; the payment provider handles the payment; the unlock service keeps a random number for this and deletes it after 24 hours.
5. `listing.md`: say in all six languages that paying once removes the ads for good. This page: the buying page as the fourth screenshot with its price (Kids mode moves to an earlier place), and "3rd Party Billing" in the form.
6. Ads come in the same version or soon after: the question says "now with a few ads". Samsung's terms ask for the TV's advertising ID with every ad, so `PRIVACY.md`, "collects no data" in `listing.md` and the app's About text change first. The rules are in [the plan](../PLAN.md), section 14.
7. Buy and restore once with the real service, a real phone and a real payment. On a TV (Tizen 10) this was tried only with a stand-in for the service.
8. After every quarter, within 30 days: report active users and sales by territory to Samsung, then pay its 30% within 30 days of the invoice. The account owner does this.

## Pictures

`node tools/store-art.mjs` draws them again, except `screenshot-2-player.jpg`. The screenshots show the real interface with drawn sample pictures.

`screenshot-2-player.jpg` was taken on a TV (Tizen 10, 2026-12-29) while it played a short film drawn for this, so nobody else's work is in it. The TV shows video on a layer of its own that no tool can capture. The controls and the subtitle are the TV's own picture; the film frame of the same second was put behind them.

| File | Size |
| --- | --- |
| `icon-512x423.png` | 512 × 423 |
| `logo-1920x1080.png` (transparent) and `background-1920x1080.jpg` (behind the logo, and again as the background of the detail page) | 1920 × 1080, under 300 kB each |
| `screenshot-1-home.jpg` to `screenshot-4-kids.jpg` | 1920 × 1080, under 500 kB each |

## How to test without a NAS

1. Copy two or three videos (MP4 or MKV) into a folder on a USB drive formatted as FAT32, exFAT or NTFS. To see subtitles, put `film.srt` next to `film.mp4`.
2. Start FilmSofa and plug in the drive. "USB drive" appears under "My devices" within a few seconds.
3. Press OK on the drive, on the folder and on a video. It plays.
4. After a minute press Back twice. The list is back on the same video and shows where you stopped. On the first page it is now under "Continue watching".
5. Copy a folder with some photos (JPEG) to the drive too. Open it: small pictures appear. OK shows one, Left and Right change it, OK starts and stops the slideshow.
6. Go back to the first page and press OK on "Photo frame". The photos play one after the other.
7. Press OK on "Kids mode", tick a folder, press "Start kids mode" and choose a PIN. From then on one press goes in. Going in never asks for the PIN; "For parents" does. Behind it: a time limit for this once or for every time, what may be watched, and "Leave kids mode".
8. Pull out the drive. It disappears from the first page.

With a computer: share a folder, connect the computer to the same network as the TV, and choose "Add device". FilmSofa asks for the user name and password only if the computer wants them.

## Interface description

The "Application UI Description" Samsung asks for with every submission and every update: structure, use cases, every screen with numbered controls, remote keys and languages. Samsung wants its own template filled in, with its structure kept and its instructions and examples taken out. `tools/ui-description.py` does that.

The template belongs to Samsung, so neither it nor the filled file is in this repository. Download it from [this page](https://developer.samsung.com/tv-seller-office/checklists-for-distribution/application-ui-description.html) with a Samsung Account and save it as `.local/samsung-ui-template.pptx`. For a new version of the app, add a row to `REVISIONS` in the script (or change the last one, if Samsung never got it), then:

```bash
SHOTS=1 npx playwright test shots -g "interface document"
python3 tools/ui-description.py   # writes .local/ui-description.pptx; needs: pip install python-pptx==1.0.2
```

The file for 0.1.14 was filled in on 2027-01-01, and the account owner approved it the same day. They had approved the one for 0.1.13, all 51 pages, on 2026-12-29. Since then pages 2 and 4 have other words (version, date, Back during a search), and 12 pages have new pictures: the bar of long pages, the version number, and the clock of the day. It was looked through as a PDF made with LibreOffice, not in PowerPoint. The picture behind the player is a drawing here too.

In short:

| Page | What is there | OK | Back |
| --- | --- | --- | --- |
| First page | Continue watching, Tidy up; Photo frame, Videos, Films, playlists, Edit first page; My devices (USB drives, network devices, Add device); Kids mode; Settings | Plays on, starts playing one after the other, or opens the page | Stops looking for a video, if that is going on; else asks "Exit FilmSofa?". Back or "Stay" returns, "Exit" ends the app |
| Folder | Shuffle, slideshow, add to photo frame, sort order, refresh; folders; videos with length and where you stopped; photos | Opens the folder or the photo, or plays the video | One folder up, to the same place |
| Photo | The photo; its name, date and folder for five seconds; Left and Right change it, Down opens options | Starts and stops the slideshow | The folder or the photo frame page |
| Edit first page | A row for each card, New playlist | Opens the card's page, or asks for a name | First page |
| Photo frame (from Edit first page) | Start; folders, what to show, order, time per photo, photo size, text on the picture, shown or hidden, place | Starts, or opens the choice | Edit first page |
| Player | Title, progress bar, previous, play/pause, next, subtitles, sound, settings | Runs the button; on the bar, jumps to the chosen time | Hides the controls, then ends the video |
| Player settings | Speed, picture shape, subtitle size and timing, play next, from the beginning, playlist | Changes the setting; Left and Right move the subtitles in time | Back to the player |
| Add device | Devices found; search again; "Device not listed?" to type an address | Adds and opens the device | First page |
| Sign in | User name, password, remember | Connects | Closes the keyboard, then the page |
| Kids mode | Half-watched videos, a card for each ticked folder or video, the sofa that picks one, a clock when there is a time limit, For parents | Opens the folder, or plays; For parents asks for the PIN | Asks with two pictures whether to leave the app |
| Settings | FilmSofa without ads (days left of the free month), language, half-watched videos, clear watch history, manage devices, about | Opens the choice | First page |

Remote keys: arrows, OK, Back, Play/Pause, Play, Pause, Stop, Rewind and Fast forward.

- Network lost: a message says so at once. Videos on a USB drive go on.
- Another app in front: the video stops and its place is kept.
- The screen saver is off while a video or a slideshow plays and on again when it is paused or ended.
- Every control has a name for Voice Guide.
