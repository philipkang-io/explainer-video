#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, probeDuration, runHyperframes } from "./lib/hf.mjs";

const args = parseArgs(process.argv.slice(2));
const requestPath = args.request;
const outDir = args["out-dir"] || process.cwd();
const provider = (args.provider || "kokoro").toLowerCase();
const voice = args.voice || "af_heart";
const speed = String(args.speed || "1.0");
const bgmMode = (args.bgm || "auto").toLowerCase();
const bgmFileArg = args["bgm-file"] || null;
const bgmVolume = parseFloat(args["bgm-volume"] || "0.14");
const introOffset = parseFloat(args["intro-offset"] || "0");
const outroPad = parseFloat(args["outro-pad"] || "0");

if (!requestPath || !fs.existsSync(requestPath)) {
  console.error("Usage: node audio.mjs --request <audio_request.json> --out-dir <projectDir> [--provider kokoro|heygen|silent] [--voice af_heart] [--bgm auto|none] [--bgm-file path] [--intro-offset 2.6] [--outro-pad 3.4]");
  process.exit(1);
}

const request = JSON.parse(fs.readFileSync(requestPath, "utf8"));
const lines = Array.isArray(request.lines) ? request.lines : [];
if (lines.length === 0) {
  console.error("audio_request.json must contain a non-empty 'lines' array.");
  process.exit(1);
}

const voiceDir = path.join(outDir, "assets", "voice");
const bgmDir = path.join(outDir, "assets", "bgm");
const workDir = path.join(outDir, "work");
fs.mkdirSync(voiceDir, { recursive: true });
fs.mkdirSync(bgmDir, { recursive: true });
fs.mkdirSync(workDir, { recursive: true });

function synthesizeKokoro(text, outWav) {
  const res = runHyperframes([
    "tts",
    text,
    "-v",
    voice,
    "-s",
    speed,
    "-o",
    outWav,
  ]);
  if (res.status !== 0) {
    throw new Error(
      `Kokoro TTS failed for ${path.basename(outWav)}.\n` +
        `Stderr: ${res.stderr || res.stdout}\n` +
        `Fix: ensure Kokoro is installed (pip install kokoro-onnx soundfile) or pass --provider heygen|gemini|silent.`
    );
  }
}

async function synthesizeHeygen(text, outWav) {
  const apiKey = process.env.HEYGEN_API_KEY;
  if (!apiKey) {
    throw new Error("HEYGEN_API_KEY is required for --provider heygen. Omit --provider to use zero-key Kokoro.");
  }
  const res = await fetch("https://api.heygen.com/v3/audio/text_to_speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Api-Key": apiKey,
    },
    body: JSON.stringify({
      text,
      voice_id: voice === "af_heart" ? "06c816b952f14fa9b3a6c42aa151f731" : voice,
      speed: parseFloat(speed),
    }),
  });
  if (!res.ok) {
    throw new Error(`HeyGen TTS HTTP ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  const audioUrl = json?.data?.audio_url || json?.audio_url;
  if (!audioUrl) {
    throw new Error(`Unexpected HeyGen TTS response: ${JSON.stringify(json)}`);
  }
  const mp3Path = outWav.replace(/\.wav$/, ".mp3");
  const audioBuf = Buffer.from(await (await fetch(audioUrl)).arrayBuffer());
  fs.writeFileSync(mp3Path, audioBuf);
  execFileSync("ffmpeg", ["-y", "-i", mp3Path, "-ar", "44100", "-ac", "1", outWav], { stdio: "ignore" });
  return json?.data?.word_timestamps || null;
}

function estimateWords(text, startOffset, durationS, idPrefix) {
  const raw = text.trim().split(/\s+/).filter(Boolean);
  if (raw.length === 0) return [];
  const slice = durationS / raw.length;
  return raw.map((word, idx) => ({
    id: `${idPrefix}_w${idx}`,
    text: word,
    start: Number((startOffset + idx * slice).toFixed(3)),
    end: Number((startOffset + (idx + 1) * slice).toFixed(3)),
  }));
}

function transcribeClip(wavPath, projectDir) {
  const res = runHyperframes([
    "transcribe",
    wavPath,
    "-d",
    projectDir,
    "--model",
    "small.en",
    "--no-runtime-install",
    "--optional",
    "--json",
  ]);
  if (res.status !== 0 || !res.stdout.trim()) return null;
  try {
    const parsed = JSON.parse(res.stdout);
    const words = parsed?.words || parsed?.transcript?.words;
    if (!Array.isArray(words) || words.length === 0) return null;
    // Strip common whisper hallucination tokens over trailing silence
    return words.filter((w) => {
      const t = String(w.text || w.word || "").trim();
      return t && !/^[♪]+$/.test(t);
    });
  } catch {
    return null;
  }
}

function generateFreeAmbientBgm(durationS, outWav) {
  // Warm, restrained D-major-9 ambient pad synthesized locally via FFmpeg (zero keys, zero network)
  const d = Math.max(2, durationS + 0.5);
  const fadeOutStart = Math.max(0.5, d - 1.2);
  const expr =
    "0.18*sin(2*PI*146.83*t)+" +
    "0.14*sin(2*PI*220.00*t)+" +
    "0.11*sin(2*PI*277.18*t)+" +
    "0.09*sin(2*PI*329.63*t)+" +
    "0.06*sin(2*PI*440.00*t)*(0.6+0.4*sin(2*PI*0.25*t))";
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `aevalsrc=${expr}:s=44100:d=${d.toFixed(3)}`,
      "-af",
      `lowpass=f=1200,afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart.toFixed(3)}:d=1.2,volume=0.45`,
      outWav,
    ],
    { stdio: "ignore" }
  );
}

function formatSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rem = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rem).padStart(3, "0")}`;
}

