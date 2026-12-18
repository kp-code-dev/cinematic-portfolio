#!/usr/bin/env python3
"""
Step 5.14.4 — Non-destructive Audio Optimization.
Generates size-optimized MP3 variants in public/assets/audio/optimized/ without modifying originals.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "assets" / "audio"
OPT_DIR = AUDIO_DIR / "optimized"

BITRATES = {
    "marvel-theme.mp3": "128k",
    "bass-rumble.mp3": "112k",
    "camera-whoosh.mp3": "112k",
    "coffee-impact.mp3": "96k",
    "comic-flip.mp3": "112k",
    "electric-zap.mp3": "96k",
    "key-impact.mp3": "112k",
    "keyboard.mp3": "112k",
    "metal-reveal.mp3": "128k",
    "metal-swing.mp3": "112k",
}


def main() -> int:
    if not shutil.which("ffmpeg"):
        print("ERROR: ffmpeg not found.", file=sys.stderr)
        return 1

    OPT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {"totalOriginalBytes": 0, "totalOptimizedBytes": 0, "audio": {}}

    for fname, bitrate in BITRATES.items():
        src = AUDIO_DIR / fname
        if not src.exists():
            continue
        dst = OPT_DIR / fname
        orig_bytes = src.stat().st_size

        subprocess.check_call(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                str(src),
                "-c:a",
                "libmp3lame",
                "-b:a",
                bitrate,
                "-map_metadata",
                "-1",
                str(dst),
            ]
        )

        opt_bytes = dst.stat().st_size
        savings = round((1 - opt_bytes / orig_bytes) * 100, 1)
        manifest["totalOriginalBytes"] += orig_bytes
        manifest["totalOptimizedBytes"] += opt_bytes
        manifest["audio"][fname] = {
            "originalPath": f"/assets/audio/{fname}",
            "optimizedPath": f"/assets/audio/optimized/{fname}",
            "targetBitrate": bitrate,
            "originalBytes": orig_bytes,
            "optimizedBytes": opt_bytes,
            "savingsPercent": savings,
        }
        print(f"  {fname:20s}: {orig_bytes/1024:6.1f} KB -> {opt_bytes/1024:6.1f} KB (-{savings}%) [{bitrate}]")

    (OPT_DIR / "audio-manifest.json").write_text(json.dumps(manifest, indent=2))
    tot_o = manifest["totalOriginalBytes"] / 1024
    tot_n = manifest["totalOptimizedBytes"] / 1024
    print(f"\nTotal Audio: {tot_o:.1f} KB -> {tot_n:.1f} KB (-{(1 - tot_n / tot_o) * 100:.1f}%)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
