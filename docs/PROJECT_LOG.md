# SocialGrab – PROJECT_LOG

Free Premiere Pro panel: paste a social media link → download video / audio / subtitle → import into the project.
Supports Premiere Pro 2019 and newer (CEP 9 / CSXS 9.0).

> Only features that Abgeez tested and confirmed are written here.

---

<!-- Confirmed successes go below, newest at the bottom. -->

## [2026-12-17] Offline installer works, panel opens and finds a TikTok video
**Version:** 0.1.2
**Feature / fix:** INSTALL.bat installs the panel with yt-dlp.exe and deno.exe included in the zip (no internet needed). In Premiere the panel opens, finds a TikTok video from a pasted link (title, thumbnail, duration) and starts the download with a progress bar.
**Problem it solved:** GitHub downloads were too slow in Ethiopia (4–9 KB/s while fast.com showed 8.2 Mbps), and Amharic Subs' installer broke on Python/pip. SocialGrab needs no Python.
**Files changed:** INSTALL.bat, UNINSTALL.bat, SocialGrab/CSXS/manifest.xml, SocialGrab/index.html, SocialGrab/css/style.css, SocialGrab/js/main.js, SocialGrab/jsx/host.jsx, SocialGrab/bin/ (yt-dlp.exe, deno.exe, licenses)
**Key code / settings:** manifest `CSXS 9.0`, host `PPRO [13.0,99.9]`, `--enable-nodejs` + `--mixed-context`; PlayerDebugMode for CSXS.9–13 via `reg add`; robocopy `/E /XO`; curl `-C -` resume; `MIRROR_BASE` ready for Cloudflare R2.
**How to test:**
1. Close Premiere, run INSTALL.bat, wait for DONE.
2. Open Premiere → Window → Extensions → SocialGrab.
3. Paste a TikTok link → title and thumbnail appear.
4. Click Download Video → progress bar moves.
**Tested on:** Windows 10, Premiere Pro (version not reported)
**Notes / don't break:** Download finishing and import into the bin were NOT confirmed yet. Keep the panel ES5 and host.jsx ES3 for Premiere 2019. Keep tools out of update zips so updates stay small.

## [2026-12-17] Subtitle download from YouTube, imported and added to the timeline
**Version:** 0.2.1
**Feature / fix:** Subtitle mode downloads a YouTube subtitle (English auto, `en-orig`) as .srt, imports it into the "SocialGrab Downloads" bin and adds it to the timeline at the playhead. v0.2.1 also fixed the missing link in Video/Audio downloads ("Type yt-dlp --help") and shows the options only after Find.
**Problem it solved:** Editors had to find, convert and import subtitles by hand.
**Files changed:** SocialGrab/js/main.js, SocialGrab/jsx/host.jsx, SocialGrab/index.html, SocialGrab/css/style.css, INSTALL.bat
**Key code / settings:** yt-dlp `--skip-download --write-auto-subs --sub-langs <code> --convert-subs srt` (needs ffmpeg); new .srt found by scanning the download folder; host.jsx `seq.createCaptionTrack(item, playheadSeconds)`; last run log at `%TEMP%\SocialGrab_last_run.log`.
**How to test:**
1. Open a sequence, put the playhead on an empty spot.
2. Paste a YouTube link with subtitles → Find.
3. Choose Subtitle → pick a language → tick "Add to timeline" → Download Subtitle.
4. Check the .srt in the bin and the caption track on the timeline.
**Tested on:** Windows 10, Premiere Pro (version not reported)
**Notes / don't break:** Video and Audio downloads in Premiere are not yet confirmed. `createCaptionTrack` may not exist in old Premiere (2019) – the panel then says "drag it from the bin". Every yt-dlp download command must end with the link.

## [2026-12-17] Quality choice and subtitles in every language
**Version:** 0.3.0
**Feature / fix:** After Find, the panel lists the video sizes the site really has (360p … 1080p … 4K) and the audio bitrates, and downloads the chosen one. Subtitles list uploader subtitles, the spoken-language auto captions and all YouTube auto-translated languages (Amharic first); the last language and quality are remembered.
**Problem it solved:** Only one fixed quality (1080p) and only the original-language subtitle were possible.
**Files changed:** SocialGrab/js/main.js, SocialGrab/index.html, SocialGrab/CSXS/manifest.xml, INSTALL.bat
**Key code / settings:** video `-f bv*+ba/b -S res:<p>,vcodec:h264,acodec:aac --merge-output-format mp4`; audio `-S abr:<kbps>,acodec:aac` + `-x --audio-format m4a`; "p" = short side of the picture (vertical TikTok shows 1080p); subtitles grouped manual / orig / translated; localStorage keys socialgrab.videoQuality, socialgrab.audioQuality, socialgrab.subLang.
**How to test:**
1. YouTube link → Find → Video → pick 720p → Download → check the clip is 720p in Premiere.
2. Audio → pick a bitrate → Download.
3. Subtitle → pick Amharic (auto-translated) → Download.
**Tested on:** Windows 10, Premiere Pro (version not reported)
**Notes / don't break:** 2K/4K from YouTube is VP9/AV1 (no H.264) – old Premiere may not open it; the list warns. Auto-translated subtitles can hit YouTube's limit (error 429).

