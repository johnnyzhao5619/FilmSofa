"""Fills Samsung's own template for the "Application UI Description", which it asks for with every submission and every update.
Writes .local/ui-description.pptx. Neither file is in the repository: the template belongs to Samsung and can only be downloaded with a Samsung Account, from
https://developer.samsung.com/tv-seller-office/checklists-for-distribution/application-ui-description.html. Save it as .local/samsung-ui-template.pptx
Then: SHOTS=1 npx playwright test shots -g "interface document"   Needs: pip install python-pptx==1.0.2"""
import copy, io, json, pathlib, re
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_THEME_COLOR as T
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt
from PIL import Image, ImageFont

root = pathlib.Path(__file__).resolve().parent.parent
shots, version = root / "dist/shots/ui", json.loads((root / "package.json").read_text("utf-8"))["version"]
# A new row for every submission: file version, date, changes, author, app version.
REVISIONS = [("1.0", "2027-01-01", "First version", "Weijia Zhao", "0.1.14")]
assert REVISIONS[-1][4] == version, "add a row to REVISIONS for this version of the app"

prs = Presentation(root / ".local/samsung-ui-template.pptx"); prs.core_properties.title, prs.core_properties.author = "FilmSofa: Application UI Description", REVISIONS[-1][3]
SECTIONS = ("UI Structure", "Use Cases", "Menus and Functions", "Remote Control Keys", "Language Options")
given = list(prs.slides); title_of = lambda s: s.shapes.title.text_frame.text.strip() if s.shapes.title else ""
COVER, HISTORY = given[1], given[2]; CONTENTS = [s for s in given if title_of(s) == "Contents"]; LAYOUTS = {name: next(s.slide_layout for s in given if title_of(s) == name) for name in SECTIONS}
assert not title_of(COVER) and title_of(HISTORY) == "Revision History" and len(CONTENTS) == len(SECTIONS), "Samsung changed the template"
number = next(p for p in HISTORY.placeholders if p.placeholder_format.type.name == "SLIDE_NUMBER")._element; subtitle = next(p for s in given for p in s.shapes if p.has_text_frame and p.text_frame.text == "Example: Number Labels")._element; made = {name: [] for name in SECTIONS}
LEFT, WIDE, BOTTOM, NAVY, MARK = 0.5, 9.0, 7.05, RGBColor(0x37, 0x49, 0x71), RGBColor(0xC2, 0x18, 0x5B)

def paint(color, value):
    if isinstance(value, RGBColor): color.rgb = value
    else: color.theme_color = value
def style(run, size, bold=False, color=T.TEXT_1): run.font.size, run.font.bold = Pt(size), bold; paint(run.font.color, color)

def write(frame, lines, size, color=T.TEXT_1, align=None, after=0):
    """Lines of text; **bold** at the start of one is a label."""
    frame.word_wrap = True
    for i, line in enumerate(lines):
        p = frame.paragraphs[0] if i == 0 else frame.add_paragraph(); p.space_after = Pt(after)
        if align is not None: p.alignment = align
        for j, part in enumerate(re.split(r"\*\*(.+?)\*\*", line)):
            if part: style(p.add_run(), size, j % 2 == 1, color); p.runs[-1].text = part
def text(slide, x, y, w, h, lines, size=12, name="Text", **more):
    shape = slide.shapes.add_textbox(*(Inches(v) for v in (x, y, w, h))); shape.name = name; f = shape.text_frame
    f.margin_left = f.margin_right = f.margin_top = f.margin_bottom = 0; write(f, lines, size, **more); return shape
def page(section, sub):
    """A slide in the template's own layout for this section. The line under the title says what it is about."""
    slide = prs.slides.add_slide(LAYOUTS[section]); slide.shapes.title.text_frame.text = section; made[section].append(slide)
    body = slide.placeholders[1]._element; body.getparent().remove(body); slide.shapes._spTree.append(copy.deepcopy(number)); slide.shapes._spTree.append(copy.deepcopy(subtitle)); line = slide.shapes[-1]; line.name, line.text_frame.text = "Subtitle", sub; style(line.text_frame.paragraphs[0].runs[0], 18, color=NAVY); return slide

FONTS = {bold: "/System/Library/Fonts/Supplemental/Arial" + (" Bold" if bold else "") + ".ttf" for bold in (False, True)}
def height(value, width, size, bold=False):
    """Inches a text needs in a column of this width, so that nothing runs off a slide unseen."""
    font, lines = ImageFont.truetype(FONTS[bold], 100), 0
    for part in value.split("\n"):
        lines += 1; used = 0.0
        for word in part.split(" "):
            w = font.getlength(word + " ") / 100 * size / 72
            if used and used + w > width - 0.17: lines += 1; used = 0.0
            used += w
    return lines * size * 1.2 / 72 + 0.09
