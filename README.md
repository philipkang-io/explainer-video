# Explainer Video

Turn any topic, doc, URL, or codebase into a polished ~60-second narrated explainer video with word-synced captions, music, sound effects, and architecture diagrams using Claude Code, Codex, Gemini CLI, Cursor, or your favorite agent.

[![Explainer Video 20-second sizzler demo](assets/demo-preview.gif)](assets/demo.mp4)

[Watch the full 20-second 1080p sizzler with sound (`assets/demo.mp4`)](https://github.com/philipkang-io/explainer-video/raw/main/assets/demo.mp4) — generated end-to-end with this skill using zero API keys.

## Problem

Making a clear 60-second explainer or product demo video by hand takes hours in After Effects or Keynote. Asking an AI agent from scratch usually produces static slide decks, broken timing, or requires paid video/TTS API keys just to test a draft.

## What explainer video can do

`/explainer-video` turns a brief or codebase into a deterministic 1080p MP4 on [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) with zero mandatory API keys.

It supports **2 distinct visual styles**:

1. **Motion Graphics:** Dark editorial canvas, GSAP kinetic typography, live data/charts, and animated **Architecture Flow** diagrams for end-to-end product demos.
2. **Illustrated:** Warm ruled-paper continuous sketchbook with hand-drawn strokes, cross-hatching, watercolor washes, and 8 fps line boil.

It handles the full pipeline automatically:

- **Zero-key narration** generated locally with [Kokoro TTS](https://github.com/thewh1teagle/kokoro-onnx) (optional HeyGen BYOK via `HEYGEN_API_KEY`).
- **Word-synced captions** aligned with Whisper / Parakeet and balanced to avoid single-word orphans.
- **Music & sound effects** synthesized locally via FFmpeg (ambient BGM ducked under speech + style-matched transitions and hits).
- **Intro & outro bookends** so every video opens with a title slate and closes with a clear takeaway recap.
- **Automated + visual QA** checking lint, runtime errors, freeze frames, audio loudness, and a contact sheet before final render.

## Sample: Quantum Computing

A full ~65-second **Motion Graphics** explainer generated end-to-end with `/explainer-video`—walking from classical sequential search to qubit wave interference and a 3-qubit Grover walkthrough with animated amplitude bars, local narration, and word-synced captions.

[![Quantum Computing explainer video sample](assets/quantum-computing-preview.gif)](assets/quantum-computing.mp4)

[Watch the full 65-second 1080p Quantum Computing explainer with sound (`assets/quantum-computing.mp4`)](https://github.com/philipkang-io/explainer-video/raw/main/assets/quantum-computing.mp4)

## How to install

Paste this into Claude Code, Codex, Gemini CLI, or Cursor:

```text
Install the /explainer-video skill globally from https://github.com/philipkang-io/explainer-video
```

Or install it with `npx`:

```sh
npx skills add philipkang-io/explainer-video --skill explainer-video --global --yes
```

On first run, the skill checks your setup (`scripts/setup.sh`) and tells you if anything is missing:

- **[Node.js](https://nodejs.org) 22+** for [HyperFrames](https://github.com/heygen-com/hyperframes) (cached automatically on first run).
- **[FFmpeg & FFprobe](https://ffmpeg.org)** for local BGM, SFX, loudness checks, and contact sheets.
- **[Python](https://www.python.org) 3.10+** with a local venv for Kokoro TTS (`python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile`).
- **Optional:** Set `HEYGEN_API_KEY` in `.env` if you want to upgrade narration to HeyGen voices.

## How to use

1. **Install.** Run the install prompt or `npx` command once.
2. **Describe your topic or demo.** Point the skill at a concept, doc, or repo:

   ```text
   /explainer-video explain how webhooks work in 60 seconds
   ```

   Or request a specific style and architecture flow right away:

   ```text
   /explainer-video turn this repo into a Motion Graphics demo with an architecture flow showing Client -> API Gateway -> Worker -> Postgres
   ```

3. **Pick a style.** If you didn't specify one, the agent asks you to choose **Motion Graphics** or **Illustrated**, then writes a grounded 6-beat script and synthesizes audio first.
4. **Review & render.** The agent runs automated QA, inspects the contact sheet, fixes visual issues, and delivers `renders/video.mp4` + `captions.srt`.

## Make it yours

Override colors, fonts, and watermark across both styles with a small `brand.json` (see [`templates/brand.example.json`](skills/explainer-video/templates/brand.example.json)).

## What's inside

- [`SKILL.md`](skills/explainer-video/SKILL.md) — step-by-step workflow and gates.
- [`reference.md`](skills/explainer-video/reference.md) — 6-beat story spine, Motion & Illustrated specs, HyperFrames rules, and QA rubric.
- [`templates/`](skills/explainer-video/templates) — Motion Graphics & Illustrated starters, sketchbook engine, caption driver, and `brand.example.json`.
- [`scripts/`](skills/explainer-video/scripts) — local setup check, audio + word alignment, SFX synthesis, QA, and delivery rendering.

## License

MIT — see [LICENSE](LICENSE).