## [2026-12-17] Modern panel design, copyright, video added to the timeline
**Version:** 0.4.0
**Feature / fix:** New modern dark design (big thumbnail with duration badge, chips, Video/Audio/Subtitle segmented buttons with icons, Quality field, toggle switch for "Add to timeline", gradient Download button, progress with size/speed/time left, coloured status messages, clear ✕ button) and "© 2026 Abgeez" in the footer, code headers and LICENSE.txt. Video download is placed on the timeline at the playhead.
**Problem it solved:** The old panel looked basic, had no owner mark, and Video + timeline was not yet confirmed.
**Files changed:** SocialGrab/index.html, SocialGrab/css/style.css, SocialGrab/js/main.js, SocialGrab/jsx/host.jsx, SocialGrab/LICENSE.txt, SocialGrab/CSXS/manifest.xml, INSTALL.bat
**Key code / settings:** CSS variables, no flex `gap` / `aspect-ratio` (Chromium 57 for Premiere 2019); thumbnail 16:9 with `padding-top: 56.25%`; progress details parsed from yt-dlp `[download] x% of SIZE at SPEED ETA mm:ss`; timeline placement only on an EMPTY track at the playhead (`overwriteClip` on a free V/A track pair).
**How to test:**
1. YouTube link → Find → thumbnail, 7:10 badge, chips appear.
2. Video, 1080p, "Add to timeline" on → Download Video.
3. Clip appears in the "SocialGrab Downloads" bin and on the timeline at the playhead.
**Tested on:** Windows 10, Premiere Pro (version not reported)
**Notes / don't break:** Keep CSS Chromium-57 safe. Never overwrite clips on the timeline – only use empty tracks.

## [2026-12-17] Modern .exe installer (offline) runs on Windows
**Version:** 0.4.0 (Setup)
**Feature / fix:** SocialGrab_Setup_v0.4.0_offline.exe opens with the modern dark design, detects the tools that are already installed ("Installed ✓") and installs SocialGrab without Python or admin rights. Shipped inside a .zip because unsigned .exe files are blocked from downloading.
**Problem it solved:** INSTALL.bat looked old (CMD window) and the Amharic Subs installer broke on Python/pip.
**Files changed:** SocialGrabSetup/Program.cs, MainForm.cs, Installer.cs, Controls.cs, Theme.cs, SocialGrabSetup.csproj, app.manifest, icon.ico, build_tools/build_setup.sh
**Key code / settings:** C# WinForms on .NET Framework 4.8 (built into Windows 10/11), built with `dotnet build -p:Edition=online|offline`; payload zips embedded as resources; installs to %APPDATA%\Adobe\CEP\extensions\SocialGrab; registers "SocialGrab for Premiere Pro" (Publisher Abgeez) in Apps & features; `MirrorBase` ready for Cloudflare R2.
**How to test:**
1. Unzip SocialGrab_Setup_v0.4.0_offline.zip, run the .exe (More info → Run anyway if SmartScreen asks).
2. Tools show "Installed ✓" → Install → "SocialGrab is installed".
3. Open Premiere → Window → Extensions → SocialGrab.
**Tested on:** Windows 10, Premiere Pro (version not reported)
**Notes / don't break:** Text was cut off at Windows display scaling above 100% (fixed in the next version). Always ship the .exe inside a .zip.

## [2026-12-17] Online installer downloads tools from Cloudflare R2
**Version:** 0.4.2 (Setup)
**Feature / fix:** The online installer downloads yt-dlp.exe, ffmpeg.zip and deno.zip from our Cloudflare R2 bucket first, and falls back to GitHub only if R2 fails.
**Problem it solved:** Downloads from GitHub ran at 4–9 KB/s from Ethiopia.
**Files changed:** SocialGrabSetup/Installer.cs (MirrorBase + separate .r2.part resume file); R2 bucket "socialgrab" with yt-dlp.exe, ffmpeg.zip, deno.zip
**Key code / settings:** `MirrorBase = "https://pub-7cb512f085d4479db314eaeed858e444.r2.dev"`; R2 public access through the r2.dev subdomain; SHA-256 values in build_tools/R2_SHA256SUMS.txt; Range resume works on R2 (HTTP 206).
**How to test:** Uninstall SocialGrab → run SocialGrab_Setup_v0.4.2_online.exe → Install → Show details: lines say r2.dev and the speed is in MB/s.
**Tested on:** Windows 10 (user confirmed it downloads fast); Linux/Mono test downloaded the 3 files from R2 at 14–20 MB/s with matching checksums.
**Notes / don't break:** Keep the file names on R2 exactly yt-dlp.exe, ffmpeg.zip, deno.zip. To update yt-dlp, upload a new yt-dlp.exe to R2 (no rebuild needed). r2.dev is speed-limited by Cloudflare: use a custom domain if there are many users.

