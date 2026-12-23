#!/usr/bin/env python3
"""生成 MathPro 交付 ZIP：根目录仅含 mathpro/，排除依赖、打包产物与临时文件。"""
import fnmatch
import os
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECT = ROOT.name
OUT = ROOT.parent / ("MathPro-" + __import__("json").loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"] + ".zip")

EXCLUDE_DIRS = {"node_modules", "release", "__pycache__", ".git", ".tmp-edge", ".tmp-shots"}
EXCLUDE_FILES = ["*.log", ".tmp*", "*.tmp", "*.map", "Thumbs.db", ".DS_Store"]


def skip_dir(name):
    return name in EXCLUDE_DIRS or name.startswith(".tmp")


def skip_file(name):
    return any(fnmatch.fnmatch(name, pattern) for pattern in EXCLUDE_FILES)


def main():
    files = []
    for base, dirs, names in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not skip_dir(d)]
        for name in names:
            if skip_file(name):
                continue
            full = Path(base) / name
            files.append(full)
    files.sort()
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for full in files:
            arc = Path(PROJECT) / full.relative_to(ROOT)
            zf.write(full, arc.as_posix())
    size = OUT.stat().st_size / 1024 / 1024
    print("已生成 %s（%.2f MB，%d 个文件）" % (OUT, size, len(files)))


if __name__ == "__main__":
    main()