def table(slide, x, y, widths, head, rows, size=9.5, bottom=BOTTOM, first_bold=False):
    shape = slide.shapes.add_table(len(rows) + 1, len(widths), Inches(x), Inches(y), Inches(sum(widths)), Inches(0.3)); shape.name = "Table"; grid, total = shape.table, 0.0
    for i, w in enumerate(widths): grid.columns[i].width = Inches(w)
    for r, row in enumerate([head, *rows]):
        tall = max(height(v, w, size, r == 0 or first_bold and c == 0) for c, (v, w) in enumerate(zip(row, widths, strict=True))); grid.rows[r].height = Inches(tall); total += tall
        for c, value in enumerate(row):
            cell = grid.cell(r, c); cell.margin_left = cell.margin_right = Inches(0.08); cell.margin_top = cell.margin_bottom = Inches(0.04); cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            write(cell.text_frame, value.split("\n"), size, T.BACKGROUND_1 if r == 0 else T.TEXT_1)
            if r == 0 or first_bold and c == 0:
                for run in [run for p in cell.text_frame.paragraphs for run in p.runs]: run.font.bold = True
    assert y + total <= bottom, f"{title_of(slide)}, {rows[0]}: the table ends at {y + total:.2f} in"
    return y + total

def picture(slide, shot, x, y, w, parts, start=1):
    """The screenshot with a number at the left edge of each part. `~` before a name: plain text, the number stands beside it, not on it."""
    places, scale, d = json.loads((shots / f"{shot}.json").read_text("utf-8")), w / 1920, 0.18
    small = io.BytesIO(); Image.open(shots / f"{shot}.png").convert("RGB").resize((1440, 810), Image.LANCZOS).save(small, "JPEG", quality=88, subsampling=0); image = slide.shapes.add_picture(small, Inches(x), Inches(y), width=Inches(w)); image.name = f"Screenshot {shot}"; image._element.nvPicPr.cNvPr.set("descr", f"Screenshot: {shot}")
    for n, part in enumerate(parts, start):
        key = part.lstrip("~"); assert key in places, f"{shot}: no {key}"; px, py, _, ph = places[key]; top, end = max(py, 0), min(py + ph, 1080); assert end > top, f"{shot}: {key} is off the screen"
        cx, cy = x + px * scale - d * (0.65 if part[0] == "~" else 0.4), y + (top + end) / 2 * scale; dot = slide.shapes.add_shape(MSO_SHAPE.OVAL, *(Inches(v) for v in (max(cx - d / 2, x), cy - d / 2, d, d))); dot.name = f"Label {n}"
        dot.fill.solid(); dot.fill.fore_color.rgb = MARK; dot.line.color.theme_color = T.BACKGROUND_1; dot.line.width = Pt(1); f = dot.text_frame; f.margin_left = f.margin_right = f.margin_top = f.margin_bottom = 0; f.word_wrap = False; f.vertical_anchor = MSO_ANCHOR.MIDDLE; write(f, [str(n)], 7.5, T.BACKGROUND_1, PP_ALIGN.CENTER); f.paragraphs[0].runs[0].font.bold = True
HEAD = ("No.", "Element", "Description")
def rows_of(parts, start=1): return [(str(n), name, what) for n, (_, name, what) in enumerate(parts, start)]
def screen(title, shot, note, parts):
    slide = page("Menus and Functions", title); text(slide, LEFT, 1.7, WIDE, 0.4, [note], 11, "Description"); picture(slide, shot, LEFT, 2.1, 5.0, [p[0] for p in parts]); table(slide, 5.6, 2.1, (0.45, 1.1, 2.35), HEAD, rows_of(parts), 9); return slide
def two(title, *sides):
    """Two small screens on one slide: name, picture, note, parts."""
    slide = page("Menus and Functions", title)
    for x, (name, shot, note, parts) in zip((LEFT, 5.1), sides, strict=True): text(slide, x, 1.7, 4.3, 0.5, [f"**{name}{'' if name[-1] == '?' else '.'}** {note}"], 10, "Description"); picture(slide, shot, x, 2.2, 4.0, [p[0] for p in parts]); table(slide, x, 4.55, (0.45, 1.3, 2.55), HEAD, rows_of(parts), 9)

# 1. Title and revisions, on the template's own slides
for place, line in zip(COVER.placeholders, ("FilmSofa", "Content provider: Weijia Zhao"), strict=True): place.text_frame.text = line
for shape in [s for s in HISTORY.shapes if s.has_table]: shape._element.getparent().remove(shape._element)
table(HISTORY, LEFT, 2.12, (0.9, 1.3, 3.2, 1.7, 1.9), ("Version", "Date", "Description", "Author", "Related App Version"), REVISIONS, 11)

