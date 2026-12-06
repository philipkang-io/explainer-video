# Explainer Video — Reference

## 1. Story Spine (6 Beats + Bookends)
Target **~60s (140–160 words, cap 75s / 185 words)**. One continuous concrete example from `b02`–`b05`; short spoken clauses (8–14 words); zero hype filler.

- **Intro Slate (`0.0–2.6s`):** Full-frame topic title + badge + BGM fade-in before `vo-b01`.
- **Outro Card (`+3.0–3.5s` after `b06`):** 3-step visual recap + takeaway lockup + BGM fade-out + gentle fade to dark.

| Beat | Window | Words | Purpose |
| :--- | :--- | :--- | :--- |
| `b01` Hook | `0–5s` | 10–15 | Surprising stat, tension, or sharp question that lands even muted. |
| `b02` Problem | `5–14s` | 20–25 | Why the naive approach breaks on one specific scenario. |
| `b03` Core Idea | `14–25s` | 25–30 | The single mechanism or mental model that unlocks it. |
| `b04` Walkthrough | `25–46s` | 45–55 | Trace one concrete example end-to-end step-by-step. |
| `b05` Payoff | `46–55s` | 20–25 | Measurable before/after or concrete outcome. |
| `b06` Takeaway | `55–60s` | 10–15 | Close the opening loop with one memorable line. |

## 2. Visual Modes

### Motion Graphics (`motion`)
- **Starter:** `templates/motion.html`
- **Palette & Type:** Dark matte (`#0B0E14`), `Inter` + `JetBrains Mono`, crisp SVG vectors, precision 30fps easing (`expo.out`, `power3.out`), `fit-content` frosted caption pills.
- **7 Shot Archetypes (never repeat back-to-back):**
  1. **Full-Bleed Kinetic Slam** (140px+ display words + accent wipe)
  2. **50/50 Asymmetric Split** (narrative left / live telemetry right)
  3. **Hero Data / Count-Up** (tabular metric + animated bar/curve chart)
  4. **Architecture Flow / End-to-End Demo Diagram** (3–5 service nodes revealed progressively with animated glowing packet dot traveling edges + status pills like `200 OK`, `JWT`, `Retry`)
  5. **System / Node-Flow Diagram** (centered SVG transformation with `svgOrigin`)
  6. **Code / Terminal Spotlight** (`JetBrains Mono` snippet card)
  7. **Closing Lockup** (high-contrast takeaway + 3-step pill recap)
- **SFX (`assets/sfx/`):** `whoosh.wav` (beat transitions, `0.36–0.42`), `tick.wav` (data/node reveals, `0.28–0.32`), `sub_hit.wav` (hook/climax/outro, `0.40–0.45`).

### Illustrated (`illustrated`)
- **Starter:** `templates/illustrated.html` + `templates/illustrated.js` (`window.VideoSlaterSketch`)
- **Palette & Type:** Warm ruled parchment (`#F6F0E4`), `Fraunces` + `Caveat`, ink-on-paper editorial subtitles. **Zero `Inter`, zero `JetBrains Mono`, zero tech kickers.**
- **Serpentine Camera World:** Place Intro + 6 vignettes + Outro on **one continuous 4×2 sketchbook canvas** (`7680×2160`) and pan in a serpentine path (`0→1→2→3` right, straight down to `4`, then `4→5→6→7` left — zero diagonal flyovers).
- **Sketch Engine Primitives:** `line`, `circle`, `rect` (overshot corners), `arrow`, `curvedArrow`, `starburst`, `stickFigure`, `hatch`, `wash` (organic watercolor), `highlight`, `mountBoilGroup` (stepped 8 fps boil), and `revealStage` (progressive beat reveals).
- **SFX (`assets/sfx/`):** `page_pan.wav` (camera pans, `0.42–0.48`), `pencil_stroke.wav` (progressive reveals, `0.30–0.36`), `ink_chime.wav` (intro/payoff/outro, `0.32–0.38`).

## 3. Optional `brand.json`
Pass a `brand.json` (see `templates/brand.example.json`) to override CSS tokens: `name`, `accent`, `bg`, `ink`, `muted`, `fontDisplay`, `fontMono`, `watermarkText`.

## 4. Non-Negotiable HyperFrames Rules
1. **Single paused timeline:** Register `window.__timelines["main"] = tl`; no `Math.random()` or `Date.now()`.
2. **No CSS/GSAP transform conflict:** Never combine initial CSS `transform` with GSAP transform tweens on the same element; use `gsap.fromTo(...)`.
3. **SVG origin:** Always use `svgOrigin: "x y"` (never `transformOrigin: "xpx ypx"`) on SVG elements.
4. **0.01s visual gap:** Leave `0.01s` between consecutive `.clip` blocks on the same `data-track-index`.
5. **Audio tags:** Every `<audio>` MUST have a unique `id`, its own `data-track-index`, and MUST NOT set `crossorigin`.
6. **Caption safe zone:** Keep scene graphics above `y = 860` (`16:9`) or `y = 1400` (`9:16`) with ≥ 4.5:1 contrast.

## 5. QA Visual Critic Checklist
After `scripts/qa.mjs` passes (`check`, `ffprobe`, `freezedetect ≤ 3.0s`, `volumedetect`), inspect `work/contact-sheet.png`:
- **Anti-slideshow:** Hero visual fills 60–85% of the frame and transforms every 2–3s.
- **Legibility:** Zero clipped, overlapping, low-contrast, or `< 28px` labels.
- **Clear captions:** Bottom captions never collide with diagrams or labels; no single-word orphans.
- **Bookends & variety:** Clear opening title slate, distinct layouts across beats, clean closing recap.
