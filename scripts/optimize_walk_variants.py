#!/usr/bin/env python3
"""
Step 5.14.3 — Generate quality-tiered packed-alpha MP4 variants (24 fps native),
lossless/high-quality RGBA WebP final stills, and video-manifest.json.
Preserves walk.mp4 and walk-packed.mp4 unmodified.
"""

import json
import subprocess
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WALK_DIR = ROOT / "public" / "assets" / "walk"
OPT_DIR = WALK_DIR / "optimized"

SRC_PACKED = WALK_DIR / "walk-packed.mp4"
SRC_POSTER = WALK_DIR / "walk-poster.png"

VARIANTS = [
    {
        "quality": "low",
        "filename": "walk-packed-low.mp4",
        "width": 640,
        "height": 480,
        "sourceEquivalent": "480p",
        "crf": 23,
    },
    {
        "quality": "medium",
        "filename": "walk-packed-medium.mp4",
        "width": 960,
        "height": 720,
        "sourceEquivalent": "720p",
        "crf": 21,
    },
    {
        "quality": "high",
        "filename": "walk-packed-high.mp4",
        "width": 1440,
        "height": 1080,
        "sourceEquivalent": "1080p",
        "crf": 20,
    },
]


def ffprobe_info(path: Path) -> dict:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            str(path),
        ]
    )
    return json.loads(out)


def main() -> int:
    if not SRC_PACKED.exists() or not SRC_POSTER.exists():
        print("ERROR: Expected walk-packed.mp4 and walk-poster.png in public/assets/walk/", file=sys.stderr)
        return 1

    OPT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {"variants": {}, "stills": {}}

    for v in VARIANTS:
        out_path = OPT_DIR / v["filename"]
        print(f"Encoding {v['quality']} ({v['width']}x{v['height']} @ 24fps, CRF {v['crf']})...")
        cmd = [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(SRC_PACKED),
            "-vf",
            f"fps=24,scale={v['width']}:{v['height']}:flags=lanczos",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-level",
            "4.0",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            str(v["crf"]),
            "-preset",
            "medium",
            "-g",
            "48",
            "-movflags",
            "+faststart",
            "-an",
            str(out_path),
        ]
        subprocess.check_call(cmd)

        probe = ffprobe_info(out_path)
        vs = next(s for s in probe["streams"] if s["codec_type"] == "video")
        manifest["variants"][v["quality"]] = {
            "path": f"/assets/walk/optimized/{v['filename']}",
            "codec": vs["codec_name"],
            "encodedResolution": f"{v['width']}x{v['height']}",
            "sourceEquivalentResolution": v["sourceEquivalent"],
            "fps": 24,
            "duration": round(float(probe["format"]["duration"]), 3),
            "sizeBytes": int(probe["format"]["size"]),
            "layout": "side-by-side (left: RGB, right: grayscale alpha)",
            "quality": v["quality"],
        }

    # Generate WebP stills (preserve RGBA transparency)
    im = Image.open(SRC_POSTER).convert("RGBA")
    for name in ("walk-poster.webp", "walk-final.webp"):
        out_webp = OPT_DIR / name
        im.save(out_webp, format="WEBP", quality=90, method=6)
        manifest["stills"][name] = {
            "path": f"/assets/walk/optimized/{name}",
            "dimensions": f"{im.width}x{im.height}",
            "sizeBytes": out_webp.stat().st_size,
        }

    manifest_path = OPT_DIR / "video-manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2))
    print("\nGenerated optimized walk assets:")
    for q, info in manifest["variants"].items():
        print(f"  - {info['path']} ({info['sizeBytes'] / 1024:.1f} KB)")
    for s, info in manifest["stills"].items():
        print(f"  - {info['path']} ({info['sizeBytes'] / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