# 2. UI structure
slide = page("UI Structure", "Tree of all screens"); text(slide, LEFT, 1.7, WIDE, 0.55, ["Return goes back to the box above, to the same place on it. On the First page it opens “Exit FilmSofa?”, or stops a search for a video. A video also opens the Player from the First page and Private folders; a folder also opens from Private folders."], 11, "Description")
def node(x, y, w, label, dark):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, *(Inches(v) for v in (x, y, w, 0.4))); shape.name = f"Screen {label}"; shape.adjustments[0] = 0.15; shape.shadow.inherit = False; shape.fill.solid(); paint(shape.fill.fore_color, NAVY if dark else T.BACKGROUND_1); shape.line.color.rgb = NAVY; shape.line.width = Pt(0.75)
    f = shape.text_frame; f.margin_left = f.margin_right = Inches(0.03); f.margin_top = f.margin_bottom = 0; f.vertical_anchor = MSO_ANCHOR.MIDDLE; write(f, [label], 9, T.BACKGROUND_1 if dark else T.TEXT_1, PP_ALIGN.CENTER); f.paragraphs[0].runs[0].font.bold = dark; return shape
def join(a, a_side, b, b_side, kind=MSO_CONNECTOR.ELBOW): line = slide.shapes.add_connector(kind, 0, 0, 0, 0); line.begin_connect(a, a_side); line.end_connect(b, b_side); line.line.color.rgb = NAVY; line.line.width = Pt(1); line.name = "Path"
TREE = [("Folder", ["More", "Add to a playlist", "Where to start?", "Sign in"]), ("Player", ["Subtitles", "Sound", "Player settings", "Playback speed", "Playlist"]), ("Photo", ["Slideshow options", "Photo frame show"]), ("Edit first page", ["New playlist", "Photo frame page", "Playlist page", "Playlist name", "Folders to show", "Add a folder", "Choose folders"]),
        ("Add device", ["Device not listed?"]), ("Settings", ["Choice panel", "Clear watch history", "Manage devices", "About", "Kids mode page", "Usual time"]), ("Private", ["PIN", "Private folders"]), ("Kids mode", ["Children’s first page", "Children’s folder", "Clock", "PIN", "For parents", "Time for a rest", "Leave the app?"])]
top = node(4.2, 2.3, 1.6, "First page", True); step = WIDE / len(TREE)
join(top, 1, node(2.3, 2.3, 1.4, "Exit FilmSofa?", False), 3, MSO_CONNECTOR.STRAIGHT); join(top, 3, node(6.3, 2.3, 1.4, "Tidy up", False), 1, MSO_CONNECTOR.STRAIGHT)
for i, (name, below) in enumerate(TREE):
    x = LEFT + i * step; parent = node(x + 0.02, 3.0, step - 0.08, name, True); join(top, 2, parent, 0)
    for k, label in enumerate(below): child = node(x + 0.17, 3.55 + k * 0.49, step - 0.21, label, False); join(parent, 1, child, 1)

slide = page("UI Structure", "How to get from screen to screen")
table(slide, LEFT, 1.75, (1.6, 3.9, 3.5), ("From", "Press OK on", "Opens"), [
    ("First page", "A video under “Continue watching”; Videos, Films or a playlist", "Player"), ("First page", "Photo frame", "Photo frame show"), ("First page", "Tidy up / Edit first page / Add device / Settings", "The screen with that name"),
    ("First page", "A USB drive, NAS or computer under “My devices”", "Folder. A computer that wants a password: Sign in, then Folder"), ("First page", "Private (shown once a folder was made private)", "PIN, then Private folders"), ("First page", "Kids mode", "Children’s first page. The first time: Choose folders, then a new PIN"), ("First page", "Return key", "Exit FilmSofa?"),
    ("Folder", "A folder / a photo / a video", "Folder / Photo / Player (or “Where to start?” if set so in Settings)"), ("Folder", "Slideshow / More", "Photo frame show with this folder / More"), ("Photo", "Down key", "Slideshow options"),
    ("Player", "Subtitles / Sound / Settings", "The panel with that name. Settings leads to Playback speed and Playlist"), ("Edit first page", "A card / New playlist", "The page of that card / New playlist"), ("Photo frame or playlist page", "Folders to show, then Add a folder, then a device", "Choose folders"),
    ("Settings", "Kids mode / Private folders / any other line", "Kids mode page / PIN / a panel with choices"), ("Children’s pages", "The clock / For parents", "Clock / PIN, then For parents")], 9.5)

# 3. Use cases
slide = page("Use Cases", "What testers need to know")
text(slide, LEFT, 1.7, WIDE, 0.4, ["FilmSofa plays the viewer’s own videos and photos. It has no catalogue, no server and no user account of its own, so a USB drive is all that is needed for a test."], 11, "Description")
table(slide, LEFT, 2.1, (2.4, 6.6), ("Feature", "Information"), [
    ("User login", "None. FilmSofa has no sign-up and no account. “Sign in” asks for the user name and password that the viewer set on their own computer or NAS, and only if that device wants them."),
    ("Device activation", "None."), ("In-app purchases", "None. This version is free, shows no advertisements and sells nothing. Settings explains that a few advertisements may come after the first 30 days."), ("Gaming", "Not a game."), ("Smart View mobile integration", "None. There is no mobile app."), ("Geolocation or IP-restricted access", "None. The app only talks to devices in the same home network and uses no location."),
    ("To prepare: USB drive", "Format a drive as FAT32, exFAT or NTFS. Copy a folder with three videos (MP4 or MKV) and a folder with some photos (JPEG) onto it. For subtitles put film.srt beside film.mp4."),
    ("To prepare: computer (optional)", "Share a folder with videos on a Windows or macOS computer, with a user name and password. Connect it to the same network as the TV."),
    ("To prepare: NAS (optional)", "Turn on the media server (DLNA) of a NAS in the same network. It needs no password.")], 10.5, first_bold=True)