## [2026-12-17] Cloudflare Worker + Telegram bot connected (/setup)
**Version:** Server 1.0 (worker.js), panel 0.5.0 built
**Feature / fix:** Cloudflare Worker "socialgrab" with D1 database is live, and the Telegram admin bot is connected (webhook + command menu).
**Problem it solved:** Lets Abgeez send announcements, update notices and adverts, and see anonymous user counts, from Telegram.
**Files changed:** SocialGrab_server/worker.js, SocialGrab_server/SETUP_TELEGRAM.md; panel: index.html, css/style.css, js/main.js (API_BASE + top bar)
**Key code / settings:** Worker URL https://socialgrab.mandefromanyazewal.workers.dev; D1 binding `DB` → socialgrab-db; Secrets BOT_TOKEN + WEBHOOK_SECRET (20+ chars, only A-Z a-z 0-9 _ -, trimmed by the Worker); Text OWNER_ID; webhook /telegram checked with the X-Telegram-Bot-Api-Secret-Token header.
**How to test:** Open https://socialgrab.mandefromanyazewal.workers.dev/setup?key=<WEBHOOK_SECRET> → 4 ✅ lines.
**Tested on:** Cloudflare (live), shown by the user: Database tables OK, Telegram webhook OK, Bot menu OK, OWNER_ID set.
**Notes / don't break:** Never put BOT_TOKEN or WEBHOOK_SECRET in code or chat. The /setup link contains the secret: don't share it. Bot commands and the panel bar on Windows are not confirmed yet.

## [2026-12-17] Telegram bot controls the panel's top bar (adverts)
**Version:** 0.5.0 (panel) + worker.js
**Feature / fix:** Adverts sent from the Telegram bot (/ad, /ads, /editad, /delad, photo as caption) show as a small bar at the top of the SocialGrab panel; clicking opens the link and counts the click.
**Problem it solved:** Abgeez can promote other plugins and send news to all users without a new panel version.
**Files changed:** SocialGrab_server/worker.js; SocialGrab/index.html, css/style.css, js/main.js (API_BASE, installId, loadNews, showNews)
**Key code / settings:** GET /v1/hello?id=&v=&ppro= returns announcement, latest, ads; /v1/go?ad=ID counts clicks; /v1/ad-image?id=ID serves the picture from D1; one advert per panel start (rotates); the bar is hidden when there is nothing to show.
**How to test:** /ad Test https://t.me/... → reopen the panel → the Ad bar appears → click → the link opens → /ads shows 1 click.
**Tested on:** Windows 10 + Premiere Pro (user replied "Great"); locally with Wrangler + Chromium.
**Notes / don't break:** The panel works the same with no internet (no bar). Keep the panel ES5 (Premiere 2019).

## [2026-12-17] Announcement with a clickable link
**Version:** 0.5.1 (panel) + worker.js
**Feature / fix:** `/announce <text> <link>` shows the text in the panel bar; clicking it ("Open") opens the Telegram or file link.
**Problem it solved:** Announcements could not send users to a channel or download.
**Files changed:** SocialGrab_server/worker.js (announce_link), SocialGrab/js/main.js (announcement cta/url)
**Key code / settings:** splitLink() takes the first http(s) link out of the text; /v1/hello announcement {id, text, url}.
**How to test:** /announce New version inside Amharic Subs https://t.me/... → reopen the panel → bar with "Open".
**Tested on:** Windows 10 + Premiere Pro (user screenshot shows the bar with "Open"); locally with Wrangler + Chromium.
**Notes / don't break:** A message with only a link and no text is refused.

## [2026-12-17] Delete adverts with Telegram buttons
**Version:** worker.js (server)
**Feature / fix:** /ads and every new /ad show a 🗑 Delete button; pressing it asks "Delete advert #N?" with ✅ Yes, delete / ↩️ Cancel. /delad with no number shows the buttons (and asks directly when there is only one advert).
**Problem it solved:** Abgeez could not remove adverts (the number had to be typed).
**Files changed:** SocialGrab_server/worker.js (buttonPressed, adsView, delad aliases), SETUP_TELEGRAM.md
**Key code / settings:** Telegram inline_keyboard + callback_query (del:ID → delyes:ID); /setup must set allowed_updates ["message","callback_query"]; only OWNER_ID can press.
**How to test:** /ads → 🗑 Delete #1 → ✅ Yes, delete → "Advert #1 deleted" → /v1/hello shows "ads":[].
**Tested on:** Live bot (user deleted "Hello"; /v1/hello returned "ads":[]); locally with Wrangler + a fake Telegram.
**Notes / don't break:** After changing allowed_updates, open /setup?key=... again, or the buttons keep loading. Buttons on old messages may not respond: send /ads again.
