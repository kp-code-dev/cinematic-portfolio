#!/usr/bin/env python3
"""
Step 5.10 — Separate public/assets/comic/monitor.png into:
  - public/assets/comic/monitor-bg-frame.png (room + monitor bezel with screen cutout)
  - public/assets/comic/monitor-fg-character.png (foreground character for 3D parallax)
Preserves monitor.png unmodified.
"""

from pathlib import Path
from collections import deque
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
COMIC_DIR = ROOT / "public" / "assets" / "comic"
SRC = COMIC_DIR / "monitor.png"
OUT_BG = COMIC_DIR / "monitor-bg-frame.png"
OUT_FG = COMIC_DIR / "monitor-fg-character.png"

TARGET_W = 1600
TARGET_H = 900


def main() -> int:
    img = Image.open(SRC).convert("RGB").resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
    arr = np.array(img, dtype=np.float32)
    h, w, _ = arr.shape
    lum = arr.mean(axis=2)

    # 1. Identify bright monitor screen region via flood-fill from upper-left/right screen interior
    is_screen_bright = lum > 178.0
    screen_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed points inside the left and right halves of the bright screen
    for sy, sx in [(int(h * 0.25), int(w * 0.28)), (int(h * 0.25), int(w * 0.72)), (int(h * 0.5), int(w * 0.24)), (int(h * 0.5), int(w * 0.76))]:
        if is_screen_bright[sy, sx] and not screen_mask[sy, sx]:
            screen_mask[sy, sx] = True
            q.append((sy, sx))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not screen_mask[ny, nx]:
                if is_screen_bright[ny, nx]:
                    screen_mask[ny, nx] = True
                    q.append((ny, nx))

    # 2. Extract foreground character (head, headphones, shoulders, jacket)
    # Inside screen_mask bounding box (y in [0.32h, 0.75h], x in [0.38w, 0.62w]),
    # non-screen pixels are the character head & headphones; below y=0.68h in central band is shoulders/jacket.
    fg_mask = np.zeros((h, w), dtype=bool)

    # Head + headphones region against bright screen
    head_y0, head_y1 = int(h * 0.34), int(h * 0.76)
    head_x0, head_x1 = int(w * 0.39), int(w * 0.61)
    fg_mask[head_y0:head_y1, head_x0:head_x1] = ~screen_mask[head_y0:head_y1, head_x0:head_x1]

    # Shoulders & torso below monitor bottom edge (y >= 0.68h, central taper)
    for y in range(int(h * 0.67), h):
        t = (y - h * 0.67) / (h * 0.33)
        half_span = int(w * (0.11 + 0.16 * t))
        cx = w // 2
        fg_mask[y, cx - half_span : cx + half_span] = True

    # Smooth fg alpha slightly at boundary
    fg_alpha = (fg_mask.astype(np.float32) * 255.0).astype(np.uint8)
    fg_rgba = np.dstack([arr.astype(np.uint8), fg_alpha])
    Image.fromarray(fg_rgba, mode="RGBA").save(OUT_FG, optimize=True)

    # 3. Background + monitor bezel with screen cutout (alpha = 0 inside screen_mask)
    bg_alpha = np.where(screen_mask, 0, 255).astype(np.uint8)
    bg_rgba = np.dstack([arr.astype(np.uint8), bg_alpha])
    Image.fromarray(bg_rgba, mode="RGBA").save(OUT_BG, optimize=True)

    print("Generated monitor layers:")
    print(f"  - {OUT_BG.relative_to(ROOT)} ({OUT_BG.stat().st_size / 1024:.1f} KB)")
    print(f"  - {OUT_FG.relative_to(ROOT)} ({OUT_FG.stat().st_size / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
