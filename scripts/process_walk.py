#!/usr/bin/env python3
"""
Step 5.6 — Green Screen Removal, Spill Suppression, Stabilization & Packed Alpha Export.

Reads public/assets/walk/walk.mp4 (without modifying it) and generates:
  - public/assets/walk/walk-packed.mp4   (1440x1080, 30fps, H.264, RGB | Alpha)
  - public/assets/walk/walk-preview.webm (720x1080, 30fps, VP9 yuva420p)
  - public/assets/walk/walk-poster.png   (720x1080, RGBA final standing pose)
  - public/assets/walk/walk-motion.json    (normalized horizontal motion & crop data)
  - public/assets/walk/walk-metadata.json  (source & output media metadata)
"""

import json
import os
import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WALK_DIR = ROOT / "public" / "assets" / "walk"
INPUT_VIDEO = WALK_DIR / "walk.mp4"

OUT_PACKED_MP4 = WALK_DIR / "walk-packed.mp4"
OUT_PREVIEW_WEBM = WALK_DIR / "walk-preview.webm"
OUT_POSTER_PNG = WALK_DIR / "walk-poster.png"
OUT_MOTION_JSON = WALK_DIR / "walk-motion.json"
OUT_METADATA_JSON = WALK_DIR / "walk-metadata.json"

CROP_W = 720
CROP_H = 1080
TARGET_FPS = 30


def run_ffprobe(path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(path),
    ]
    out = subprocess.check_output(cmd)
    return json.loads(out)


def decode_frames(path: Path, target_fps: int, width: int, height: int) -> np.ndarray:
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(path),
        "-vf",
        f"fps={target_fps}",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-",
    ]
    raw = subprocess.check_output(cmd)
    frame_bytes = width * height * 3
    n_frames = len(raw) // frame_bytes
    return np.frombuffer(raw[: n_frames * frame_bytes], dtype=np.uint8).reshape(
        (n_frames, height, width, 3)
    )


