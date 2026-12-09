"""
Sprite & Asset Processing Pipeline for Retro 16-Bit Run-and-Gun Games.
Processes raw AI-generated images from <root>/assets/raw/ into chroma-keyed,
normalized 16-bit game assets in <root>/assets/processed/.
Uses Python stdlib + Pillow only (no numpy required).
"""

import argparse
import json
import os
from collections import deque
from PIL import Image, ImageDraw


def get_pixels(im):
    fn = getattr(im, "get_flattened_data", None)
    return list(fn() if fn else im.getdata())


def is_magenta_bg(r, g, b, ref_rgb, tol=92):
    dr = r - ref_rgb[0]
    dg = g - ref_rgb[1]
    db = b - ref_rgb[2]
    if (dr * dr + dg * dg + db * db) <= tol * tol:
        return True
    if r > 155 and b > 155 and g < min(r, b) - 55 and abs(r - b) < 75:
        return True
    return False


def is_strong_magenta(r, g, b):
    return r > 185 and b > 185 and g < 85 and abs(r - b) < 55


def detect_magenta_ref(im):
    w, h = im.size
    samples = [
        im.getpixel((4, 4)),
        im.getpixel((w - 5, 4)),
        im.getpixel((4, h - 5)),
        im.getpixel((w - 5, h - 5)),
        im.getpixel((w // 2, 4)),
        im.getpixel((4, h // 2)),
    ]
    magenta_samples = [
        c for c in samples if c[0] > 170 and c[2] > 170 and c[1] < 90
    ]
    if not magenta_samples:
        return (255, 0, 255)
    n = len(magenta_samples)
    return (
        sum(c[0] for c in magenta_samples) // n,
        sum(c[1] for c in magenta_samples) // n,
        sum(c[2] for c in magenta_samples) // n,
    )


def remove_magenta_bg(im, remove_enclosed_holes=True, top_half_only=False):
    rgb_im = im.convert("RGB")
    w, h = rgb_im.size
    pixels = get_pixels(rgb_im)
    ref = detect_magenta_ref(rgb_im)

    alpha = [255] * (w * h)
    visited = bytearray(w * h)
    q = deque()

    def seed(x, y):
        idx = y * w + x
        if not visited[idx]:
            r, g, b = pixels[idx]
            if is_magenta_bg(r, g, b, ref):
                visited[idx] = 1
                alpha[idx] = 0
                q.append((x, y))

    for x in range(w):
        seed(x, 0)
        if not top_half_only:
            seed(x, h - 1)
    max_y_seed = int(h * 0.72) if top_half_only else h
    for y in range(max_y_seed):
        seed(0, y)
        seed(w - 1, y)

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx]:
                    visited[nidx] = 1
                    r, g, b = pixels[nidx]
                    if is_magenta_bg(r, g, b, ref):
                        alpha[nidx] = 0
                        q.append((nx, ny))

    if remove_enclosed_holes:
        for i in range(w * h):
            if alpha[i] != 0:
                r, g, b = pixels[i]
                if is_strong_magenta(r, g, b):
                    alpha[i] = 0

    new_pixels = list(pixels)
    new_alpha = list(alpha)
    for _pass in range(2):
        cur_alpha = list(new_alpha)
        cur_pixels = list(new_pixels)
        for y in range(1, h - 1):
            row = y * w
            for x in range(1, w - 1):
                idx = row + x
                if cur_alpha[idx] == 0:
                    continue
                has_trans_neighbor = (
                    cur_alpha[idx - 1] == 0
                    or cur_alpha[idx + 1] == 0
                    or cur_alpha[idx - w] == 0
                    or cur_alpha[idx + w] == 0
                )
                if has_trans_neighbor:
                    r, g, b = cur_pixels[idx]
                    if r > 110 and b > 110 and g < min(r, b) - 22:
                        if r > 155 and b > 155 and g < 115:
                            new_alpha[idx] = 0
                        else:
                            cap = min(r, g + 16)
                            new_pixels[idx] = (cap, g, cap)

    rgba = Image.new("RGBA", (w, h))
    rgba.putdata([(p[0], p[1], p[2], a) for p, a in zip(new_pixels, new_alpha)])
    return rgba


def connected_boxes(rgba_im):
    w, h = rgba_im.size
    scale = 2 if w > 800 else 1
    sw, sh = w // scale, h // scale
    small = rgba_im.resize((sw, sh), Image.NEAREST)
    adata = [p[3] > 20 for p in get_pixels(small)]

    visited = bytearray(sw * sh)
    boxes = []
    for y in range(sh):
        for x in range(sw):
            idx = y * sw + x
            if adata[idx] and not visited[idx]:
                visited[idx] = 1
                q = deque([(x, y)])
                minx = maxx = x
                miny = maxy = y
                count = 0
                while q:
                    cx, cy = q.popleft()
                    count += 1
                    minx = min(minx, cx)
                    maxx = max(maxx, cx)
                    miny = min(miny, cy)
                    maxy = max(maxy, cy)
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < sw and 0 <= ny < sh:
                            nidx = ny * sw + nx
                            if adata[nidx] and not visited[nidx]:
                                visited[nidx] = 1
                                q.append((nx, ny))
                if count >= 25:
                    boxes.append([
                        minx * scale,
                        miny * scale,
                        min(w, (maxx + 1) * scale),
                        min(h, (maxy + 1) * scale),
                    ])

    pad_x = max(12, int(w * 0.015))
    pad_y = max(12, int(h * 0.015))
    merged = True
    while merged:
        merged = False
        out = []
        used = [False] * len(boxes)
        for i in range(len(boxes)):
            if used[i]:
                continue
            bx = list(boxes[i])
            used[i] = True
            changed = True
            while changed:
                changed = False
                for j in range(len(boxes)):
                    if used[j]:
                        continue
                    o = boxes[j]
                    if not (
                        bx[2] + pad_x < o[0]
                        or o[2] + pad_x < bx[0]
                        or bx[3] + pad_y < o[1]
                        or o[3] + pad_y < bx[1]
                    ):
                        bx[0] = min(bx[0], o[0])
                        bx[1] = min(bx[1], o[1])
                        bx[2] = max(bx[2], o[2])
                        bx[3] = max(bx[3], o[3])
                        used[j] = True
                        changed = True
                        merged = True
            out.append(bx)
        boxes = out

    min_dim = max(18, int(min(w, h) * 0.03))
    return [b for b in boxes if (b[2] - b[0]) >= min_dim and (b[3] - b[1]) >= min_dim]


def valley_split_2x4(rgba_im):
    w, h = rgba_im.size
    a = [p[3] > 20 for p in get_pixels(rgba_im)]
    row_sums = [sum(1 for x in range(w) if a[y * w + x]) for y in range(h)]
    split_y = min(range(int(h * 0.35), int(h * 0.65)), key=lambda y: row_sums[y])

    cells = []
    for r0, r1 in ((0, split_y), (split_y, h)):
        col_sums = [sum(1 for y in range(r0, r1) if a[y * w + x]) for x in range(w)]
        xs = [0]
        for k in (1, 2, 3):
            approx = int(w * k / 4)
            s0 = max(xs[-1] + 20, approx - int(w * 0.09))
            s1 = min(w - 20, approx + int(w * 0.09))
            xs.append(min(range(s0, s1), key=lambda x: col_sums[x]))
        xs.append(w)

        for c in range(4):
            crop = rgba_im.crop((xs[c], r0, xs[c + 1], r1))
            bbox = crop.getbbox()
            if bbox:
                cells.append([xs[c] + bbox[0], r0 + bbox[1], xs[c] + bbox[2], r0 + bbox[3]])
            else:
                cells.append([xs[c], r0, xs[c + 1], r1])
    return cells


def extract_8_sprites(rgba_im, label):
    boxes = connected_boxes(rgba_im)
    method = "connected_components"
    if len(boxes) != 8:
        print(f"  [warn] {label}: found {len(boxes)} boxes, using valley_split fallback")
        boxes = valley_split_2x4(rgba_im)
        method = "valley_split"
    else:
        ys = sorted((b[1] + b[3]) / 2 for b in boxes)
        mid_y = (ys[3] + ys[4]) / 2
        top = sorted([b for b in boxes if (b[1] + b[3]) / 2 < mid_y], key=lambda b: (b[0] + b[2]) / 2)
        bot = sorted([b for b in boxes if (b[1] + b[3]) / 2 >= mid_y], key=lambda b: (b[0] + b[2]) / 2)
        if len(top) == 4 and len(bot) == 4:
            boxes = top + bot
        else:
            boxes = valley_split_2x4(rgba_im)
            method = "valley_split"
    print(f"  {label}: extracted 8 sprites via {method}")
    return [rgba_im.crop(tuple(b)) for b in boxes], boxes


def harden_alpha(rgba_im, threshold=110):
    data = get_pixels(rgba_im)
    res = Image.new("RGBA", rgba_im.size)
    res.putdata([(r, g, b, 255 if a >= threshold else 0) for (r, g, b, a) in data])
    return res


def normalize_cell(sprite, cell_size=64, mode="bottom_center", max_pad=4):
    bbox = sprite.getbbox()
    if bbox:
        sprite = sprite.crop(bbox)
    sw, sh = sprite.size
    if sw == 0 or sh == 0:
        return Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    if mode == "fill":
        return harden_alpha(sprite.resize((cell_size, cell_size), Image.BOX))
    if mode == "bridge":
        target_h = max(16, min(32, round(sh * (cell_size / sw))))
        resized = harden_alpha(sprite.resize((cell_size, target_h), Image.BOX))
        cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        cell.paste(resized, (0, 0), resized)
        return cell

    avail = cell_size - max_pad * 2
    scale = min(avail / sw, avail / sh)
    nw = max(1, round(sw * scale))
    nh = max(1, round(sh * scale))
    resized = harden_alpha(sprite.resize((nw, nh), Image.BOX))
    cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    px = (cell_size - nw) // 2
    py = (cell_size - nh) // 2 if mode == "center" else cell_size - 2 - nh
    cell.paste(resized, (px, py), resized)
    return cell


def build_strip(sprites, modes, cell_size=64):
    strip = Image.new("RGBA", (cell_size * len(sprites), cell_size), (0, 0, 0, 0))
    for i, sp in enumerate(sprites):
        cell = normalize_cell(sp, cell_size=cell_size, mode=modes[i])
        strip.paste(cell, (i * cell_size, 0), cell)
    return strip


def draw_checkerboard(w, h, tile=8):
    bg = Image.new("RGBA", (w, h), (28, 32, 42, 255))
    d = ImageDraw.Draw(bg)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            if ((x // tile) + (y // tile)) % 2 == 0:
                d.rectangle([x, y, x + tile - 1, y + tile - 1], fill=(42, 48, 62, 255))
    return bg


def process_project(root_dir):
    raw_dir = os.path.join(root_dir, "assets", "raw")
    out_dir = os.path.join(root_dir, "assets", "processed")
    os.makedirs(out_dir, exist_ok=True)
    manifest = {"cellSize": 64, "sheets": {}}

    Image.open(os.path.join(raw_dir, "title_art.png")).convert("RGB").resize((480, 270), Image.BOX).save(
        os.path.join(out_dir, "title_art.png"), "PNG"
    )
    Image.open(os.path.join(raw_dir, "bg_far_sky.png")).convert("RGB").resize((480, 270), Image.BOX).save(
        os.path.join(out_dir, "bg_far_sky.png"), "PNG"
    )
    mid_rgba = remove_magenta_bg(
        Image.open(os.path.join(raw_dir, "bg_mid_jungle.png")),
        remove_enclosed_holes=True,
        top_half_only=True,
    )
    mid_out = harden_alpha(mid_rgba.resize((480, 270), Image.BOX))
    mid_out.save(os.path.join(out_dir, "bg_mid_jungle.png"), "PNG")

    player_modes = ["bottom_center"] * 7 + ["center"]
    player_names = ["idle", "run1", "run2", "run3", "aim_up", "aim_diag", "prone", "jump"]
    strips = {}
    for raw_name, out_name in (
        ("p1_commando_sheet.png", "p1_sheet.png"),
        ("p2_commando_sheet.png", "p2_sheet.png"),
    ):
        rgba = remove_magenta_bg(Image.open(os.path.join(raw_dir, raw_name)))
        sprites, boxes = extract_8_sprites(rgba, raw_name)
        strip = build_strip(sprites, player_modes)
        strip.save(os.path.join(out_dir, out_name), "PNG")
        strips[out_name] = strip
        manifest["sheets"][out_name] = {
            "frames": player_names,
            "width": strip.width,
            "height": strip.height,
            "rawBoxes": boxes,
        }

    enemy_modes = [
        "bottom_center", "bottom_center", "bottom_center", "center",
        "center", "bottom_center", "fill", "bridge",
    ]
    enemy_names = ["runner1", "runner2", "sniper", "turret", "pod", "barrel", "ground_tile", "bridge_tile"]
    e_rgba = remove_magenta_bg(Image.open(os.path.join(raw_dir, "enemies_props_sheet.png")))
    e_sprites, e_boxes = extract_8_sprites(e_rgba, "enemies_props_sheet.png")
    e_strip = build_strip(e_sprites, enemy_modes)
    e_strip.save(os.path.join(out_dir, "enemies_sheet.png"), "PNG")
    strips["enemies_sheet.png"] = e_strip
    manifest["sheets"]["enemies_sheet.png"] = {
        "frames": enemy_names,
        "width": e_strip.width,
        "height": e_strip.height,
        "rawBoxes": e_boxes,
    }

    b_rgba = remove_magenta_bg(Image.open(os.path.join(raw_dir, "boss_fortress.png")), remove_enclosed_holes=True)
    bbox = b_rgba.getbbox()
    if bbox:
        b_rgba = b_rgba.crop(bbox)
    bw, bh = b_rgba.size
    target_bh = 210
    target_bw = max(64, round(bw * (target_bh / bh)))
    b_out = harden_alpha(b_rgba.resize((target_bw, target_bh), Image.BOX))
    b_out.save(os.path.join(out_dir, "boss_fortress.png"), "PNG")
    manifest["boss"] = {"width": target_bw, "height": target_bh}

    with open(os.path.join(out_dir, "sprites_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    atlas = draw_checkerboard(560, 64 * 3 + 210 + 180)
    draw = ImageDraw.Draw(atlas)
    y = 10
    for name, labels in (("p1_sheet.png", player_names), ("p2_sheet.png", player_names), ("enemies_sheet.png", enemy_names)):
        draw.text((8, y), name, fill=(255, 230, 120, 255))
        y += 14
        st = strips[name]
        atlas.paste(st, (8, y), st)
        for i, lbl in enumerate(labels):
            x0 = 8 + i * 64
            draw.rectangle([x0, y, x0 + 63, y + 63], outline=(90, 220, 255, 160))
            draw.text((x0 + 2, y + 2), f"{i}:{lbl[:6]}", fill=(255, 255, 255, 255))
        y += 72
    draw.text((8, y), "boss_fortress.png & bg_mid_jungle.png", fill=(255, 230, 120, 255))
    y += 14
    atlas.paste(b_out, (8, y), b_out)
    atlas.paste(mid_out.resize((240, 135), Image.NEAREST), (24 + b_out.width, y), mid_out.resize((240, 135), Image.NEAREST))
    atlas_path = os.path.join(out_dir, "debug_atlas.png")
    atlas.save(atlas_path, "PNG")
    print(f"Processed all sprites cleanly -> {out_dir}")


def main():
    parser = argparse.ArgumentParser(description="Chroma-key and normalize raw AI pixel-art sprites.")
    parser.add_argument("--root", default=".", help="Project root containing assets/raw/ (default: current directory)")
    args = parser.parse_args()
    process_project(os.path.abspath(args.root))


if __name__ == "__main__":
    main()
