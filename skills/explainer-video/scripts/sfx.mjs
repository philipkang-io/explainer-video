#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, probeDuration } from "./lib/hf.mjs";

const args = parseArgs(process.argv.slice(2));
const outDir = path.resolve(args["out-dir"] || process.cwd());
const mode = (args.mode || "motion").toLowerCase();

const sfxDir = path.join(outDir, "assets", "sfx");
fs.mkdirSync(sfxDir, { recursive: true });

function synth(outFile, filterInput, af) {
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "lavfi", "-i", filterInput, "-af", af, "-ar", "44100", "-ac", "1", outFile],
    { stdio: "ignore" }
  );
  return {
    path: path.relative(outDir, outFile),
    duration_s: probeDuration(outFile),
  };
}

const presets = {
  illustrated: {
    page_pan: () =>
      synth(
        path.join(sfxDir, "page_pan.wav"),
        "anoisesrc=c=pink:r=44100:d=0.45",
        "bandpass=f=950:t=h:w=600,afade=t=in:st=0:d=0.14,afade=t=out:st=0.22:d=0.23,volume=0.70"
      ),
    pencil_stroke: () =>
      synth(
        path.join(sfxDir, "pencil_stroke.wav"),
        "anoisesrc=c=white:r=44100:d=0.22",
        "highpass=f=2200,lowpass=f=5200,afade=t=in:st=0:d=0.04,afade=t=out:st=0.10:d=0.12,volume=0.55"
      ),
    ink_chime: () =>
      synth(
        path.join(sfxDir, "ink_chime.wav"),
        "aevalsrc=0.45*sin(2*PI*587.33*t)*exp(-4.5*t)+0.25*sin(2*PI*880.00*t)*exp(-6.0*t):s=44100:d=0.70",
        "lowpass=f=2400,afade=t=in:st=0:d=0.02,afade=t=out:st=0.45:d=0.25,volume=0.60"
      ),
  },
  motion: {
    whoosh: () =>
      synth(
        path.join(sfxDir, "whoosh.wav"),
        "anoisesrc=c=pink:r=44100:d=0.36",
        "bandpass=f=1300:t=h:w=900,afade=t=in:st=0:d=0.12,afade=t=out:st=0.16:d=0.20,volume=0.70"
      ),
    tick: () =>
      synth(
        path.join(sfxDir, "tick.wav"),
        "aevalsrc=0.6*sin(2*PI*1600*t)*exp(-42*t):s=44100:d=0.10",
        "afade=t=out:st=0.04:d=0.06,volume=0.55"
      ),
    sub_hit: () =>
      synth(
        path.join(sfxDir, "sub_hit.wav"),
        "aevalsrc=0.7*sin(2*PI*(85-35*t)*t)*exp(-5.5*t):s=44100:d=0.55",
        "lowpass=f=180,afade=t=in:st=0:d=0.01,afade=t=out:st=0.30:d=0.25,volume=0.65"
      ),
  },
};

const selected = presets[mode] || presets.motion;
const cues = {};
for (const [name, fn] of Object.entries(selected)) {
  cues[name] = fn();
}

const manifestPath = path.join(outDir, "sfx_manifest.json");
fs.writeFileSync(manifestPath, JSON.stringify({ mode, cues }, null, 2));
console.log(JSON.stringify({ ok: true, mode, manifestPath, cues }, null, 2));