CASES = [
    ("Browse the menus", ["The First page has rows with Continue watching, Photo frame, Videos, playlists and devices, and at the top Kids mode and Settings. The arrow keys move the mark.", "Press OK on “Settings”. The Settings screen opens.", "Press Up or Down to move from line to line. OK opens the choices of a line.", "Press Return to close them, and Return again to go back to the First page. The mark is on “Settings” again.", "Press Return on the First page. “Exit FilmSofa?” opens. “Stay” goes back, “Exit” ends the app."]),
    ("Play a video from a USB drive", ["Plug the drive into the TV. “USB drive” appears under “My devices” on the First page within a few seconds.", "Press OK on “USB drive”. The Folder screen opens.", "Press OK on a folder, then on a video. The Player opens and the video plays.", "Press OK to pause, OK again to go on. Left and Right choose another place, OK jumps there.", "Press Return once to hide the controls, once more to go back to the Folder screen."]),
    ("Go on with a half-watched video", ["Play a video for a minute, then press Return until the First page is shown.", "The video now stands under “Continue watching” with the time that is left.", "Press OK on it. It goes on from the same place.", "To take it off the row, press OK on “Tidy up” and then on its name. The file itself is not touched."]),
    ("Connect a computer or NAS", ["On the First page press OK on “Add device”. FilmSofa looks for devices in the home network.", "Press OK on the name of the device. If it is missing, choose “Device not listed?” and type its network address.", "If the Sign in panel appears, enter the user name and password of that computer and press “Connect”.", "The Folder screen shows the shared folders. From now on the device stands under “My devices”."]),
    ("Choose sound, subtitles and speed", ["While a video plays, press Up or Down. The controls appear.", "Press OK on “Subtitles” or “Sound” and choose a track.", "Press OK on “Settings” for speed, picture shape, subtitle size and subtitle timing.", "Choose “Play all videos this way” to keep the speed, sound and subtitle language for every video."]),
    ("Look at photos", ["Open a folder with photos from the USB drive. Small pictures appear.", "Press OK on one. It fills the screen; its name and folder show for five seconds.", "Left and Right change the photo. OK starts and stops the slideshow.", "Down opens “Slideshow options”. Return goes back to the folder."]),
    ("Use the TV as a photo frame", ["On the First page press OK on “Photo frame”. All photos play one after the other.", "Press Return to end it.", "To choose folders, order and time per photo, press OK on “Edit first page” and then on “Photo frame”."]),
    ("Make a playlist", ["On the First page press OK on “Edit first page”, then on “New playlist”.", "Choose a ready name or “Type a name…”.", "Press OK on a device, then tick folders or videos with OK. Right opens a folder.", "Press OK on “Start” to play it, or Return to finish. The playlist has its own card on the First page."]),
    ("Let children watch (kids mode)", ["On the First page press OK on “Kids mode”. The first time, tick what children may watch and press “Start kids mode”.", "Choose a 4-digit PIN and enter it twice.", "The children’s first page shows only what was ticked. OK plays or opens it.", "For a time limit, press OK on “For parents”, enter the PIN and choose “Usual time”.", "To end kids mode, press OK on “For parents”, enter the PIN and choose “Leave kids mode”."]),
    ("Make a folder private", ["Open a folder, press OK on “More” and then on “Make private”. The first time, choose a PIN.", "The folder is gone from all lists.", "On the First page press OK on “Private” and enter the PIN to open it."]),
    ("Change the language", ["On the First page press OK on “Settings”, then on “Language”.", "Choose “Same as the TV”, 简体中文, English, Español, Français, 日本語 or 한국어. The app changes at once."]),
]
for i, (name, steps) in enumerate(CASES, 1): table(page("Use Cases", f"{i}. {name}"), LEFT, 1.85, (0.7, 8.3), ("Step", "What to do, and what happens"), [(str(n), what) for n, what in enumerate(steps, 1)], 14)

