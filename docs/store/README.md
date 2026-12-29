# Samsung store material

Texts and pictures for Samsung Seller Office. The account owner registers, accepts the terms and submits.

## Listing

**Name:** FilmSofa

**Short description:** Plays your own videos and photos from a USB drive, a NAS or a shared computer folder.

**Description:**

Sit down, pick up the remote and watch your own videos.

- Plug in a USB drive and it appears on the first page. Three presses of OK and the video plays.
- FilmSofa finds the NAS and computers in your home network by itself. No addresses to type.
- "Continue watching" takes you back to where you stopped, with one press.
- The next episode starts by itself, with the same subtitles, sound and speed.
- Subtitles inside the video or in a file next to it, with size and timing you can change.
- Choose the sound track, playback speed from 0.5× to 2×, and picture shape. Shuffle a whole folder.
- Browse your photos, or let the TV be a photo frame. One press starts it; choose folders, order and time per photo if you like.
- Playlists: name one, add folders or videos, and it gets its own card on the first page. Hide or move any card.
- If a device is off, the first page says so and the rest still plays. If it goes away in the middle, the app reconnects and goes on from the same place.
- Kids mode: big picture cards with only the videos you ticked, a time limit you set, and a PIN for the way out.
- Folders you make private open only with the PIN.
- English, Simplified Chinese, French, Japanese and Korean.

FilmSofa contains no films or channels. It only reads your files and collects no data. Open source under the MIT License.

Free for 30 days with no ads. After that everything stays free with a few ads, or pay once to remove them for good. Kids mode and the photo frame never show ads.

**Category:** Video. **Works with an external device:** yes, a USB drive, NAS or computer with the viewer's own videos. **Privacy policy:** [PRIVACY.md](../../PRIVACY.md)

**First release:** United States, TVs from 2021 on (Tizen 6.0 and later).

**Price:** Free. This version counts the free month and explains it in Settings. It shows no ads and sells nothing yet, so its form says no to in-app purchase and to third-party billing. Leave "or pay once to remove them for good" out of the description until paying is switched on.

### When paying is switched on

The question after the free month, the page with the code for the phone and the card on the first page are in the app, but stay hidden until all of this is done:

1. Ask Samsung whether paying on the phone after scanning a code is allowed. Until they say yes, do not submit it.
2. The payment provider and the unlock service run. The app expects what `tests/unlock-service.ts` answers; the service signs with its own private key, which never goes into this repository.
3. In `app/index.html`: the service's address in `unlock-service` and at the end of `connect-src`, its public key in `unlock-key`. A test fails if one of the three is missing.
4. `PRIVACY.md`: FilmSofa goes to the internet only when somebody chooses to pay or to restore; the payment provider handles the payment; the unlock service keeps a random number for this and deletes it after 24 hours.
5. This page: the full description above, the buying page as the fourth screenshot with its price (Kids mode moves to an earlier place), and "3rd Party Billing" in the form.
6. Ads come in the same version or soon after: the question says "now with a few ads". Samsung's terms ask for the TV's advertising ID with every ad, so `PRIVACY.md`, "collects no data" above and the app's About text change first. The rules are in [the plan](../PLAN.md), section 14.
7. Buy and restore once with the real service, a real phone and a real payment. On a TV (Tizen 10) this was tried only with a stand-in for the service.
8. After every quarter, within 30 days: report active users and sales by territory to Samsung, then pay its 30% within 30 days of the invoice. The account owner does this.

## Pictures

`node tools/store-art.mjs` draws them all again. The screenshots show the real interface with drawn sample pictures. The picture behind the player controls is also a drawing, so replace `screenshot-2-player.jpg` with one taken on a TV before submitting.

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

`ui-description.pptx` is the "Application UI Description" Samsung asks for with every submission and every update: structure, use cases, and every screen with numbered controls. For a new version of the app, add a row to `REVISIONS` in `tools/ui-description.py`, then:

```bash
SHOTS=1 npx playwright test shots -g "interface document"
python3 tools/ui-description.py   # needs: pip install python-pptx==1.0.2
```

It follows the parts Samsung lists, but it is not in Samsung's own template file, which can only be downloaded with a Samsung Account. Move the slides into that template before submitting. The picture behind the player is a drawing here too.

In short:

| Page | What is there | OK | Back |
| --- | --- | --- | --- |
| First page | Continue watching, Tidy up; Photo frame, Videos, Films, playlists, Edit first page; My devices (USB drives, network devices, Add device); Kids mode; Settings | Plays on, starts playing one after the other, or opens the page | Asks "Exit FilmSofa?". Back or "Stay" returns, "Exit" ends the app |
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
