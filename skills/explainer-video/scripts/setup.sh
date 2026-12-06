#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../../.." && pwd)"

echo "=== Explainer Video Environment Check ==="

missing=0

check_cmd() {
  local name="$1"
  local hint="$2"
  if command -v "$name" >/dev/null 2>&1; then
    echo "OK   $name -> $(command -v "$name")"
  else
    echo "MISS $name -> $hint"
    missing=1
  fi
}

check_cmd node "Install Node.js 22+ (brew install node)"
check_cmd ffmpeg "Install FFmpeg (brew install ffmpeg)"
check_cmd ffprobe "Install FFmpeg/FFprobe (brew install ffmpeg)"

if command -v node >/dev/null 2>&1; then
  node_major=$(node -p 'process.versions.node.split(".")[0]')
  if [ "$node_major" -lt 22 ]; then
    echo "WARN node $(node -v) detected; Node.js 22+ is recommended for HyperFrames."
  fi
fi

# Check HyperFrames resolution (global, npx cache, or npx)
node --input-type=module -e "
import { resolveHyperframes, runHyperframes } from '${SCRIPT_DIR}/lib/hf.mjs';
const r = resolveHyperframes();
console.log('INFO hyperframes route ->', r.cmd, r.prefixArgs.join(' '));
const ver = runHyperframes(['--version']);
if (ver.status === 0) {
  console.log('OK   hyperframes ->', ver.stdout.trim());
} else {
  console.log('WARN hyperframes not yet cached locally; run: npx --yes hyperframes --version');
}
"

# Check local ASR (whisper-cli / parakeet)
if command -v whisper-cli >/dev/null 2>&1; then
  echo "OK   whisper-cli -> $(command -v whisper-cli)"
else
  echo "INFO whisper-cli not on PATH (HyperFrames can auto-install or use Parakeet)"
fi

# Check Kokoro local TTS dependencies (.venv -> HYPERFRAMES_PYTHON -> python3)
kokoro_py=""
for candidate in "${REPO_ROOT}/.venv/bin/python3" "${HYPERFRAMES_PYTHON:-}" "$(command -v python3 2>/dev/null || true)"; do
  if [ -n "$candidate" ] && [ -x "$candidate" ]; then
    if "$candidate" -c "import kokoro_onnx, soundfile" >/dev/null 2>&1; then
      kokoro_py="$candidate"
      break
    fi
  fi
done

if [ -n "$kokoro_py" ]; then
  echo "OK   kokoro-onnx + soundfile -> $kokoro_py"
else
  echo "WARN kokoro-onnx not found. Install in a local venv (PEP 668 safe):"
  echo "     python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile"
fi

# Optional BYOK upgrade
if [ -n "${HEYGEN_API_KEY:-}" ]; then
  echo "OK   HEYGEN_API_KEY is set (BYOK voice upgrade enabled)"
else
  echo "INFO HEYGEN_API_KEY not set (using zero-key local Kokoro default)"
fi

if [ "$missing" -ne 0 ]; then
  echo ""
  echo "One or more required tools are missing. Install them before running audio/render."
  exit 1
fi

echo "=== Environment ready ==="
