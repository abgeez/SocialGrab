# SocialGrab

![SocialGrab](docs/images/banner.png)

**Paste a link. Get the clip in Premiere.**
SocialGrab is a free panel for Adobe Premiere Pro (2019 and newer, Windows). It downloads video, audio or subtitles from YouTube, TikTok, Facebook and Instagram links and imports them into your project, and can place them on your timeline.

Free, forever. © 2026 Abgeez.

<img src="docs/images/panel.png" width="320" alt="SocialGrab panel">

## Features

- Paste any YouTube, TikTok, Facebook or Instagram link
- **Video**, **Audio** or **Subtitle** mode
- Choose the quality (up to 4K, if the video has it)
- Subtitles in every available language, including Amharic
- Optional: add the clip straight to the timeline at the playhead
- Progress, speed, time left, and Cancel
- News bar for updates, announcements and adverts, controlled from a private Telegram bot
- One-click Windows installer (online and offline editions): no Python, no command line

## Download

Get the installer from the [Releases](../../releases) page:

- `SocialGrab_Setup_vX_online.exe`: small, downloads the tools during install
- `SocialGrab_Setup_vX_offline.exe`: everything inside, installs without internet

Then in Premiere: **Window → Extensions → SocialGrab**.

## Project layout

| Folder | What it is |
|---|---|
| `panel/` | The CEP panel (HTML/CSS/JS + ExtendScript). Installed to `%APPDATA%\Adobe\CEP\extensions\SocialGrab` |
| `installer/` | Windows installer, C# WinForms (.NET Framework 4.8) |
| `server/` | Cloudflare Worker (+ D1 database) and the Telegram admin bot. Setup guide: `server/SETUP_TELEGRAM.md` |
| `scripts/` | Build script, icon generator, CEP debug-mode registry file |
| `docs/` | About, project log (confirmed history), video script and After Effects guide |

## Rules the code follows

- Must run in **Premiere Pro 2019** (CEP 9, Chromium 57, Node 8):
  - panel JS is **ES5**
  - ExtendScript (`host.jsx`) is **ES3**
- The UI uses a dark theme that fits a narrow panel. Amharic text is UTF-8.
- **No secrets in the code.** `BOT_TOKEN` and `WEBHOOK_SECRET` live only in Cloudflare Secrets. `OWNER_ID` is a Cloudflare variable.

## Build the installers

Needs the .NET SDK and `zip`. These steps work on Linux or Windows (Git Bash).

```bash
./scripts/build_installers.sh
```

- The result goes to `dist/`.
- The **offline** edition needs the Windows tools in a `tools_bundle/` folder: `yt-dlp.exe`, `ffmpeg.exe`, `ffprobe.exe` with its `.dll` files (LGPL shared build), and `deno.exe`. They are not in git because they are big and belong to other projects. See `panel/bin/README.txt` and `panel/bin/licenses/`.

## Server (Cloudflare Worker + Telegram bot)

Full steps are in [`server/SETUP_TELEGRAM.md`](server/SETUP_TELEGRAM.md). In short:

1. Create the Worker and paste in `server/worker.js`.
2. Bind the D1 database as `DB`.
3. Add the Secrets `BOT_TOKEN` and `WEBHOOK_SECRET`, and the variable `OWNER_ID`.
4. Open `/setup?key=<your WEBHOOK_SECRET>` once.

## Third-party tools

| Tool | License |
|---|---|
| yt-dlp | Unlicense |
| FFmpeg (LGPL build) | LGPL |
| Deno | MIT |

They are not part of this repository. Their license files are in `panel/bin/licenses/`.

## License

Copyright © 2026 Abgeez. All rights reserved. SocialGrab is free to download and use. You may not sell, change or re-publish it without written permission. See [LICENSE.txt](LICENSE.txt).

Only download content you own or have permission to use.
