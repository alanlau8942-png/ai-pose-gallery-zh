# -*- coding: utf-8 -*-
"""校验：文件是否存在、大小是否正常、图片头是否合法。

校验母集 = UI 实际读的文件（src/api/gallery.ts 与 comfyui_plugin/routes.py
共同确认），不是日文原版文件：
  - Pose:     data/pose-zh.json（缩略图/原图字段）
  - Costume:  data/costume-zh.json、data/costume-shisei-zh.json（含 views）
  - Portrait: data/portrait-zh.json
跳过（有意）：data/costume-anime-zh.json、data/costume-gia-anime-zh.json——
这两份的缩略图/原图是外站热链 URL（charadb / ai-costume-anime-gallery），
本地无文件，校验本地存在会全是误报。

历史教训（2026-12-03 审计 F-01）：旧版只枚举 data/pose.json /
costume.json / portrait.json，UI 读的 -zh 文件里后来加的 custom 条目
（110 条 custom_pose_*、14 条 zh-only 服装）从未被检查过，脚本却报
“全部通过 ✅”。此后凡 UI 读的文件改了，母集必须同步改；跑完要核对
每个来源的覆盖数（下方按来源打印）。

用法（在仓库根目录）: python3 scripts/verify.py
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JPEG = b"\xff\xd8\xff"
PNG = b"\x89PNG\r\n\x1a\n"
WEBP = b"RIFF"


def magic_for(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".jpg", ".jpeg"):
        return JPEG
    if ext == ".png":
        return PNG
    if ext == ".webp":
        return WEBP
    return None


def load_json(rel):
    p = os.path.join(ROOT, rel)
    if not os.path.exists(p):
        print(f"母集文件缺失: {rel}")
        return []
    with open(p, encoding="utf-8") as f:
        return json.load(f)


# (来源文件, [每条记录要校验的相对路径字段])
SOURCES = [
    ("data/pose-zh.json", ["缩略图", "原图"]),
    ("data/costume-zh.json", ["缩略图", "原图"]),
    ("data/costume-shisei-zh.json", ["缩略图", "原图"]),
    ("data/portrait-zh.json", ["缩略图", "原图"]),
]

checks = []  # (绝对路径, magic, 来源文件)
per_source = {}
for rel, fields in SOURCES:
    items = load_json(rel)
    n = 0
    for item in items:
        paths = []
        for field in fields:
            v = item.get(field)
            if v:
                paths.append(v)
            else:
                # 空路径本身就是缺陷：条目在线上是活的，点开即破图
                # （2026-12-03 F-02：custom_costume_male_underwear_001
                # 三个图字段全空）。记一条待检查的空路径，让它被报出来。
                checks.append(("", None, rel))
                n += 1
        # shisei 多视角：views 里每视角也有本地图
        for view in item.get("views") or []:
            for field in fields:
                v = view.get(field)
                if v:
                    paths.append(v)
        for rel_path in sorted(set(paths)):
            if rel_path.startswith(("http://", "https://")):
                continue  # 热链，不校验本地存在
            checks.append(
                (os.path.join(ROOT, rel_path), magic_for(rel_path), rel)
            )
            n += 1
    per_source[rel] = n

bad = []
total = 0
size_thumbs = size_img = 0
for p, magic, src in checks:
    total += 1
    if not p or magic is None:
        bad.append((p or "(空路径)", f"EMPTY_PATH 来源 {src}"))
        continue
    if not os.path.exists(p):
        bad.append((p, "MISSING"))
        continue
    sz = os.path.getsize(p)
    if sz < 1024:
        bad.append((p, f"TOO_SMALL {sz}"))
        continue
    with open(p, "rb") as fh:
        head = fh.read(12)
    if magic == WEBP:
        if not (head.startswith(b"RIFF") and head[8:12] == b"WEBP"):
            bad.append((p, f"BAD_WEBP {head[:12]!r}"))
            continue
    elif not head.startswith(magic):
        bad.append((p, f"BAD_HEADER {head[:4]!r}"))
        continue
    if "/thumbs/" in p.replace(os.sep, "/"):
        size_thumbs += sz
    else:
        size_img += sz

print("覆盖（按 UI 实际读的母集）：")
for rel, n in per_source.items():
    print(f"  {rel}: {n} 个文件")
print("跳过（热链，无本地文件）：data/costume-anime-zh.json、"
      "data/costume-gia-anime-zh.json")
print(f"期望文件数 {total}，异常 {len(bad)}")
print(f"thumbs 合计 {size_thumbs/1048576:.1f} MB，img 合计 {size_img/1048576:.1f} MB，"
      f"总计 {(size_thumbs+size_img)/1048576:.1f} MB")
if bad:
    for p, why in bad[:40]:
        print(" ", p, why)
    with open(os.path.join(ROOT, "verify_failed.txt"), "w", encoding="utf-8") as f:
        for p, why in bad:
            f.write(f"{p}\t{why}\n")
    print("完整清单 -> verify_failed.txt")
    sys.exit(1)
print("全部通过 ✅")
