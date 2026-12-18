#!/usr/bin/env python3
"""
Step 5.14.4 — Font Audit & Manifest Generator.
Preserves original .otf files (required by Three.js opentype.js geometry).
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = ROOT / "public" / "assets" / "fonts"
OPT_DIR = FONT_DIR / "optimized"


def main() -> int:
    OPT_DIR.mkdir(parents=True, exist_ok=True)
    fonts = {}
    total = 0

    for fname in ("bentonsans-extracomp-black.otf", "Tungsten-Semibold.otf"):
        p = FONT_DIR / fname
        if p.exists():
            sz = p.stat().st_size
            total += sz
            fonts[fname] = {
                "path": f"/assets/fonts/{fname}",
                "format": "otf",
                "sizeBytes": sz,
                "usedBy": ["HTML CSS @font-face", "Three.js opentype.js 3D geometry"],
                "woff2Converted": False,
                "reason": "fontTools not installed and .otf required by opentype.js; combined size is 71 KB",
            }
            print(f"  {fname:32s}: {sz/1024:6.1f} KB (preserved .otf)")

    manifest = {"totalBytes": total, "fonts": fonts}
    (OPT_DIR / "font-manifest.json").write_text(json.dumps(manifest, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
