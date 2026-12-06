---
name: explainer-video
description: |
  Turn any topic, article, URL, or codebase into a ~60-second narrated, word-captioned explainer video on HyperFrames in Motion Graphics or Illustrated style. Runs locally with zero API keys (Kokoro TTS + FFmpeg BGM/SFX + Whisper/Parakeet alignment) and enforces automated + visual contact-sheet QA. Use when asked to create an explainer video, demo flow video, or `/explainer-video`.
license: MIT
compatibility: claude-code, codex, gemini-cli, cursor
metadata:
  author: philipkang-io
  version: 0.1.0
  user-invocable: true
  slash-command: /explainer-video
---

# Explainer Video

Turn any topic, doc, URL, or codebase into a **~60-second narrated, word-captioned explainer video** rendered deterministically on **HyperFrames** (`1920x1080` default, or `1080x1920` `9:16` when requested).

Load [`reference.md`](reference.md) once before scripting/building for the 6-beat spine, style specs, HyperFrames rules, and QA rubric.

## Workflow

Work inside `videos/<slug>/` (never write project files to the repo root). Let `<SKILL_DIR>` be the directory containing this `SKILL.md`.

### 1. Brief & Style Selection
1. Run `bash "<SKILL_DIR>/scripts/setup.sh"`. If a required tool is missing, show the exact install command and ask before installing.
2. **Unless the user already named a style, ask them to choose between the 2 visual modes before building:**
   - **1. Motion Graphics (`motion`, default):** Dark editorial kinetic film — `Inter` + `JetBrains Mono`, GSAP typography, live data/charts, and **Architecture Flow** diagrams for end-to-end demos (`templates/motion.html`).
   - **2. Illustrated (`illustrated`):** Warm ruled-paper continuous sketchbook — `Fraunces` + `Caveat`, hand-drawn strokes, cross-hatching, watercolor washes, and 8 fps line boil (`templates/illustrated.html` + `templates/illustrated.js`).
3. Confirm defaults (override only if requested): `16:9`, zero-key local **Kokoro TTS + FFmpeg BGM/SFX** (or `heygen` BYOK with `HEYGEN_API_KEY`, or `silent`), and optional `brand.json`.

### 2. Script (`script.md` + `audio_request.json`)
1. Verify every fact, metric, or API detail against the source. Never invent numbers.
2. Write `videos/<slug>/script.md` (**140–160 spoken words**, max 185) across 6 beats (`b01`–`b06`, see `reference.md`) with one continuous concrete example and a named hero visual per beat.
3. Write `videos/<slug>/audio_request.json` matching the 6 beats (`id`, `text`, optional `bgm`).

### 3. Audio & SFX First (Single Clock)
Generate narration, BGM, word timings, and style-matched SFX **before** timing HTML:

```bash
node "<SKILL_DIR>/scripts/audio.mjs" \
  --request "videos/<slug>/audio_request.json" \
  --out-dir "videos/<slug>" \
  --provider kokoro --voice af_heart --bgm auto \
  --intro-offset 2.6 --outro-pad 3.4

node "<SKILL_DIR>/scripts/sfx.mjs" \
  --out-dir "videos/<slug>" \
  --mode <motion|illustrated>
```

**Gate:** `audio_meta.json`, `sfx_manifest.json`, `word_timings.js`, and `captions.srt` exist with offset timestamps.

### 4. Build Composition (`videos/<slug>/index.html`)
1. Copy `templates/captions.js` and the chosen starter (`templates/motion.html`, or `templates/illustrated.html` + `templates/illustrated.js`) into `videos/<slug>/`. Apply `brand.json` tokens if provided.
2. Author **Intro Slate (`0–2.6s`)** → **6 beats (offset `+2.6s` from `audio_meta.json`)** → **Outro Conclusion Card (`+3.0–3.5s`)**, following the style grammar and HyperFrames rules in `reference.md`.
3. Wire `<audio>` tracks for voice (`vo-b01`..`vo-b06`), BGM (`data-volume="0.14"`), and SFX cues from `sfx_manifest.json`.

**Gate:** `hyperframes lint` exits 0 with zero errors.

### 5. Automated + Visual QA
```bash
node "<SKILL_DIR>/scripts/qa.mjs" --project "videos/<slug>" --draft
```
Runs `hyperframes check --json`, draft render, `ffprobe`, `freezedetect` (`-50dB`, > `3.0s`), `volumedetect`, and extracts `work/contact-sheet.png`. Inspect `contact-sheet.png` against the visual rubric in `reference.md` and fix any defects before final render.

### 6. Final Render & Deliver
```bash
node "<SKILL_DIR>/scripts/render.mjs" --project "videos/<slug>" --quality delivery
```
Deliver `videos/<slug>/renders/video.mp4`, `videos/<slug>/captions.srt`, and `videos/<slug>/work/contact-sheet.png`.
