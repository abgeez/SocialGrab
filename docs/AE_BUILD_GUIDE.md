# Build the SocialGrab video in After Effects — step by step

> ⚠️ Honest note: every file in this kit was rendered and checked in Chromium. **Nothing was tested inside After Effects.** The steps below are standard AE features, but menu names can differ a little between AE versions.

Only built-in AE effects are used. No paid plugins.

---

## 0. Before you start

1. Install the fonts: open `04_Brand/fonts/`, select all `.ttf` files → right-click → **Install for all users**. Restart AE.
2. Colors: AE has no swatch panel. Keep `04_Brand/colors/SocialGrab_colors.md` open and type the HEX codes in the color picker. `SocialGrab_colors.ase` loads into Illustrator / Photoshop. `SocialGrab_colors.json` also has AE 0–1 RGB values for expressions.
3. Read `02_Video_Script/VIDEO_SCRIPT_STORYBOARD.md` and look at `11_Style_Frames/`.
4. Open `08_HTML/SocialGrab_animated_demo_16x9.html` in Chrome to see the timing.

## 1. Project setup

1. **File → New → New Project**. Save as `SocialGrab_Promo.aep`.
2. Make folders in the Project panel: `01_Comps`, `02_Screens`, `03_Layers`, `04_Icons`, `05_Brand`, `06_Audio`.
3. **Composition → New Composition**:
   - Name: `MAIN_16x9`
   - 1920 × 1080, Square Pixels, **30 fps**, Duration **0:00:57:00**
   - Background: #1E1F22
4. Vertical version: duplicate → `MAIN_9x16`, **1080 × 1920**. Use `10_Backgrounds/BG_9x16.png`.
5. One pre-comp per scene: `SC01_Hook` … `SC11_CTA` (same size, scene length from the script). Put them in order in MAIN.

## 2. Import the files

| Folder | How to import | Why |
|---|---|---|
| `05_UI_Screens/*` | Footage | Full screens for cross-fades |
| `06_UI_Layers/*` | Footage | Separate parts to animate (transparent PNG) |
| `07_Icons/png` | Footage | 512 px icons |
| `04_Brand/logo/*.png` | Footage | Logo (4x size, stays sharp when scaled) |
| `10_Backgrounds` | Footage | Backgrounds, glows, grid |

**Tip:** The PNGs are 3–4x bigger than needed, so you can scale them up to ~300 % without blur. Example: panel screens are 1280 × 3120 → set Scale to about 30–35 % in a 1080p comp.

**Vectors (optional):** `09_PDF/SocialGrab_Logo_Vector.pdf` and `04_Brand/logo/*.svg` are vector. Open the SVG in Illustrator → save as `.ai` → import into AE → right-click the layer → **Create → Create Shapes from Vector Layer**. (Not tested in this kit.)

## 3. Build the panel (the hero object)

Option A — **fast:** use full screens `S01…S11` and cross-fade between them (Opacity 0 → 100 over 6 frames).

Option B — **pro (more control):** stack the layers from `06_UI_Layers/panel/` in this order (top to bottom), inside a pre-comp `PANEL` of 320 × 780 scaled ×4 (1280 × 3120):

```
L01 topbar → L06 search_with_link → L07 video_card → L09/L16/L19 mode
→ L10/L17/L20 quality-or-language → L11/L12 timeline switch
→ L13/L18/L21 download button + L27 cancel → L22–L24 progress → L28 status → L04 footer
```

Give the `PANEL` pre-comp:
- A rounded look: it is already rounded in the PNG.
- Shadow: **Effect → Perspective → Drop Shadow** — Opacity 55 %, Distance 40, Softness 120, Color #000.
- A slow float: enable **3D**, then on **Y Rotation** add expression `wiggle(0.3, 3)` and on **Position** `wiggle(0.5, 6)`.

## 4. Key techniques

### Smooth motion (the "SaaS look")
1. Animate Position/Scale with 2 keyframes.
2. Select them → **F9** (Easy Ease).
3. Open the **Graph Editor** → Speed graph → drag the handles to ~80 % influence. Fast start, very soft stop.

