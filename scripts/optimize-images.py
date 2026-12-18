#!/usr/bin/env python3
"""
Step 5.14.4 — Non-destructive Comic & Monitor Image Optimization.
Generates WebP variants in public/assets/comic/optimized/ without modifying originals.
"""

import json
import sys
from pathlib import Path
from PIL import Image, features

ROOT = Path(__file__).resolve().parent.parent
COMIC_DIR = ROOT / "public" / "assets" / "comic"
OPT_DIR = COMIC_DIR / "optimized"

TARGETS = [
    "comic-me.png",
    "developer.png",
    "eyes.png",
    "headphones.png",
    "hands.png",
    "coffee.png",
    "cables.png",
    "last-key.png",
    "monitor.png",
    "monitor-bg-frame.png",
]

MAX_WIDTH = 1600
WEBP_QUALITY = 88


def main() -> int:
    if not features.check("webp"):
        print("ERROR: Pillow WebP encoder not available.", file=sys.stderr)
        return 1

    OPT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {"totalOriginalBytes": 0, "totalOptimizedBytes": 0, "images": {}}

    for fname in TARGETS:
        src = COMIC_DIR / fname
        if not src.exists():
            print(f"WARN: Missing {src}", file=sys.stderr)
            continue

        out_name = src.stem + ".webp"
        dst = OPT_DIR / out_name
        orig_bytes = src.stat().st_size

        with Image.open(src) as im:
            has_alpha = im.mode in ("RGBA", "LA") or ("transparency" in im.info)
            mode = "RGBA" if has_alpha else "RGB"
            img = im.convert(mode)
            orig_dims = f"{img.width}x{img.height}"

            if img.width > MAX_WIDTH:
                new_h = round(img.height * (MAX_WIDTH / img.width))
                img = img.resize((MAX_WIDTH, new_h), Image.Resampling.LANCZOS)

            img.save(dst, format="WEBP", quality=WEBP_QUALITY, method=6)
            opt_dims = f"{img.width}x{img.height}"

        opt_bytes = dst.stat().st_size
        savings = round((1 - opt_bytes / orig_bytes) * 100, 1)
        manifest["totalOriginalBytes"] += orig_bytes
        manifest["totalOptimizedBytes"] += opt_bytes
        manifest["images"][fname] = {
            "originalPath": f"/assets/comic/{fname}",
            "optimizedPath": f"/assets/comic/optimized/{out_name}",
            "originalDimensions": orig_dims,
            "optimizedDimensions": opt_dims,
            "hasAlpha": has_alpha,
            "originalBytes": orig_bytes,
            "optimizedBytes": opt_bytes,
            "savingsPercent": savings,
        }
        print(f"  {fname:22s}: {orig_bytes/1024:8.1f} KB -> {opt_bytes/1024:6.1f} KB (-{savings}%) [{opt_dims}]")

    (OPT_DIR / "image-manifest.json").write_text(json.dumps(manifest, indent=2))
    tot_o = manifest["totalOriginalBytes"] / (1024 * 1024)
    tot_n = manifest["totalOptimizedBytes"] / (1024 * 1024)
    print(f"\nTotal Comic Images: {tot_o:.2f} MB -> {tot_n:.2f} MB (-{(1 - tot_n / tot_o) * 100:.1f}%)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
