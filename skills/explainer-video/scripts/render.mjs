#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, probeDuration, runHyperframes } from "./lib/hf.mjs";

const args = parseArgs(process.argv.slice(2));
const projectDir = path.resolve(args.project || process.cwd());
const quality = args.quality || "delivery";
const outPath = path.resolve(args.output || path.join(projectDir, "renders", "video.mp4"));

if (!fs.existsSync(path.join(projectDir, "index.html"))) {
  console.error(`Missing index.html in ${projectDir}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const res = runHyperframes(["render", "--quality", quality, "-o", outPath], {
  cwd: projectDir,
  stdio: "inherit",
});

if (res.status !== 0 || !fs.existsSync(outPath)) {
  console.error("Final render failed.");
  process.exit(1);
}

const duration = probeDuration(outPath);
const sizeBytes = fs.statSync(outPath).size;
const probeOut = execFileSync(
  "ffprobe",
  ["-v", "error", "-show_streams", "-of", "json", outPath],
  { encoding: "utf8" }
);
const streams = JSON.parse(probeOut).streams || [];

console.log(
  JSON.stringify(
    {
      ok: true,
      output: outPath,
      quality,
      duration_s: duration,
      size_mb: Number((sizeBytes / (1024 * 1024)).toFixed(2)),
      streams: streams.map((s) => `${s.codec_type}:${s.codec_name}`),
    },
    null,
    2
  )
);