# 4. Menus and functions
screen("First page", "home", "The start of the app. Without half-watched videos the first row is not there.", [("~.brand", "Name", "Not clickable."), ("#home-kids", "Kids mode", "Starts kids mode."), ("#home-private", "Private", "Asks for the PIN and opens the private folders. Only there if a folder was made private."), ("#home-settings", "Settings", "Opens Settings."), ("#recent-0", "Continue watching", "A half-watched video with the time left. Plays it from there."), ("#recent-tidy", "Tidy up", "Takes videos off this row."), ("#home-frame", "Photo frame", "Shows photos one after the other."), ("#home-videos", "Videos", "Plays all or the chosen videos one after the other."), ("#home-list-1", "Playlist", "Plays the viewer’s own playlist."), ("#home-set", "Edit first page", "Opens the page for these cards."), ("#device-removable_sda1", "Devices", "A USB drive, NAS or computer. Opens its folders."), ("#device-add", "Add device", "Looks for devices in the home network.")])
two("First page, first start and exit", ("First start", "first-start", "Shown as long as there is neither a drive nor a device.", [("#device-add", "Add device", "Looks for devices in the home network."), ("~.hints", "Two ways to start", "Help text, not clickable.")]), ("Exit FilmSofa?", "exit", "Opens with the Return key on the First page. Return closes it again.", [("#exit-0", "Exit", "Ends the app."), ("#exit-1", "Stay", "Back to the First page.")]))
two("Tidy up, and where to start", ("Tidy up", "tidy", "Opens from the “Continue watching” row.", [("#tidy-all", "Clear all", "Takes all videos off the row."), ("#tidy-0", "A video", "Takes this video off the row. The file is not touched.")]), ("Where to start?", "resume", "Only if “Half-watched videos” in Settings is set to “Ask me each time”.", [("#resume-0", "Continue from …", "Plays from the place where the viewer stopped."), ("#resume-1", "Play from the beginning", "Plays from the start.")]))
screen("Folder", "folder", "The content of a USB drive, a shared folder or one of their folders.", [("~h1", "Title", "Name of the device or folder. Not clickable."), ("~.status", "Content", "Number of folders, videos and photos. Not clickable."), ("#files-random", "Shuffle", "Plays the videos in here in random order."), ("#files-slides", "Slideshow", "Shows the photos in here one after the other. Only if there may be photos."), ("#files-more", "More", "Opens the More panel."), ("#file-0", "Folder", "Opens the folder."), ("#file-4", "Video", "Plays the video. Its length and the place where the viewer stopped show at the right once known.")])
screen("Folder with covers", "covers", "On a NAS whose media server has pictures, videos are shown with covers.", [("#files-random", "Shuffle", "Plays the videos in here in random order."), ("#files-order", "Sorted by name / Newest first", "Changes the order."), ("#files-more", "More", "Opens the More panel."), ("#file-0", "Watched video", "Shows where the viewer stopped. Plays it."), ("#file-1", "Video", "Title, length and quality. Plays it.")])
two("Folder, More and Sign in", ("More", "folder-more", "Which lines are there depends on the folder. “Add to photo frame” comes with photos.", [("#files-more-0", "Add to a playlist", "Puts the folder into a playlist."), ("#files-more-1", "Make private", "Hides the folder behind the PIN."), ("#files-more-2", "Refresh", "Reads the folder again.")]), ("Sign in", "sign-in", "Only for a computer or NAS that wants a password.", [("#sign-in-user", "User name", "Opens the TV keyboard."), ("#sign-in-password", "Password", "Opens the TV keyboard."), ("#sign-in-remember", "Remember sign-in", "On: kept encrypted on this TV. Off: forgotten when the app closes."), ("#sign-in-connect", "Connect", "Signs in and opens the folders.")]))
screen("Photos", "photos", "A folder with photos.", [("~h1", "Title", "Name of the folder. Not clickable."), ("~.status", "Content", "Number of photos. Not clickable."), ("#files-slides", "Slideshow", "Shows the photos one after the other."), ("#files-more", "More", "Opens the More panel."), ("#file-0", "Photo", "Shows the photo on the whole screen.")])
two("Photo", ("Photo", "photo", "Left and Right change it, OK starts and stops the slideshow, Down opens the options.", [("~.photo-name", "Name", "Not clickable. Hidden after five seconds."), ("~.photo-facts", "Date, folder, number", "Not clickable. Hidden after five seconds."), ("~.photo-hint", "Help", "Which keys do what. Not clickable.")]), ("Slideshow options", "photo-options", "Each line opens a list of choices.", [("#photo-options-0", "Time per photo", "5 seconds to 30 minutes."), ("#photo-options-1", "Photo size", "Whole photo or fill the screen."), ("#photo-options-2", "Text on the picture", "Clock, date and folder, both or none.")]))
two("Photo frame", ("Photo frame show", "show", "Same keys as for a photo. The screen saver stays off while it runs.", [("~.photo-clock", "Clock", "Not clickable."), ("~.photo-about", "Date taken and folder", "Not clickable.")]), ("Folders to show", "folders", "Opens from the page of the photo frame, films or a playlist.", [("#frame-places-0", "Add a folder", "Opens the list of devices."), ("#frame-places-1", "A chosen folder", "Takes it off the list. The files are not touched.")]))
screen("Player", "player", "The controls hide after five seconds. With hidden controls: OK pauses, Left and Right jump, Up and Down show the controls.", [("~.tv-player-title", "Title", "Not clickable."), ("~.tv-player-badge", "Number", "Which video of how many. Not clickable."), ("#player-timeline", "Position", "Left and Right choose a place, 10 seconds a step and more when held. OK jumps there."), ("~.tv-player-time", "Time", "Place and length. Not clickable."), ("#nas-previous", "Previous", "Plays the previous video."), ("#nas-toggle", "Pause / Play", "Stops the video and goes on."), ("#nas-next", "Next", "Plays the next video."), ("#nas-subtitles", "Subtitles", "Opens the list of subtitles."), ("#nas-audio", "Sound", "Opens the list of sound tracks."), ("#player-more", "Settings", "Opens the player’s settings.")])
two("Player, subtitles and sound", ("Subtitles", "player-subtitles", "Subtitles inside the video or in a file beside it.", [("#nas-track-off", "No subtitles", "Turns subtitles off."), ("#nas-track-0", "A track", "Shows these subtitles.")]), ("Sound", "player-sound", "The sound tracks of the video.", [("#nas-track-0", "A track", "Language and kind. The tick marks the one that plays. Changes to it.")]))
screen("Player settings", "player-settings", "Opens with “Settings” in the Player. The video goes on.", [("#nas-rate", "Speed", "Opens the list of speeds."), ("#nas-picture", "Picture", "Original shape or fill the screen."), ("#nas-caption-size", "Subtitle size", "Small, medium or large."), ("#nas-subtitle-shift", "Subtitle timing", "Left and Right move the subtitles in time. OK sets them back."), ("#nas-automatic", "Play the next video", "On or off."), ("#nas-keep", "Play all videos this way", "Keeps speed, sound and subtitle language for every video. “This is how all videos play”: it is so already."), ("#nas-restart", "Play from the beginning", "Starts the video again."), ("#nas-playlist", "Playlist", "Opens the list of videos.")])
two("Player, speed and playlist", ("Playback speed", "player-speed", "0.5× to 2×. The tick marks the speed now.", [("~h2", "Title", "Not clickable."), ("#vod-rate-0_5", "A speed", "Plays at this speed."), ("#vod-rate-1", "The speed now", "Marked with a tick.")]), ("Playlist", "player-list", "The videos of the folder or playlist.", [("~h2", "Place in the list", "Not clickable."), ("#nas-play-0", "Video now", "Marked with a tick."), ("#nas-play-1", "Another video", "Plays it.")]))
screen("Edit first page", "cards", "What the cards under “Play one after the other” play, and which are shown.", [("~h1", "Title", "Not clickable."), ("~.status", "Help", "Not clickable."), ("#card-photos", "Photo frame", "Opens its page."), ("#card-videos", "Videos", "Opens its page."), ("#card-films", "Films", "Opens its page. “Hidden”: not on the First page."), ("#card-list-1", "A playlist", "Opens its page."), ("#list-add", "New playlist", "Opens the list of names.")])
screen("Photo frame page", "frame", "Videos and Films have the same page with fewer lines. “Place on the first page” follows below the last line and moves the card.", [("#frame-start", "Start", "Starts the photo frame."), ("#frame-places", "Folders to show", "Opens the list of chosen folders."), ("#frame-kinds", "What to show", "Photos, videos or both."), ("#frame-order", "Order", "Shuffle everything, random folders, or by name."), ("#frame-seconds", "Time per photo", "5 seconds to 30 minutes."), ("#frame-fit", "Photo size", "Whole photo or fill the screen."), ("#frame-words", "Text on the picture", "Clock, date and folder, both or none."), ("#frame-shown", "Show on the first page", "On or off.")])
screen("Playlist page", "list", "Opens from Edit first page.", [("~h1", "Title", "Name of the playlist. Not clickable."), ("#frame-start", "Start", "Plays the playlist."), ("#frame-places", "Folders to show", "Opens the list of chosen folders and videos."), ("#frame-order", "Order", "Shuffle, or by name without those already watched."), ("#frame-name", "Playlist name", "Opens the field for the name."), ("#frame-shown", "Show on the first page", "On or off."), ("#frame-at", "Place on the first page", "Moves the card."), ("#frame-delete", "Delete the playlist", "Asks first. The video files are not touched.")])
two("Playlist, new and name", ("New playlist", "new-list", "Ready names, because typing with a remote is slow.", [("#list-new-0", "A ready name", "Makes the playlist and asks for its folders."), ("#list-new-4", "Type a name…", "Opens the field for the name.")]), ("Playlist name", "list-name", "", [("#list-name", "Name", "Opens the TV keyboard."), ("#list-save", "Save", "Keeps the name.")]))
two("Choose folders", ("Add a folder", "pick-device", "Opens from “Folders to show”.", [("#frame-device-0", "USB drive", "Opens Choose folders for it."), ("#frame-device-1", "Another device", "Opens Choose folders for it.")]), ("Choose folders", "pick", "OK ticks, Right opens a folder, Return when done.", [("#pick-start", "Start", "Plays what is ticked."), ("#pick-whole", "Everything", "Ticks the whole device or folder."), ("#pick-0", "A folder", "Ticks it. Right opens it."), ("#pick-4", "A video", "Ticks it.")]))
two("Add device", ("Add device", "add", "Lists the devices found in the home network.", [("~.status", "Help", "How far the search is, then “Choose a device”. Not clickable."), ("#add-found-0", "A device", "Adds it and opens its folders."), ("#add-again", "Search again", "Looks once more."), ("#add-missing", "Device not listed?", "Opens the field for an address.")]), ("Device not listed?", "address", "For a device that the search does not find.", [("#manual-address", "Address", "Opens the TV keyboard."), ("#manual-connect", "Connect", "Adds the device and opens its folders.")]))
screen("Settings", "settings", "“Manage devices” and “About” with the version number follow below the last line.", [("#settings-full", "FilmSofa without ads", "How many days of the free month are left. Explains what comes after it. Nothing can be bought in this version."), ("#settings-language", "Language", "Opens the list of languages."), ("#settings-resume", "Half-watched videos", "Continue, ask, start again, or do not remember."), ("#settings-rate", "Playback speed", "How every video starts."), ("#settings-sound", "Sound language", "How every video starts."), ("#settings-subtitles", "Subtitle language", "How every video starts, or no subtitles."), ("#settings-kids", "Kids mode", "Opens the Kids mode page."), ("#settings-private", "Private folders", "Asks for the PIN and opens them."), ("#settings-clear", "Clear watch history", "Asks first.")])
two("Settings, choices and history", ("Choice panel", "settings-resume", "Language, speed, sound and subtitle language have the same panel.", [("#resume-mode-0", "The choice now", "Marked with a tick."), ("#resume-mode-1", "Another choice", "Takes it and closes the panel.")]), ("Clear watch history", "settings-clear", "", [("#clear-0", "Cancel", "Changes nothing."), ("#clear-1", "Clear", "Removes the saved places. The video files are not touched.")]))
two("Settings, devices and about", ("Manage devices", "settings-devices", "", [("#manage-0", "A device", "Asks whether to remove it. Its files are not touched.")]), ("About", "settings-about", "Version, privacy in short, and where the source code is.", [("~h2", "Version", "Not clickable."), ("#about-0", "Back", "Closes the panel.")]))
two("Private folders", ("PIN", "pin", "Chosen the first time and entered twice. Later the same keys ask for it.", [("~.pin-dots", "Digits entered", "Not clickable."), ("#pin-1", "Digits", "Enter the PIN."), ("#pin-delete", "Delete", "Takes back the last digit.")]), ("Private folders", "private", "Opens after the PIN.", [("#private-0", "A private folder", "Opens it."), ("#private-edit", "Add a folder", "Opens the list of devices, then Choose folders."), ("#private-pin", "Change the PIN", "Asks for a new one twice.")]))
screen("Kids mode page", "kids-set", "Opens from Settings.", [("~h1", "Title", "Not clickable."), ("~.status", "Help", "Not clickable."), ("#frame-start", "Start kids mode", "Opens the children’s first page."), ("#frame-places", "Choose what may be watched", "Opens the list of chosen folders and videos."), ("#frame-pin", "PIN to leave", "Chooses a new PIN."), ("#frame-minutes", "Usual time", "No limit, or 15 minutes to 2 hours a day."), ("#frame-order", "Order", "For the button that picks a video.")])
screen("Children’s first page", "kids", "Only what was ticked is here. Settings, devices and all other folders are out of reach.", [("#kids-pick", "Let me pick for you", "Plays a video from what was ticked."), ("#kids-clock", "Clock", "Shows how much time is left. Only with a time limit."), ("#kids-leave", "For parents", "Asks for the PIN, then opens For parents."), ("#kids-0", "A folder or video", "Opens or plays it.")])
two("Children’s folder and clock", ("Children’s folder", "kids-folder", "The player for children has only Previous, Pause and Next.", [("#kids-back", "Back", "To the children’s first page."), ("#files-random", "Let me pick for you", "Plays a video from this folder."), ("#kids-clock", "Clock", "Shows how much time is left."), ("#file-0", "A folder or video", "Opens or plays it.")]), ("Clock", "kids-clock", "Comes when a time begins, leaves after seven seconds, and opens from the small clock.", [("#kids-clock-big", "Clock", "The yellow part is the time left. Closes the clock."), ("~.kids-until", "Time left in words", "Not clickable.")]))
two("Kids mode, for parents", ("For parents", "kids-parents", "Opens after the PIN.", [("#kids-more-0", "How long this time", "A time from now, only this once."), ("#kids-more-1", "Usual time", "The limit for every day."), ("#kids-more-2", "Choose what may be watched", "Opens the chosen folders."), ("#kids-more-3", "Back", "Back to the children’s page."), ("#kids-more-4", "Leave kids mode", "Opens the First page.")]), ("Usual time", "kids-minutes", "Counts only while a video plays. A video that is nearly over still ends.", [("#kids-minutes-0", "The choice now", "Marked with a tick."), ("#kids-minutes-1", "Another time", "Takes it.")]))
two("Kids mode, end", ("Time for a rest", "kids-rest", "When the time is up, nothing plays until the next day or until the PIN is entered.", [("~h1", "Message", "Not clickable."), ("#kids-leave", "For parents", "Asks for the PIN, then opens For parents.")]), ("Leave the app?", "kids-exit", "The Return key on the children’s first page. Pictures for those who cannot read.", [("#exit-1", "Stay", "Back to the children’s page."), ("#exit-0", "Exit", "Ends the app. Next time it starts in kids mode again.")]))

