import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Parse simple `--flag value` and `--bool-flag` CLI arguments.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIdx = token.indexOf("=");
    if (eqIdx !== -1) {
      args[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i++;
    } else {
      args[key] = true;
    }
  }
  return args;
}

/**
 * Compare dotted semver strings (e.g. "0.9.59" > "0.9.20").
 */
function compareSemver(a, b) {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Resolve the HyperFrames CLI command (`cmd`, `prefixArgs`).
 * Prefers HYPERFRAMES_BIN -> PATH -> cached npx hyperframes -> npx fallback.
 */
export function resolveHyperframes() {
  if (process.env.HYPERFRAMES_BIN && fs.existsSync(process.env.HYPERFRAMES_BIN)) {
    return { cmd: process.execPath, prefixArgs: [process.env.HYPERFRAMES_BIN] };
  }

  const whichRes = spawnSync("which", ["hyperframes"], { encoding: "utf8" });
  if (whichRes.status === 0 && whichRes.stdout.trim()) {
    return { cmd: whichRes.stdout.trim(), prefixArgs: [] };
  }

  const npxRoot = path.join(os.homedir(), ".npm", "_npx");
  if (fs.existsSync(npxRoot)) {
    let best = null;
    for (const entry of fs.readdirSync(npxRoot)) {
      const pkgPath = path.join(npxRoot, entry, "node_modules", "hyperframes", "package.json");
      const binPath = path.join(npxRoot, entry, "node_modules", "hyperframes", "bin", "hyperframes.mjs");
      if (!fs.existsSync(pkgPath) || !fs.existsSync(binPath)) continue;
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
        if (!best || compareSemver(pkg.version || "0.0.0", best.version) > 0) {
          best = { version: pkg.version || "0.0.0", binPath };
        }
      } catch {
        // Ignore malformed cache entries
      }
    }
    if (best) {
      return { cmd: process.execPath, prefixArgs: [best.binPath] };
    }
  }

  return { cmd: "npx", prefixArgs: ["--yes", "hyperframes"] };
}

/**
 * Run HyperFrames CLI with the given arguments.
 */
export function runHyperframes(hfArgs, opts = {}) {
  const { cmd, prefixArgs } = resolveHyperframes();
  return spawnSync(cmd, [...prefixArgs, ...hfArgs], {
    encoding: "utf8",
    cwd: opts.cwd || process.cwd(),
    stdio: opts.stdio || "pipe",
    maxBuffer: 20 * 1024 * 1024,
  });
}

/**
 * Return media duration in seconds using ffprobe.
 */
export function probeDuration(filePath) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" }
  );
  const val = parseFloat(out.trim());
  if (!Number.isFinite(val)) {
    throw new Error(`Could not probe duration for ${filePath}`);
  }
  return Number(val.toFixed(3));
}
