# Character Video Processing Pipeline (Step 5.6)

This document describes the offline green-screen removal, spill suppression, character stabilization, and packed-alpha video encoding pipeline for `public/assets/walk/walk.mp4`.

## 1. Source Inspection (`ffprobe`)

Command:
```bash
ffprobe -v quiet -print_format json -show_format -show_streams public/assets/walk/walk.mp4
```

Source specifications:
- **Resolution**: `1920x1080`
- **Frame rate**: `24 fps` (`192` frames)
- **Duration**: `8.000s`
- **Codec**: `h264` (`yuv420p`, `bt709`) + `aac` stereo audio
- **File size**: `12,411,708` bytes (`~11.84 MiB`)
- **Background**: Studio-uniform chroma green (`RGB ≈ [2, 253, 2]`), with a static light-green watermark in the bottom-right corner (`x > 1650, y > 820`).

## 2. Requirements

- **FFmpeg** (`9.0.2+` with `libx264` and `libvpx-vp9`)
- **Python 3** (`3.14+`) with `numpy` and `Pillow` (`PIL`)

## 3. Processing Pipeline (`scripts/process_walk.py`)

Run from the repository root:
```bash
python3 scripts/process_walk.py
```

Pipeline stages:
1. **30 FPS Resampling**: Decodes `walk.mp4` at `30 fps` (`240` frames) without optical-flow interpolation to avoid ghosting or duplicated limbs.
2. **Green Screen Removal & Spill Suppression**:
   - Computes green excess `G - max(R, B)` with dual-threshold ramp (`t_low = 0.065`, `t_high = 0.240`) so dark clothing (black bomber jacket, black trousers), white T-shirt, hair details, and skin tones remain opaque.
   - Clamps excess green on foreground/edge pixels (`g_despilled = min(G, max(R, B) + 0.008)`) and zeroes RGB in transparent regions.
   - Applies 3-frame temporal smoothing and 3x3 spatial anti-aliasing strictly on semi-transparent boundary pixels (`0.02 < alpha < 0.98`).
3. **Stabilization & Motion Tracking**:
   - Tracks the foreground median `X` across `y < 820, x < 1660` (excluding the bottom-right watermark), smooths the trajectory, and locks the final standing pose (`t > 6.5s`).
   - Crops a consistent `720x1080` frame centered on the character (preserving 1:1 vertical proportions and head height) and exports normalized horizontal coordinates (`[0, 1]`) to `walk-motion.json`.
4. **Output Encoding**:
   - `public/assets/walk/walk-packed.mp4`: `1440x1080`, `30 fps`, H.264 High (`yuv420p`, `CRF 20`, `-movflags +faststart`), left half = RGB, right half = grayscale alpha matte.
   - `public/assets/walk/walk-preview.webm`: `720x1080`, `30 fps`, VP9 (`yuva420p` embedded alpha).
   - `public/assets/walk/walk-poster.png`: `720x1080` RGBA PNG of the final standing pose.
   - `public/assets/walk/walk-motion.json` & `public/assets/walk/walk-metadata.json`.

## 4. Development Validation Preview

Start Vite (`npm run dev`) and open `/walk-preview.html` to inspect the processed character over solid red, solid black, solid white, and checkerboard backgrounds, and toggle `Motion X` playback.
