#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, probeDuration, runHyperframes } from "./lib/hf.mjs";

const args = parseArgs(process.argv.slice(2));
const projectDir = path.resolve(args.project || process.cwd());
const quality = args.draft ? "draft" : (args.quality || "draft");
const skipRender = Boolean(args["skip-render"]);
const videoArg = path.resolve(args.video || path.join(projectDir, "renders", quality === "draft" ? "draft.mp4" : "video.mp4"));

if (!fs.existsSync(path.join(projectDir, "index.html"))) {
  console.error(`Missing index.html in project directory: ${projectDir}`);
  process.exit(1);
}

const workDir = path.join(projectDir, "work");
const framesDir = path.join(workDir, "frames");
fs.mkdirSync(path.dirname(videoArg), { recursive: true });
fs.mkdirSync(framesDir, { recursive: true });

const report = {
  project: projectDir,
  checks: {},
  passed: true,
};

// 1. HyperFrames check (lint + runtime + layout + contrast)
const checkRes = runHyperframes(["check", "--json"], { cwd: projectDir });
let checkJson = null;
try {
  checkJson = JSON.parse(checkRes.stdout || "{}");
} catch {
  checkJson = { rawStdout: checkRes.stdout, rawStderr: checkRes.stderr };
}
report.checks.hyperframes_check = {
  ok: checkRes.status === 0,
  detail: checkJson,
};
if (checkRes.status !== 0) {
  report.passed = false;
  console.error("FAIL: hyperframes check failed.");
  console.log(JSON.stringify(report, null, 2));
  process.exit(1);
}

// 2. Render draft (unless --skip-render)
if (!skipRender) {
  const renderRes = runHyperframes(["render", "--quality", quality, "-o", videoArg], {
    cwd: projectDir,
  });
  report.checks.render = {
    ok: renderRes.status === 0,
    output: videoArg,
    stderr: renderRes.status === 0 ? undefined : renderRes.stderr,
  };
  if (renderRes.status !== 0 || !fs.existsSync(videoArg)) {
    report.passed = false;
    console.error("FAIL: HyperFrames render failed.");
    console.log(JSON.stringify(report, null, 2));
    process.exit(1);
  }
}

if (!fs.existsSync(videoArg)) {
  console.error(`Video file not found for media QA: ${videoArg}`);
  process.exit(1);
}

// 3. ffprobe stream verification
const probeOut = execFileSync(
  "ffprobe",
  ["-v", "error", "-show_streams", "-show_format", "-of", "json", videoArg],
  { encoding: "utf8" }
);
const probe = JSON.parse(probeOut);
const streams = probe.streams || [];
const hasVideo = streams.some((s) => s.codec_type === "video");
const audioStream = streams.find((s) => s.codec_type === "audio");
const duration = probeDuration(videoArg);

report.checks.ffprobe = {
  ok: hasVideo && duration > 0,
  duration_s: duration,
  hasVideo,
  audioCodec: audioStream ? audioStream.codec_name : null,
};
if (!hasVideo || duration <= 0) {
  report.passed = false;
}

// 4. FFmpeg freezedetect (flag frozen visuals > 3.0s at -50dB)
const freezeRes = spawnSync(
  "ffmpeg",
  ["-i", videoArg, "-vf", "freezedetect=n=-50dB:d=3.0", "-f", "null", "-"],
  { encoding: "utf8" }
);
const freezeMatches = [...(freezeRes.stderr || "").matchAll(/freeze_duration:\s*([0-9.]+)/g)].map((m) =>
  parseFloat(m[1])
);
report.checks.freezedetect = {
  ok: freezeMatches.length === 0,
  frozenSpans_s: freezeMatches,
};
if (freezeMatches.length > 0) {
  report.passed = false;
}

// 5. FFmpeg volumedetect (when audio is present)
if (audioStream) {
  const volRes = spawnSync(
    "ffmpeg",
    ["-i", videoArg, "-af", "volumedetect", "-f", "null", "-"],
    { encoding: "utf8" }
  );
  const maxMatch = (volRes.stderr || "").match(/max_volume:\s*([-\d.]+)\s*dB/);
  const meanMatch = (volRes.stderr || "").match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const maxDb = maxMatch ? parseFloat(maxMatch[1]) : null;
  const meanDb = meanMatch ? parseFloat(meanMatch[1]) : null;
  const volOk = maxDb !== null && maxDb <= -0.1 && (meanDb === null || meanDb > -50);
  report.checks.volumedetect = { ok: volOk, max_volume_db: maxDb, mean_volume_db: meanDb };
  if (!volOk) report.passed = false;
}

// 6. Generate 6-frame contact sheet at beat midpoints
const metaPath = path.join(projectDir, "audio_meta.json");
let timestamps = [];
if (fs.existsSync(metaPath)) {
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  if (Array.isArray(meta.voices) && meta.voices.length > 0) {
    timestamps = meta.voices.slice(0, 6).map((v) => Number(((v.start + v.end) / 2).toFixed(3)));
  }
}
while (timestamps.length < 6) {
  const idx = timestamps.length;
  timestamps.push(Number((((idx + 0.5) / 6) * duration).toFixed(3)));
}

const extracted = [];
for (let i = 0; i < timestamps.length; i++) {
  const t = Math.min(Math.max(0.05, timestamps[i]), Math.max(0.1, duration - 0.05));
  const frameOut = path.join(framesDir, `beat-${i + 1}.png`);
  execFileSync(
    "ffmpeg",
    ["-y", "-ss", String(t), "-i", videoArg, "-frames:v", "1", "-q:v", "2", frameOut],
    { stdio: "ignore" }
  );
  extracted.push(frameOut);
}

const contactSheetPath = path.join(workDir, "contact-sheet.png");
execFileSync(
  "ffmpeg",
  [
    "-y",
    ...extracted.flatMap((f) => ["-i", f]),
    "-filter_complex",
    "concat=n=6:v=1:a=0,scale=640:-1,tile=3x2:padding=8:color=0x0b0e14",
    contactSheetPath,
  ],
  { stdio: "ignore" }
);
report.contactSheet = contactSheetPath;

console.log(JSON.stringify(report, null, 2));
if (!report.passed) {
  process.exit(1);
}
