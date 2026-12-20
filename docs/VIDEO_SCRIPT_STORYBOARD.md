# SocialGrab — SaaS motion video script & storyboard

**Length:** ~57 s · **Format:** 1920x1080 (16:9), 30 fps · Vertical version: 1080x1920 (see AE guide)  
**Tone:** fast, clean, confident. Dark UI + blue→purple gradient.  
**Music:** upbeat royalty-free track, ~110–125 BPM. Cut on the beat.  
**Visual reference:** `09_PDF/SocialGrab_Storyboard.pdf` and full-size style frames in `11_Style_Frames/SF01–SF11.png`.  
**Live reference:** open `08_HTML/SocialGrab_animated_demo_16x9.html` in Chrome to see the panel animation timing.

> The Amharic voiceover lines are a first draft. Please have them read and checked by a native speaker before recording.

## Timeline overview

| # | Time | Scene | On-screen text |
|---|---|---|---|
| 01 | 0:00-0:04 | Hook | Found the perfect clip? |
| 02 | 0:04-0:08 | The problem | Download. Convert. Import. Every time. |
| 03 | 0:08-0:12 | Logo reveal | SocialGrab |
| 04 | 0:12-0:19 | Step 1 - Paste a link | Paste a link |
| 05 | 0:19-0:25 | Step 2 - Choose | Video · Audio · Subtitle |
| 06 | 0:25-0:31 | Step 3 - Download | One click. Downloaded. |
| 07 | 0:31-0:36 | Step 4 - On your timeline | Straight to your timeline |
| 08 | 0:36-0:41 | Amharic subtitles | Amharic subtitles · አማርኛ |
| 09 | 0:41-0:47 | Easy installer | One-click install |
| 10 | 0:47-0:51 | Works everywhere | Premiere Pro 2019 and newer |
| 11 | 0:51-0:57 | Free + call to action | 100% free. Download SocialGrab. |

## Scenes

### Scene 01 — Hook  `0:00-0:04`

- **On-screen text:** Found the perfect clip?
- **VO (English):** "Found the perfect clip online?"
- **VO (Amharic):** "ጥሩ ቪዲዮ ኦንላይን አገኙ?"
- **Style frame:** `11_Style_Frames/SF01.png`
- **Motion (AE):** Chips float in from 4 sides with overshoot (Ease In/Out + Graph Editor). Slow push-in on BG (Scale 100 -> 106%).
- **Files:**
  - `10_Backgrounds/BG_16x9.png`
  - `06_UI_Layers/badges/chip_youtube.png`
  - `chip_tiktok.png`
  - `chip_facebook.png`
  - `chip_instagram.png`

### Scene 02 — The problem  `0:04-0:08`

- **On-screen text:** Download. Convert. Import. Every time.
- **VO (English):** "Downloading, converting, importing... it takes forever."
- **VO (Amharic):** "ማውረድ፣ መቀየር፣ ማስገባት... ብዙ ጊዜ ይወስዳል።"
- **Style frame:** `11_Style_Frames/SF02.png`
- **Motion (AE):** Three icons pop in one by one (Scale 0 -> 110 -> 100%). Clock icon rotates. Quick shake (Wiggle) on the warning icon.
- **Files:**
  - `07_Icons/png/icon_download_white.png`
  - `icon_folder_white.png`
  - `icon_clock_white.png`
  - `icon_warning_white.png`

### Scene 03 — Logo reveal  `0:08-0:12`

- **On-screen text:** SocialGrab
- **VO (English):** "Meet SocialGrab."
- **VO (Amharic):** "SocialGrab ን ይተዋወቁ።"
- **Style frame:** `11_Style_Frames/SF03.png`
- **Motion (AE):** Mark scales up from 0 with a slight rotation (-20 -> 0 deg). Wordmark slides out from behind the mark with a Linear Wipe / track matte. Glows pulse.
- **Files:**
  - `04_Brand/logo/SocialGrab_mark_gradient.svg`
  - `SocialGrab_wordmark_white.svg`
  - `10_Backgrounds/glow_blue.png`
  - `glow_purple.png`

### Scene 04 — Step 1 - Paste a link  `0:12-0:19`