### Pop-in (icons, badges, cards)
Scale keyframes: `0 %` → `110 %` (frame 6) → `100 %` (frame 10). Easy Ease all. Opacity 0 → 100 in the first 4 frames.

### Stagger (many cards)
Put cards on separate layers, select all, then shift each one 3 frames later (Alt + Page Down three times per layer). Or use **Animation → Keyframe Assistant → Sequence Layers** with overlap.

### Typewriter URL (Scene 04)
1. Text layer: `https://youtu.be/sample-video`, font Inter Medium, color #E8E9EC.
2. **Animate → Opacity**, set Opacity 0 %.
3. Range Selector → **Start** 0 → 100 % over ~1.5 s.
4. Advanced → Units: **Index**, Shape: Square.

### Cursor + click
1. Import `06_UI_Layers/cursor/cursor_arrow.png`. Set the **Anchor Point** to the arrow tip (top-left).
2. Animate Position to the target with Easy Ease.
3. On click: Scale 100 → 88 → 100 % over 6 frames.
4. Add `click_ring.png` at the tip: Scale 20 → 120 %, Opacity 100 → 0 over 12 frames.

### Progress bar (Scene 06)
1. Put `L26_progress_bar_empty_track_only.png`, then `L25_progress_bar_full_only.png` above it.
2. On L25 add **Effect → Transition → Linear Wipe**, Wipe Angle 270°, Feather 0. Animate **Transition Completion** 100 % → 38 % → 0 %.
3. Counting number: text layer + **Effect → Expression Controls → Slider Control**. On Source Text:
   ```
   Math.round(effect("Slider Control")("Slider")) + "%"
   ```
   Animate the slider 0 → 100.

### Gradient text (brand blue → purple)
1. Text layer in white.
2. **Effect → Generate → Gradient Ramp**: Start Color #5B8CFF (top-left), End Color #A45BFF (bottom-right), Ramp Shape: Linear.
3. The ramp follows the text shape automatically (it fills only the letters on a text layer). If it fills the whole layer, add **Effect → Channel → Set Matte** using the text's own Alpha.

### Backgrounds and glow
- Bottom: `BG_16x9_plain.png` (or a Solid #1E1F22).
- Above: `glow_blue.png` and `glow_purple.png`, blend mode **Screen**, slow Position drift with `wiggle(0.2, 60)`.
- Optional: `grid_overlay_1920x1080.png` at 30 % opacity.

### Logo reveal (Scene 03)
1. `SocialGrab_mark_gradient.png`: Scale 0 → 105 → 100 %, Rotation −20° → 0°.
2. `SocialGrab_wordmark_white.png`: Position starts behind the mark; add a rectangle mask on the wordmark that reveals left → right (or use a track matte).

### Amharic text
Use the font **Noto Sans Ethiopic** (installed in step 0). If letters show as boxes: **Edit → Preferences → Type** → Text Engine: **Universal** (AE 2022+), then restart AE.

## 5. Sound

- Music: royalty-free track, ~110–125 BPM. Add markers on the beat (**\*** on numeric keypad while playing) and cut on them.
- Small UI sounds: click on each cursor click, soft "whoosh" for panel entry, "ding" on Done.
- Voiceover: record with the lines from the script. Keep music at about −18 dB under the voice.

## 6. Export

1. **Composition → Add to Adobe Media Encoder Queue**.
2. Format **H.264**, preset "Match Source – High bitrate", Target 16–20 Mbps for 1080p.
3. Vertical: same, from `MAIN_9x16`.
4. Check the end card is on screen for at least 2 seconds.

## 7. Checklist before posting

- [ ] Amharic VO lines checked by a native speaker
- [ ] No sample numbers shown as real stats (T01 stats image uses SAMPLE numbers)
- [ ] Platform names used as plain text only (no official logos)
- [ ] © 2026 Abgeez on the end card
- [ ] Download link in the video description
