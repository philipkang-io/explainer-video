/**
 * Word-synced kinetic caption scheduler for Video Slater (HyperFrames-safe).
 * Reads window.__VIDEO_SLATER_AUDIO__ (written to word_timings.js by audio.mjs),
 * groups words on sentence/pause boundaries with orphan rebalancing (4+1 -> 3+2),
 * enforces a readable hold floor, and hard-kills visibility at each group end.
 */
(function () {
  function groupWords(words, maxWords = 4, pauseGapS = 0.22) {
    const groups = [];
    let current = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const prev = current[current.length - 1];
      const gap = prev ? Number(w.start) - Number(prev.end) : 0;
      const endsSentence = prev && /[.!?]$/.test(String(prev.text || ""));
      if (current.length > 0 && (current.length >= maxWords || gap >= pauseGapS || endsSentence)) {
        groups.push(current);
        current = [];
      }
      current.push(w);
    }
    if (current.length > 0) groups.push(current);

    // Rebalance single-word orphans (4+1 -> 3+2) unless intentional standalone sentence
    for (let i = 1; i < groups.length; i++) {
      const cur = groups[i];
      const prev = groups[i - 1];
      if (cur.length === 1 && prev.length >= 2) {
        const prevLast = prev[prev.length - 1];
        const gap = Number(cur[0].start) - Number(prevLast.end);
        const prevEndedSentence = /[.!?]$/.test(String(prevLast.text || ""));
        if (!prevEndedSentence && gap < pauseGapS) {
          cur.unshift(prev.pop());
        }
      }
    }
    return groups;
  }

  window.mountVideoSlaterCaptions = function mountVideoSlaterCaptions(tl, containerEl, words, opts = {}) {
    if (!tl || !containerEl || !Array.isArray(words) || words.length === 0) return;
    const offsetS = Number(opts.offsetS || 0);
    const maxEndS = opts.maxEndS !== undefined ? Number(opts.maxEndS) : Infinity;
    const minHoldS = opts.minHoldS !== undefined ? Number(opts.minHoldS) : 0.72;
    const groups = groupWords(words, opts.maxWords || 4, opts.pauseGapS || 0.22);
    containerEl.innerHTML = "";

    groups.forEach((group, idx) => {
      const start = Math.max(0, Number(group[0].start) + offsetS);
      const lastEnd = Number(group[group.length - 1].end) + offsetS;
      const nextGroupStart =
        idx + 1 < groups.length
          ? Number(groups[idx + 1][0].start) + offsetS
          : Math.max(lastEnd + 0.45, start + minHoldS + 0.02);
      const desiredEnd = Math.max(lastEnd + 0.18, start + minHoldS);
      const end = Math.min(desiredEnd, nextGroupStart - 0.02, maxEndS);
      const dur = end - start;
      if (dur <= 0.04) return;

      const lineEl = document.createElement("div");
      lineEl.className = "vs-caption-group";
      lineEl.style.opacity = "0";
      lineEl.style.visibility = "hidden";

      group.forEach((w) => {
        const span = document.createElement("span");
        span.className = "vs-caption-word";
        span.textContent = w.text + " ";
        lineEl.appendChild(span);
      });

      containerEl.appendChild(lineEl);

      const fadeDur = Math.min(0.1, dur * 0.25);
      tl.set(lineEl, { visibility: "visible", opacity: 0 }, start);
      tl.to(lineEl, { opacity: 1, duration: fadeDur, ease: "power2.out" }, start);

      const wordEls = lineEl.querySelectorAll(".vs-caption-word");
      group.forEach((w, wIdx) => {
        const wStart = Math.max(start, Number(w.start) + offsetS);
        tl.to(wordEls[wIdx], { color: "var(--vs-ink, #F4F6FA)", duration: 0.06 }, wStart);
      });

      tl.to(lineEl, { opacity: 0, duration: fadeDur, ease: "power2.in" }, end - fadeDur);
      tl.set(lineEl, { opacity: 0, visibility: "hidden" }, end);
    });
  };
})();