- **On-screen text:** Paste a link
- **VO (English):** "Just paste a link, right inside Premiere Pro."
- **VO (Amharic):** "ሊንኩን ብቻ ይለጥፉ — በPremiere Pro ውስጥ።"
- **Style frame:** `11_Style_Frames/SF04.png`
- **Motion (AE):** Panel enters from right (Position + slight 3D Y-rotation). Cursor moves to search box, click ring, URL types on (Text Animator: Opacity 0 with Range Selector). Cross-fade S02 -> S03.
- **Files:**
  - `05_UI_Screens/panel/S01_ready.png`
  - `S02_link_pasted_finding.png`
  - `S03_found_video_1080p.png`
  - `06_UI_Layers/panel/L06_search_with_link.png`
  - `06_UI_Layers/cursor/cursor_arrow.png`
  - `click_ring.png`
  - `06_UI_Layers/feature_cards/F01_paste_link.png`

### Scene 05 — Step 2 - Choose  `0:19-0:25`

- **On-screen text:** Video · Audio · Subtitle
- **VO (English):** "Choose video, audio or subtitles, and the quality you want."
- **VO (Amharic):** "ቪዲዮ፣ ድምፅ ወይም ሰብታይትል ይምረጡ — የሚፈልጉትን ጥራትም።"
- **Style frame:** `11_Style_Frames/SF05.png`
- **Motion (AE):** Zoom into the mode tabs (scale 128 -> 180%). Cursor clicks Video, Audio, Subtitle; swap the mode layer each click. Quality list drops down (Scale Y 0 -> 100%, anchor at top).
- **Files:**
  - `05_UI_Screens/panel/S03_found_video_1080p.png`
  - `S04_quality_list_open.png`
  - `S05_audio_mode.png`
  - `S06_subtitle_amharic.png`
  - `06_UI_Layers/panel/L09_mode_video.png`
  - `L16_mode_audio.png`
  - `L19_mode_subtitle.png`
  - `L15_quality_list_open.png`
  - `06_UI_Layers/feature_cards/F02_video_audio_subtitle.png`
  - `F03_quality.png`

### Scene 06 — Step 3 - Download  `0:25-0:31`

- **On-screen text:** One click. Downloaded.
- **VO (English):** "One click, and it downloads."
- **VO (Amharic):** "አንድ ጠቅታ — ይወርዳል።"
- **Style frame:** `11_Style_Frames/SF06.png`
- **Motion (AE):** Button press (Scale 100 -> 95 -> 100%). Animate the bar with a rectangle mask or Linear Wipe on L25 over L26 (0 -> 100%). Percentage counts up (Slider Control + Source Text expression).
- **Files:**
  - `05_UI_Screens/panel/S07_downloading_62.png`
  - `S08_downloading_100.png`
  - `06_UI_Layers/panel/L22_progress_0.png`
  - `L25_progress_bar_full_only.png`
  - `L26_progress_bar_empty_track_only.png`
  - `L13_button_download_video.png`

### Scene 07 — Step 4 - On your timeline  `0:31-0:36`

- **On-screen text:** Straight to your timeline
- **VO (English):** "It lands right on your timeline."
- **VO (Amharic):** "በቀጥታ ታይምላይንዎ ላይ ይገባል።"
- **Style frame:** `11_Style_Frames/SF07.png`
- **Motion (AE):** Timeline switch flips on (swap L12 -> L11). "Done" status pops. Optional: draw a simple timeline with shape layers and drop a clip shape onto it.
- **Files:**
  - `05_UI_Screens/panel/S09_done_added_to_timeline.png`
  - `06_UI_Layers/panel/L11_timeline_switch_on.png`
  - `L28_status_done.png`
  - `06_UI_Layers/feature_cards/F05_timeline.png`
  - `07_Icons/png/icon_timeline_blue.png`

### Scene 08 — Amharic subtitles  `0:36-0:41`

- **On-screen text:** Amharic subtitles · አማርኛ
- **VO (English):** "Amharic subtitles too."
- **VO (Amharic):** "የአማርኛ ሰብታይትልም ጭምር።"
- **Style frame:** `11_Style_Frames/SF08.png`
- **Motion (AE):** Language row scales up to centre. Amharic text appears letter by letter (Text Animator). Use the Noto Sans Ethiopic font.
- **Files:**
  - `05_UI_Screens/panel/S06_subtitle_amharic.png`
  - `06_UI_Layers/panel/L20_language_amharic.png`
  - `06_UI_Layers/feature_cards/F04_amharic_subtitles.png`
  - `07_Icons/png/icon_language_blue.png`

### Scene 09 — Easy installer  `0:41-0:47`

