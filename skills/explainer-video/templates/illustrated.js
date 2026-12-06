/**
 * Video Slater — Deterministic Hand-Drawn Sketchbook Engine (illustrated.js)
 * Zero Math.random(): uses a seeded PRNG so HyperFrames renders identically on every seek.
 * Supports organic washes, overshot hand-inked boxes, curved arrows, highlighter swipes,
 * cross-hatching, stick figures, stepped 8fps line boil, and staged beat reveals.
 */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function createSketcher(seed = 42) {
    const rng = mulberry32(seed);
    const jitter = (amp) => (rng() - 0.5) * 2 * amp;

    function multiPassPath(dBuilder, opts = {}) {
      const {
        stroke = "#1c1917",
        strokeWidth = 4,
        passes = 2,
        opacity = 0.94,
        dash = null,
      } = opts;
      const g = svgEl("g");
      for (let p = 0; p < passes; p++) {
        const d = dBuilder(p);
        const attrs = {
          d,
          fill: "none",
          stroke,
          "stroke-width": (strokeWidth * (p === 0 ? 1 : 0.72)).toFixed(2),
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          opacity: p === 0 ? opacity : opacity * 0.68,
        };
        if (dash) attrs["stroke-dasharray"] = dash;
        g.appendChild(svgEl("path", attrs));
      }
      return g;
    }

    function line(x1, y1, x2, y2, opts = {}) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const rough = opts.rough ?? Math.min(7.5, Math.max(2.6, len * 0.006));
      return multiPassPath(() => {
        const mx = (x1 + x2) / 2 + jitter(rough);
        const my = (y1 + y2) / 2 + jitter(rough);
        return `M ${(x1 + jitter(rough * 0.55)).toFixed(1)} ${(y1 + jitter(rough * 0.55)).toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${(x2 + jitter(rough * 0.55)).toFixed(1)} ${(y2 + jitter(rough * 0.55)).toFixed(1)}`;
      }, opts);
    }

    function organicBlobPath(cx, cy, r, steps = 18) {
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rad = r * (0.94 + rng() * 0.12);
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i <= steps; i++) {
        const prev = pts[i - 1];
        const curr = pts[i % steps];
        const mx = ((prev[0] + curr[0]) / 2).toFixed(1);
        const my = ((prev[1] + curr[1]) / 2).toFixed(1);
        d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`;
      }
      return d + " Z";
    }

    function circle(cx, cy, r, opts = {}) {
      const rough = opts.rough ?? Math.max(3.2, r * 0.032);
      const steps = opts.steps ?? 24;
      const g = svgEl("g");
      if (opts.wash) {
        const op = opts.washOpacity ?? 0.35;
        g.appendChild(svgEl("path", { d: organicBlobPath(cx + jitter(3), cy + jitter(3), r * 0.98), fill: opts.wash, opacity: op }));
        g.appendChild(svgEl("path", { d: organicBlobPath(cx + jitter(5), cy + jitter(5), r * 0.91), fill: opts.wash, opacity: op * 0.55 }));
      }
      if (opts.hatch) {
        g.appendChild(hatchCircle(cx, cy, r * 0.9, { stroke: opts.hatch, spacing: opts.hatchSpacing ?? 13, strokeWidth: 2 }));
      }
      g.appendChild(
        multiPassPath(() => {
          const pts = [];
          const startAngle = rng() * Math.PI * 2;
          for (let i = 0; i <= steps + 1; i++) {
            const a = startAngle + (i / steps) * Math.PI * 2;
            const rad = r + jitter(rough);
            pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
          }
          let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
          for (let i = 1; i < pts.length; i++) {
            const prev = pts[i - 1];
            const curr = pts[i];
            const mx = ((prev[0] + curr[0]) / 2).toFixed(1);
            const my = ((prev[1] + curr[1]) / 2).toFixed(1);
            d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`;
          }
          return d;
        }, opts)
      );
      return g;
    }

    function hatchCircle(cx, cy, r, opts = {}) {
      const spacing = opts.spacing ?? 12;
      const g = svgEl("g");
      for (let d = -r + spacing; d < r; d += spacing + jitter(2.5)) {
        const half = Math.sqrt(Math.max(0, r * r - d * d)) * (0.9 + rng() * 0.1);
        const x1 = cx - half * 0.707 + d * 0.707;
        const y1 = cy + half * 0.707 + d * 0.707;
        const x2 = cx + half * 0.707 + d * 0.707;
        const y2 = cy - half * 0.707 + d * 0.707;
        g.appendChild(line(x1, y1, x2, y2, { stroke: opts.stroke ?? "#78716c", strokeWidth: opts.strokeWidth ?? 1.9, passes: 1, rough: 2.2, opacity: 0.48 }));
      }
      return g;
    }

    function rect(x, y, w, h, opts = {}) {
      const g = svgEl("g");
      const over = opts.overshoot ?? 10;
      if (opts.wash) {
        g.appendChild(
          svgEl("rect", {
            x: (x + 6 + jitter(3)).toFixed(1),
            y: (y + 6 + jitter(3)).toFixed(1),
            width: w,
            height: h,
            rx: 10,
            fill: opts.wash,
            opacity: opts.washOpacity ?? 0.28,
          })
        );
      }
      g.appendChild(line(x - over, y, x + w + over, y, opts));
      g.appendChild(line(x + w, y - over, x + w, y + h + over, opts));
      g.appendChild(line(x + w + over, y + h, x - over, y + h, opts));
      g.appendChild(line(x, y + h + over, x, y - over, opts));
      return g;
    }

    function highlight(x, y, w, h, color = "#fde68a", opacity = 0.55) {
      const g = svgEl("g");
      const d = `M ${(x + jitter(4)).toFixed(1)} ${(y + h * 0.55 + jitter(3)).toFixed(1)} Q ${(x + w * 0.5).toFixed(1)} ${(y + h * 0.4 + jitter(4)).toFixed(1)} ${(x + w + jitter(4)).toFixed(1)} ${(y + h * 0.55 + jitter(3)).toFixed(1)}`;
      g.appendChild(
        svgEl("path", {
          d,
          fill: "none",
          stroke: color,
          "stroke-width": h,
          "stroke-linecap": "round",
          opacity,
        })
      );
      return g;
    }

    function arrow(x1, y1, x2, y2, opts = {}) {
      const g = svgEl("g");
      g.appendChild(line(x1, y1, x2, y2, opts));
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const head = opts.headSize ?? 18;
      g.appendChild(line(x2, y2, x2 - Math.cos(angle - 0.5) * head, y2 - Math.sin(angle - 0.5) * head, { ...opts, passes: 1 }));
      g.appendChild(line(x2, y2, x2 - Math.cos(angle + 0.5) * head, y2 - Math.sin(angle + 0.5) * head, { ...opts, passes: 1 }));
      return g;
    }

    function curvedArrow(x1, y1, cx, cy, x2, y2, opts = {}) {
      const rough = opts.rough ?? 3.5;
      const g = svgEl("g");
      g.appendChild(
        multiPassPath(() => {
          return `M ${(x1 + jitter(rough * 0.5)).toFixed(1)} ${(y1 + jitter(rough * 0.5)).toFixed(1)} Q ${(cx + jitter(rough)).toFixed(1)} ${(cy + jitter(rough)).toFixed(1)} ${(x2 + jitter(rough * 0.5)).toFixed(1)} ${(y2 + jitter(rough * 0.5)).toFixed(1)}`;
        }, opts)
      );
      const angle = Math.atan2(y2 - cy, x2 - cx);
      const head = opts.headSize ?? 18;
      g.appendChild(line(x2, y2, x2 - Math.cos(angle - 0.5) * head, y2 - Math.sin(angle - 0.5) * head, { ...opts, passes: 1 }));
      g.appendChild(line(x2, y2, x2 - Math.cos(angle + 0.5) * head, y2 - Math.sin(angle + 0.5) * head, { ...opts, passes: 1 }));
      return g;
    }

    function starburst(cx, cy, innerR, outerR, rays = 14, opts = {}) {
      const g = svgEl("g");
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + jitter(0.08);
        const r1 = innerR + jitter(4);
        const r2 = outerR + jitter(12);
        g.appendChild(
          line(
            cx + Math.cos(a) * r1,
            cy + Math.sin(a) * r1,
            cx + Math.cos(a) * r2,
            cy + Math.sin(a) * r2,
            { ...opts, passes: 1, rough: 2.5 }
          )
        );
      }
      return g;
    }

    function stickFigure(cx, cy, scale = 1, pose = "pull-left", opts = {}) {
      const g = svgEl("g");
      const s = scale;
      const stroke = opts.stroke ?? "#1c1917";
      const sw = opts.strokeWidth ?? 4.5;
      const lean = pose === "pull-left" ? -18 * s : pose === "pull-right" ? 18 * s : 0;
      g.appendChild(circle(cx + lean, cy - 52 * s, 16 * s, { stroke, strokeWidth: sw, rough: 2.2, wash: opts.wash }));
      g.appendChild(line(cx + lean, cy - 36 * s, cx, cy + 10 * s, { stroke, strokeWidth: sw, rough: 2.2 }));
      g.appendChild(line(cx, cy + 10 * s, cx - 22 * s, cy + 52 * s, { stroke, strokeWidth: sw, rough: 2.0 }));
      g.appendChild(line(cx, cy + 10 * s, cx + 22 * s, cy + 52 * s, { stroke, strokeWidth: sw, rough: 2.0 }));
      const reachX = pose === "pull-left" ? cx + 38 * s : pose === "pull-right" ? cx - 38 * s : cx + 30 * s;
      g.appendChild(line(cx + lean * 0.6, cy - 18 * s, reachX, cy - 8 * s, { stroke, strokeWidth: sw, rough: 2.0 }));
      g.appendChild(line(cx + lean * 0.6, cy - 8 * s, reachX, cy - 2 * s, { stroke, strokeWidth: sw, rough: 2.0 }));
      return g;
    }

    return { line, circle, hatchCircle, rect, highlight, arrow, curvedArrow, starburst, stickFigure, svgEl };
  }

  /**
   * Build 3 deterministic frame variations for authentic 8fps hand-drawn line boil.
   */
  function mountBoilGroup(parentSvg, tl, startTime, duration, fps, drawFn, baseSeed = 100) {
    const frames = [0, 1, 2].map((idx) => {
      const g = svgEl("g", { class: `boil-frame boil-${idx}` });
      drawFn(createSketcher(baseSeed + idx * 97), g);
      g.style.opacity = idx === 0 ? "1" : "0";
      parentSvg.appendChild(g);
      return g;
    });

    const step = 1 / fps;
    const totalSteps = Math.max(1, Math.floor(duration / step));
    for (let s = 0; s < totalSteps; s++) {
      const t = startTime + s * step;
      const active = s % 3;
      for (let f = 0; f < 3; f++) {
        tl.set(frames[f], { opacity: f === active ? 1 : 0 }, t);
      }
    }
    return frames;
  }

  /**
   * Reveal all elements matching `.stage-<id>` across the 3 boil frames with a crisp pop-in.
   */
  function revealStage(tl, stageClass, startTime, duration = 0.45) {
    const sel = String(stageClass).startsWith(".") ? stageClass : `.${stageClass}`;
    tl.fromTo(
      sel,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration, ease: "power2.out" },
      startTime
    );
  }

  window.VideoSlaterSketch = {
    createSketcher,
    mountBoilGroup,
    revealStage,
    svgEl,
  };
})();
