# SocialGrab — everything about the plugin

**Current version:** 0.5.2 · **Price:** FREE (never sold) · **Made by:** Abgeez · © 2026 Abgeez

---

## 1. One-line pitch

**Paste a link. Get the clip in Premiere.**
SocialGrab is a free panel for Adobe Premiere Pro. It downloads video, audio or subtitles from YouTube, TikTok, Facebook and Instagram links and imports them into your project, and can place them on your timeline.

## 2. Who it is for

- Video editors in Ethiopia and everywhere who use Premiere Pro.
- Editors who work in **Amharic** and English.
- People on older computers and older Premiere versions (2019+).

## 3. The problem it solves

Without SocialGrab, an editor has to:
1. open a website or app to download the clip,
2. wait, convert the file to a format Premiere likes,
3. find the file in Downloads,
4. import it, then drag it to the timeline.

With SocialGrab, all of that happens in one panel, inside Premiere.

## 4. Features

| Feature | What it does |
|---|---|
| Paste any link | YouTube, TikTok, Facebook, Instagram |
| 3 modes | **Video**, **Audio** (music/voice only), **Subtitle** |
| Quality picker | Choose the resolution (e.g. 1080p, 4K) or audio quality |
| Subtitle languages | Auto-detects available languages, incl. **Amharic** |
| Straight to timeline | Optional switch: adds the clip at the playhead |
| Progress + cancel | Live %, size, speed and time left; cancel any time |
| News bar | Shows updates, announcements and adverts only when there are some |
| One-click installer | Windows .exe, online and offline editions; no Python, no command line |
| Premiere 2019+ | Works on Premiere Pro 2019 up to the newest version |
| 100% free | No account, no payment |

## 5. How it works (for the user)

1. Open **Window → Extensions → SocialGrab** in Premiere.
2. Paste a link and press **Find**.
3. Pick **Video / Audio / Subtitle** and the quality or language.
4. (Optional) turn on **Add to timeline**.
5. Press **Download**. Done — the file is imported.

## 6. How it works (technical)

| Part | Technology |
|---|---|
| Panel | Adobe CEP panel (CSXS 9.0), HTML/CSS/JS (ES5 for Chromium 57), Node.js enabled |
| Premiere control | ExtendScript (ES3) — import file, insert at playhead |
| Downloader | yt-dlp + ffmpeg (LGPL build) + Deno, in the panel's `bin` folder |
| Installer | C# WinForms (.NET 4.8), modern dark UI, DPI-aware, warns if Premiere is open |
| Fast tool download | Cloudflare R2 mirror (GitHub as backup), resumable downloads |
| Server | Cloudflare Worker + D1 database |
| Admin | Private Telegram bot (owner only) |

Install location: `%APPDATA%\Adobe\CEP\extensions\SocialGrab`

## 7. Installers

- **Online installer** — small. Downloads yt-dlp, ffmpeg and Deno from the fast R2 mirror.
- **Offline installer** — bigger. Everything is inside; works without internet.
- Both: modern dark window, Premiere-is-open warning, progress, Stop button, Uninstall.

## 8. Telegram admin bot (owner only)

| Command | What it does |
|---|---|
| `/start`, `/myid` | Shows your Telegram ID |
| `/help` | All commands |
| `/stats` | Users today / total, versions, Premiere years |
| `/announce <text> <link>` | Show an announcement bar (link optional) |
| `/unannounce` | Remove it |
| `/setversion x.y.z <link>` | Tell users a new version is available |
| `/noversion` | Remove the update notice |
| `/status` | What is live now |
| `/refresh <minutes>` | How often panels check for news (1–120, default 3) |
| `/ad <text> <link>` | New advert (send a photo with this as caption to add a picture) |
| `/ads` | List adverts with 🗑 Delete buttons and click counts |
| `/editad <n> …` | Change text, link or picture (`nophoto` removes the picture) |
| `/delad [n]` | Delete an advert (aliases: `/deletead`, `/removead`, `/delete`, `/remove`) |

The panel bar shows: **update → announcement → advert**, and is hidden when empty. It refreshes live.

## 9. Privacy

- No account, no login, no email.
- The panel sends only: a random install ID, the plugin version and the Premiere version — for counting users.
- No video links, file names or personal data are sent to our server.
- Secrets (bot token, webhook key) live only in Cloudflare Secrets, never in the code.

## 10. FAQ

**Is it really free?** Yes. It will stay free.
**Which Premiere versions?** 2019 and newer, on Windows.
**Do I need Python?** No. The installer sets up everything.
**Mac?** Not yet.
**Can I download private videos?** SocialGrab is made for public links.
**Whose content can I download?** Only download content you own or have permission to use.

## 11. Version history (short)

| Version | Highlights |
|---|---|
| 0.1.x | First working panel: paste link, download |
| 0.2.x | Video / Audio / Subtitle modes, timeline import |
| 0.3.0 | Auto subtitle languages, quality picker, modern UI |
| 0.4.x | .exe installers (online/offline), DPI fix, R2 fast download, Premiere warning |
| 0.5.0–0.5.2 | Cloudflare Worker + Telegram bot, news bar, adverts with pictures, live refresh, delete buttons |

The full, confirmed history is in `PROJECT_LOG.md` (same folder).

## 12. Roadmap ideas (not promised)

- Mac support
- Batch download (several links at once)
- Playlist support
- Auto-translate subtitles to Amharic

## 13. Brand quick facts

- **Colors:** Background #1E1F22 · Accent Blue #5B8CFF · Accent Purple #A45BFF · Gradient 135° blue → purple
- **Fonts:** Inter Display (headlines), Inter (UI), Noto Sans Ethiopic (Amharic) — all free (OFL)
- **Taglines:** "Paste. Pick. Done." · "Any link. Straight to your timeline." · "ሊንኩን ይለጥፉ። ያውርዱ። ያርትዑ።"

## 14. Legal notes

- YouTube, TikTok, Facebook, Instagram, Adobe and Premiere Pro are trademarks of their owners. SocialGrab is not made by or connected with them. The kit uses plain text chips, not their logos.
- yt-dlp (Unlicense), ffmpeg (LGPL), Deno (MIT), Inter and Noto Sans Ethiopic (SIL OFL) are used under their licenses.