- **On-screen text:** One-click install
- **VO (English):** "One-click installer. No Python, no command line."
- **VO (Amharic):** "በአንድ ጠቅታ ይጫናል። Python ወይም command line አያስፈልግም።"
- **Style frame:** `11_Style_Frames/SF09.png`
- **Motion (AE):** Installer window pops in (Scale 90 -> 100%, Opacity). Cross-fade Welcome -> Installing -> Done. Badges slide up underneath with 4-frame stagger.
- **Files:**
  - `05_UI_Screens/installer/I01_welcome_offline.png`
  - `I04_installing_downloading.png`
  - `I06_done_installed.png`
  - `06_UI_Layers/badges/badge_no_python.png`
  - `badge_windows.png`
  - `06_UI_Layers/feature_cards/F07_installer.png`

### Scene 10 — Works everywhere  `0:47-0:51`

- **On-screen text:** Premiere Pro 2019 and newer
- **VO (English):** "Works with Premiere Pro 2019 and newer."
- **VO (Amharic):** "ከPremiere Pro 2019 ጀምሮ ይሰራል።"
- **Style frame:** `11_Style_Frames/SF10.png`
- **Motion (AE):** Feature cards F01-F08 fly in as a grid (stagger 3 frames), then the 2019 badge scales up in the centre.
- **Files:**
  - `06_UI_Layers/badges/badge_premiere_2019.png`
  - `06_UI_Layers/feature_cards/F08_premiere_2019.png`
  - `chip_youtube.png`
  - `chip_tiktok.png`
  - `chip_facebook.png`
  - `chip_instagram.png`

### Scene 11 — Free + call to action  `0:51-0:57`

- **On-screen text:** 100% free. Download SocialGrab.
- **VO (English):** "And it's 100% free. Download SocialGrab today."
- **VO (Amharic):** "እና መቶ በመቶ ነፃ ነው። SocialGrab ን ዛሬ ያውርዱ።"
- **Style frame:** `11_Style_Frames/SF11.png`
- **Motion (AE):** "100% free" with gradient fill (Gradient Ramp + Set Matte or text with a gradient layer as Alpha Matte). Logo settles in, CTA button pulses once. Hold 2 s for the end card.
- **Files:**
  - `06_UI_Layers/badges/badge_free.png`
  - `06_UI_Layers/feature_cards/F06_free.png`
  - `04_Brand/logo/SocialGrab_logo_horizontal_on_dark.svg`
  - `10_Backgrounds/BG_16x9.png`

## Full voiceover (read straight through)

**English**

> Found the perfect clip online?
> Downloading, converting, importing... it takes forever.
> Meet SocialGrab.
> Just paste a link, right inside Premiere Pro.
> Choose video, audio or subtitles, and the quality you want.
> One click, and it downloads.
> It lands right on your timeline.
> Amharic subtitles too.
> One-click installer. No Python, no command line.
> Works with Premiere Pro 2019 and newer.
> And it's 100% free. Download SocialGrab today.

**Amharic**

> ጥሩ ቪዲዮ ኦንላይን አገኙ?
> ማውረድ፣ መቀየር፣ ማስገባት... ብዙ ጊዜ ይወስዳል።
> SocialGrab ን ይተዋወቁ።
> ሊንኩን ብቻ ይለጥፉ — በPremiere Pro ውስጥ።
> ቪዲዮ፣ ድምፅ ወይም ሰብታይትል ይምረጡ — የሚፈልጉትን ጥራትም።
> አንድ ጠቅታ — ይወርዳል።
> በቀጥታ ታይምላይንዎ ላይ ይገባል።
> የአማርኛ ሰብታይትልም ጭምር።
> በአንድ ጠቅታ ይጫናል። Python ወይም command line አያስፈልግም።
> ከPremiere Pro 2019 ጀምሮ ይሰራል።
> እና መቶ በመቶ ነፃ ነው። SocialGrab ን ዛሬ ያውርዱ።

## Optional extra scenes

- **"Stay updated" (4 s):** use `05_UI_Screens/panel/S10_news_update_announcement_ad.png` and `06_UI_Layers/panel/L29–L32` — "Updates and news right inside the panel."
- **Short cut (15 s, for TikTok/Reels):** Scenes 01 → 04 → 06 → 07 → 11. Use the 1080x1920 comp.

## Taglines to choose from

- Paste. Pick. Done.
- Any link. Straight to your timeline.
- The free downloader built for Premiere Pro.
- ሊንኩን ይለጥፉ። ያውርዱ። ያርትዑ።