# 5. Remote control keys. The first two lines are Samsung's and stay as they are.
slide = page("Remote Control Keys", "In the player, with photos and on all other screens"); text(slide, LEFT, 1.7, WIDE, 0.4, ["Return and Exit are not changed. On the First page, Return asks “Exit FilmSofa?”. Every control has a name for Voice Guide."], 11, "Description")
table(slide, LEFT, 2.1, (1.7, 4.7, 2.6), ("Key", "Action", "Remarks"), [("RETURN", "Move to previous page.\nGame applications must show a confirmation popup.", "Mandatory. Do not modify."), ("EXIT", "Close the application and show the TV broadcast channel.\nGame applications must show a confirmation popup.", "Mandatory. Do not modify."),
    ("ENTER (OK)", "**Video:** pauses and goes on, or runs the marked button.\n**Photo:** starts and stops the slideshow.", "Other screens: opens or changes the marked line"), ("UP/DOWN", "**Video:** show the controls, then move between them.\n**Photo:** Up shows its name, Down opens Slideshow options.", "Other screens: move the mark"), ("LEFT/RIGHT", "**Video:** choose another place, 10 seconds a step and more when held. OK jumps there, Return cancels.\n**Photo:** previous and next.", "Other screens: move the mark"),
    ("PLAY/PAUSE, PLAY, PAUSE", "**Video:** goes on or pauses.\n**Photo:** starts and stops the slideshow.", ""), ("REWIND, FAST FORWARD", "**Video:** choose an earlier or later place.\n**Photo:** previous and next.", ""), ("STOP", "**Video:** ends it.\n**Photo:** closes it.", ""), ("VOLUME, CHANNEL, COLOR KEYS", "No action in the app.", "")], 10, first_bold=True)

