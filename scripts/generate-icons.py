"""生成 PWA 图标（192 / 512 / maskable / Apple touch icon）。

运行：python scripts/generate-icons.py
依赖：Pillow（随工作区 Python 提供），不引入额外前端依赖。
设计：靛蓝→青色渐变圆角方块 + 点阵质感 + 白色 H 字母（与 /public/icons/icon.svg 一致）。
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "icons"
SS = 4  # 超采样倍数，保证边缘顺滑

STOPS = [(0.0, (99, 102, 241)), (0.55, (129, 140, 248)), (1.0, (34, 211, 238))]


def gradient(size: int) -> Image.Image:
    """沿对角线的线性渐变（numpy 向量化，避免逐像素 Python 循环）"""
    axis = np.linspace(0.0, 1.0, size, dtype=np.float32)
    t = (axis[:, None] + axis[None, :]) / 2.0
    t = np.clip(t, 0.0, 1.0)
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    for i in range(len(STOPS) - 1):
        t0, c0 = STOPS[i]
        t1, c1 = STOPS[i + 1]
        span = (t1 - t0) or 1.0
        band = (t >= t0) & (t <= t1 if i == len(STOPS) - 2 else t < t1)
        k = np.clip((t - t0) / span, 0.0, 1.0)[..., None]
        start = np.array(c0, dtype=np.float32)
        end = np.array(c1, dtype=np.float32)
        mixed = start + (end - start) * k
        rgb = np.where(band[..., None], mixed, rgb)
    return Image.fromarray(rgb.astype(np.uint8), mode="RGB")


def dot_pattern(size: int, step: int, radius: float, alpha: int) -> Image.Image:
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for y in range(step // 2, size, step):
        for x in range(step // 2, size, step):
            draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(255, 255, 255, alpha))
    return layer


def draw_h(canvas: Image.Image, scale: float = 1.0) -> None:
    size = canvas.size[0]
    draw = ImageDraw.Draw(canvas)
    stroke = size * 0.09 * scale
    left = size * (0.5 - 0.168 * scale)
    right = size * (0.5 + 0.168 * scale)
    top = size * (0.5 - 0.242 * scale)
    bottom = size * (0.5 + 0.242 * scale)
    mid = size * 0.5
    cap = stroke / 2
    for x in (left, right):
        draw.rounded_rectangle(
            (x - cap, top, x + cap, bottom), radius=cap, fill=(255, 255, 255, 255)
        )
    draw.rounded_rectangle(
        (left - cap, mid - cap, right + cap, mid + cap), radius=cap, fill=(255, 255, 255, 255)
    )


def build(size: int, *, rounded: bool, maskable: bool = False) -> Image.Image:
    work = size * SS
    base = gradient(work).convert("RGBA")

    if rounded:
        mask = Image.new("L", (work, work), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, work - 1, work - 1), radius=int(work * 0.2266), fill=255
        )
        base.putalpha(mask)

    base.alpha_composite(dot_pattern(work, int(work / 19), work * 0.0032, 42))

    # 内容层：maskable 需要把图形缩到安全区（中心 80%）
    content = Image.new("RGBA", (work, work), (0, 0, 0, 0))
    draw_h(content, scale=0.78 if maskable else 1.0)
    base.alpha_composite(content)

    return base.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    targets = [
        ("icon-192.png", 192, True, False),
        ("icon-512.png", 512, True, False),
        ("icon-maskable-512.png", 512, False, True),
        ("apple-touch-icon.png", 180, False, False),
    ]
    for name, size, rounded, maskable in targets:
        image = build(size, rounded=rounded, maskable=maskable)
        image.save(OUT_DIR / name, format="PNG", optimize=True)
        print(f"written {name} ({size}x{size})")

    # favicon：32px 圆角版本，覆盖脚手架默认图标
    build(32, rounded=True).save(OUT_DIR / "favicon-32.png", format="PNG", optimize=True)
    print("written favicon-32.png (32x32)")


if __name__ == "__main__":
    main()