def compute_alpha_and_despill(frame_rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """
    Compute smooth anti-aliased alpha matte and green-spill-suppressed RGB
    while preserving dark clothing (black bomber jacket, trousers), white T-shirt,
    hair detail, and natural skin tones.
    """
    f = frame_rgb.astype(np.float32) / 255.0
    r, g, b = f[:, :, 0], f[:, :, 1], f[:, :, 2]

    max_rb = np.maximum(r, b)
    green_excess = g - max_rb

    # Dual-threshold chroma ramp:
    # - green_excess <= 0.065 -> fully opaque (protects dark jacket & skin)
    # - green_excess >= 0.240 -> fully transparent background
    t_low = 0.065
    t_high = 0.240
    alpha = 1.0 - np.clip((green_excess - t_low) / (t_high - t_low), 0.0, 1.0)

    # Suppress green spill on foreground and semi-transparent edge pixels
    spill_mask = g > max_rb
    g_despilled = np.where(spill_mask, max_rb + 0.008, g)

    # Subtle edge darkening compensation on anti-aliased hair/cloth fringes
    despilled = np.stack([r, g_despilled, b], axis=-1)
    despilled = np.clip(despilled, 0.0, 1.0)

    # Clean black RGB in fully transparent background to prevent codec bleed
    fg_mask = alpha > 0.015
    despilled[~fg_mask] = 0.0

    return despilled, alpha


def smooth_1d(arr: np.ndarray, radius: int = 4) -> np.ndarray:
    if len(arr) < 3:
        return arr.copy()
    pad = np.pad(arr, (radius, radius), mode="edge")
    kernel = np.ones(2 * radius + 1, dtype=np.float64) / (2 * radius + 1)
    return np.convolve(pad, kernel, mode="valid")


def temporal_smooth_edges(alphas: np.ndarray) -> np.ndarray:
    """
    Apply gentle 3-frame temporal smoothing strictly on semi-transparent edge pixels
    to eliminate frame-to-frame edge flicker without ghosting moving limbs.
    """
    out = alphas.copy()
    n = len(alphas)
    for i in range(1, n - 1):
        a = alphas[i]
        edge = (a > 0.02) & (a < 0.98)
        blended = 0.25 * alphas[i - 1] + 0.5 * a + 0.25 * alphas[i + 1]
        out[i] = np.where(edge, blended, a)
    return out


def spatial_aa_edges(alphas: np.ndarray) -> np.ndarray:
    """
    Light 3x3 smoothing strictly on boundary pixels (0.02 < a < 0.98) for smooth edges.
    """
    out = alphas.copy()
    for i in range(len(alphas)):
        a = alphas[i]
        edge = (a > 0.02) & (a < 0.98)
        p = np.pad(a, ((1, 1), (1, 1)), mode="edge")
        avg = (
            p[0:-2, 0:-2] + p[0:-2, 1:-1] + p[0:-2, 2:]
            + p[1:-1, 0:-2] + 2.0 * p[1:-1, 1:-1] + p[1:-1, 2:]
            + p[2:, 0:-2] + p[2:, 1:-1] + p[2:, 2:]
        ) / 10.0
        out[i] = np.where(edge, avg, a)
    return out


def main() -> int:
    if not INPUT_VIDEO.exists():
        print(f"ERROR: Input video not found: {INPUT_VIDEO}", file=sys.stderr)
        return 1

    print("[1/5] Inspecting source video with ffprobe...")
    src_probe = run_ffprobe(INPUT_VIDEO)
    v_stream = next(s for s in src_probe["streams"] if s["codec_type"] == "video")
    src_w = int(v_stream["width"])
    src_h = int(v_stream["height"])
    src_duration = float(src_probe["format"]["duration"])

    print(f"[2/5] Decoding frames at {TARGET_FPS} fps ({src_w}x{src_h})...")
    frames = decode_frames(INPUT_VIDEO, TARGET_FPS, src_w, src_h)
    n_frames = len(frames)
    print(f"      Decoded {n_frames} frames.")

    print("[3/5] Computing green-screen alpha matte, spill suppression & tracking character...")
    despilled_list = []
    alpha_list = []
    raw_cx = np.zeros(n_frames, dtype=np.float64)
    bboxes = []

    # Exclude bottom-right corner watermark region (x > 1650, y > 820) during tracking
    for i in range(n_frames):
        rgb_f, a_f = compute_alpha_and_despill(frames[i])

        # Track character using torso+head vertical band (y: 0..820) to ignore watermark
        fg_track = (a_f[:820, :1660] > 0.5)
        ys, xs = np.where(fg_track)
        if len(xs) > 0:
            # Use median X for rock-steady horizontal tracking unaffected by arm swings
            cx = float(np.median(xs))
            x_min, x_max = int(xs.min()), int(xs.max())
            y_min, y_max = int(ys.min()), int(ys.max())
        else:
            cx = raw_cx[i - 1] if i > 0 else src_w * 0.5
            x_min, x_max, y_min, y_max = 0, 0, 0, 0

        raw_cx[i] = cx
        bboxes.append([x_min, y_min, x_max, y_max])
        despilled_list.append(rgb_f)
        alpha_list.append(a_f)

    # Smooth horizontal tracking path; hold steady in final standing pose (last 1.5s)
    smooth_cx = smooth_1d(raw_cx, radius=4)
    stand_start = int(n_frames * 0.82)
    stand_cx = float(np.median(smooth_cx[stand_start:]))
    for i in range(stand_start, n_frames):
        blend = min(1.0, (i - stand_start) / max(1, int(TARGET_FPS * 0.4)))
        smooth_cx[i] = (1.0 - blend) * smooth_cx[i] + blend * stand_cx

    alphas_arr = np.stack(alpha_list, axis=0)
    alphas_arr = temporal_smooth_edges(alphas_arr)
    alphas_arr = spatial_aa_edges(alphas_arr)

    print("[4/5] Cropping stabilized frames & encoding packed MP4 + VP9 WebM...")
    packed_w = CROP_W * 2
    packed_h = CROP_H

    # Pipe raw rgb24 packed frames into ffmpeg for walk-packed.mp4
    mp4_cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{packed_w}x{packed_h}",
        "-r",
        str(TARGET_FPS),
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-profile:v",
        "high",
        "-level",
        "4.0",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "20",
        "-preset",
        "medium",
        "-movflags",
        "+faststart",
        "-an",
        str(OUT_PACKED_MP4),
    ]

    # Pipe raw rgba cropped frames into ffmpeg for walk-preview.webm (VP9 + alpha)
    webm_cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        f"{CROP_W}x{CROP_H}",
        "-r",
        str(TARGET_FPS),
        "-i",
        "-",
        "-c:v",
        "libvpx-vp9",
        "-pix_fmt",
        "yuva420p",
        "-crf",
        "28",
        "-b:v",
        "0",
        "-auto-alt-ref",
        "0",
        "-an",
        str(OUT_PREVIEW_WEBM),
    ]

    mp4_proc = subprocess.Popen(mp4_cmd, stdin=subprocess.PIPE)
    webm_proc = subprocess.Popen(webm_cmd, stdin=subprocess.PIPE)

    motion_frames = []
    poster_rgba = None

    for i in range(n_frames):
        cx = smooth_cx[i]
        x0 = int(round(cx - CROP_W * 0.5))
        x0 = max(0, min(src_w - CROP_W, x0))
        x1 = x0 + CROP_W

        rgb_crop = (despilled_list[i][:, x0:x1, :] * 255.0).round().astype(np.uint8)
        a_crop_u8 = (np.clip(alphas_arr[i][:, x0:x1], 0.0, 1.0) * 255.0).round().astype(np.uint8)

        # Packed side-by-side: Left = RGB, Right = Grayscale Alpha Matte
        alpha_rgb = np.repeat(a_crop_u8[:, :, np.newaxis], 3, axis=2)
        packed = np.concatenate([rgb_crop, alpha_rgb], axis=1)
        mp4_proc.stdin.write(packed.tobytes())

        # RGBA for VP9 WebM preview
        rgba_crop = np.dstack([rgb_crop, a_crop_u8])
        webm_proc.stdin.write(rgba_crop.tobytes())

        if i == n_frames - 1:
            poster_rgba = rgba_crop

        motion_frames.append(
            {
                "frame": i,
                "time": round(i / TARGET_FPS, 4),
                "normalizedX": round(float(cx) / src_w, 5),
                "cropX": x0,
                "bbox": bboxes[i],
            }
        )

    mp4_proc.stdin.close()
    webm_proc.stdin.close()
    mp4_rc = mp4_proc.wait()
    webm_rc = webm_proc.wait()
    if mp4_rc != 0 or webm_rc != 0:
        raise RuntimeError(f"FFmpeg encoding failed (mp4={mp4_rc}, webm={webm_rc})")

    print("[5/5] Writing walk-poster.png, walk-motion.json, and walk-metadata.json...")
    if poster_rgba is not None:
        Image.fromarray(poster_rgba, mode="RGBA").save(OUT_POSTER_PNG, optimize=True)

    motion_doc = {
        "fps": TARGET_FPS,
        "frameCount": n_frames,
        "duration": round(n_frames / TARGET_FPS, 4),
        "sourceWidth": src_w,
        "sourceHeight": src_h,
        "cropWidth": CROP_W,
        "cropHeight": CROP_H,
        "startNormalizedX": motion_frames[0]["normalizedX"],
        "endNormalizedX": motion_frames[-1]["normalizedX"],
        "frames": motion_frames,
    }
    OUT_MOTION_JSON.write_text(json.dumps(motion_doc, indent=2))

    packed_probe = run_ffprobe(OUT_PACKED_MP4)
    webm_probe = run_ffprobe(OUT_PREVIEW_WEBM)

    metadata_doc = {
        "source": {
            "file": "walk.mp4",
            "width": src_w,
            "height": src_h,
            "fps": v_stream["r_frame_rate"],
            "codec": v_stream["codec_name"],
            "duration": src_duration,
            "sizeBytes": int(src_probe["format"]["size"]),
        },
        "packed": {
            "file": "walk-packed.mp4",
            "width": packed_w,
            "height": packed_h,
            "fps": TARGET_FPS,
            "codec": "h264",
            "layout": "side-by-side (left: RGB, right: grayscale alpha)",
            "sizeBytes": int(packed_probe["format"]["size"]),
        },
        "preview": {
            "file": "walk-preview.webm",
            "width": CROP_W,
            "height": CROP_H,
            "fps": TARGET_FPS,
            "codec": "vp9",
            "pixFmt": "yuva420p",
            "sizeBytes": int(webm_probe["format"]["size"]),
        },
        "poster": {
            "file": "walk-poster.png",
            "width": CROP_W,
            "height": CROP_H,
            "sizeBytes": OUT_POSTER_PNG.stat().st_size,
        },
    }
    OUT_METADATA_JSON.write_text(json.dumps(metadata_doc, indent=2))

    print("Done! Generated files:")
    for p in [OUT_PACKED_MP4, OUT_PREVIEW_WEBM, OUT_POSTER_PNG, OUT_MOTION_JSON, OUT_METADATA_JSON]:
        print(f"  - {p.relative_to(ROOT)} ({p.stat().st_size / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