# 6. Language options
slide = page("Language Options", "Six languages, changed in Settings"); text(slide, LEFT, 1.7, WIDE, 0.4, ["FilmSofa speaks six languages. It starts in the language of the TV, and in English if the TV is set to another one."], 11, "Description"); picture(slide, "settings-language", LEFT, 2.1, 5.0, [f"#language-{n}" for n in range(7)])
table(slide, 5.6, 2.1, (0.45, 1.4, 2.05), HEAD, [("1", "Same as the TV", "Follows the language set on the TV."), ("2", "简体中文", "Simplified Chinese"), ("3", "English", "English"), ("4", "Español", "Spanish"), ("5", "Français", "French"), ("6", "日本語", "Japanese"), ("7", "한국어", "Korean")], 10)
text(slide, LEFT, 5.2, WIDE, 1.5, ["**To switch the application language:**", "1. On the First page, press OK on “Settings”.", "2. Press OK on “Language”.", "3. Press OK on the language you want. The app changes at once and keeps the choice."], 12, "How to change", after=4)

# The template's order: cover, history, then for each section the page of contents and its slides. Its instructions and examples go, as it asks.
order = [COVER, HISTORY, *(s for contents, name in zip(CONTENTS, SECTIONS) for s in (contents, *made[name]))]; ids = prs.slides._sldIdLst; entry = {prs.part.related_part(e.rId): e for e in ids}
for part, e in entry.items():
    ids.remove(e)
    if part not in [s.part for s in order]: prs.part.drop_rel(e.rId)
for n, slide in enumerate(order, 1):
    ids.append(entry[slide.part])
    for field in slide._element.iter(qn("a:fld")): field.find(qn("a:t")).text = str(n)
everything = "".join(t.text or "" for s in prs.slides for t in s._element.iter(qn("a:t"))); assert len(prs.slides) == len(order) and "example only" not in everything and "Instructions" not in everything
assert not [s for s in prs.slides for c in s._element.iter(qn("a:srgbClr")) if c.get("val") == "94C46F"], "green text of the template is left"

used = {s.name.split(" ", 1)[1] for slide in prs.slides for s in slide.shapes if s.name.startswith("Screenshot ")}; left = {p.stem for p in shots.glob("*.png")} - used - {"settings-end"}; assert not left, f"screens without a slide: {left}"
out = root / ".local/ui-description.pptx"; prs.save(out); print(f"{len(prs.slides)} slides, {out.stat().st_size // 1000} kB → {out.relative_to(root)}")