function buildSrtFromWords(allWords, wordsPerGroup = 4, pauseGapS = 0.22) {
  const groups = [];
  let current = [];
  for (let i = 0; i < allWords.length; i++) {
    const w = allWords[i];
    const prev = current[current.length - 1];
    const gap = prev ? w.start - prev.end : 0;
    const endsSentence = prev && /[.!?]$/.test(prev.text);
    if (current.length > 0 && (current.length >= wordsPerGroup || gap >= pauseGapS || endsSentence)) {
      groups.push(current);
      current = [];
    }
    current.push(w);
  }
  if (current.length > 0) groups.push(current);
  for (let i = 1; i < groups.length; i++) {
    const cur = groups[i];
    const prev = groups[i - 1];
    if (cur.length === 1 && prev.length >= 2) {
      const prevLast = prev[prev.length - 1];
      if (!/[.!?]$/.test(prevLast.text) && cur[0].start - prevLast.end < pauseGapS) {
        cur.unshift(prev.pop());
      }
    }
  }
  return groups
    .map((chunk, idx) => {
      const start = chunk[0].start;
      const end = chunk[chunk.length - 1].end;
      const text = chunk.map((w) => w.text).join(" ");
      return `${idx + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${text}\n`;
    })
    .join("\n");
}

async function main() {
  const voices = [];
  const allWords = [];
  let cursor = introOffset;

  for (const line of lines) {
    const id = String(line.id);
    const text = String(line.text || "").trim();
    const outWav = path.join(voiceDir, `${id}.wav`);
    let externalWords = null;

    if (provider === "silent") {
      const est = Math.max(1.8, Number(((text.split(/\s+/).length || 3) / 2.5).toFixed(3)));
      execFileSync(
        "ffmpeg",
        ["-y", "-f", "lavfi", "-i", `anullsrc=r=44100:cl=mono`, "-t", String(est), outWav],
        { stdio: "ignore" }
      );
    } else if (provider === "kokoro") {
      synthesizeKokoro(text, outWav);
    } else if (provider === "heygen") {
      externalWords = await synthesizeHeygen(text, outWav);
    } else {
      throw new Error(`Unknown provider: ${provider}. Supported: kokoro (default), heygen (BYOK), silent.`);
    }

    const durationS = probeDuration(outWav);
    const start = Number(cursor.toFixed(3));
    const end = Number((cursor + durationS).toFixed(3));

    let clipWords = null;
    if (Array.isArray(externalWords) && externalWords.length > 0) {
      clipWords = externalWords.map((w, i) => ({
        id: `${id}_w${i}`,
        text: String(w.word || w.text || "").trim(),
        start: Number((start + Number(w.start || 0)).toFixed(3)),
        end: Number((start + Number(w.end || 0)).toFixed(3)),
      }));
    } else if (provider !== "silent") {
      const transcribed = transcribeClip(outWav, outDir);
      if (transcribed && transcribed.length > 0) {
        clipWords = transcribed.map((w, i) => ({
          id: `${id}_w${i}`,
          text: String(w.text || w.word || "").trim(),
          start: Number((start + Number(w.start || 0)).toFixed(3)),
          end: Number((start + Number(w.end || 0)).toFixed(3)),
        }));
      }
    }

    if (!clipWords || clipWords.length === 0) {
      clipWords = estimateWords(text, start, durationS, id);
    }

    voices.push({
      id,
      text,
      path: path.relative(outDir, outWav),
      start,
      end,
      duration_s: durationS,
      words: clipWords,
    });

    allWords.push(...clipWords);
    cursor = Number((end + 0.08).toFixed(3));
  }

  const totalDuration = Number((cursor + outroPad).toFixed(3));
  let bgmMeta = null;

  if (bgmMode !== "none") {
    const bgmOut = path.join(bgmDir, "track.wav");
    if (bgmFileArg && fs.existsSync(bgmFileArg)) {
      const fadeOutStart = Math.max(0.5, totalDuration - 1.5);
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-stream_loop",
          "-1",
          "-i",
          bgmFileArg,
          "-t",
          String(totalDuration),
          "-af",
          `loudnorm=I=-22:TP=-2:LRA=7,afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart.toFixed(3)}:d=1.5`,
          bgmOut,
        ],
        { stdio: "ignore" }
      );
      bgmMeta = { path: path.relative(outDir, bgmOut), mode: "custom", volume: bgmVolume, duration_s: totalDuration };
    } else {
      generateFreeAmbientBgm(totalDuration, bgmOut);
      bgmMeta = { path: path.relative(outDir, bgmOut), mode: "free-synth", volume: bgmVolume, duration_s: totalDuration };
    }
  }

  const meta = {
    provider,
    voice,
    total_duration_s: totalDuration,
    voices,
    bgm: bgmMeta,
    words: allWords,
  };

  const metaPath = path.join(outDir, "audio_meta.json");
  const srtPath = path.join(outDir, "captions.srt");
  const wordsJsPath = path.join(outDir, "word_timings.js");

  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
  fs.writeFileSync(srtPath, buildSrtFromWords(allWords, 4));
  fs.writeFileSync(wordsJsPath, `window.__VIDEO_SLATER_AUDIO__ = ${JSON.stringify(meta, null, 2)};\n`);

  console.log(JSON.stringify({ ok: true, metaPath, srtPath, total_duration_s: totalDuration, beats: voices.length }, null, 2));
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
