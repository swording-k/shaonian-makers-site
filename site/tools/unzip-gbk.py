#!/usr/bin/env python3
"""解压 ZIP，修正 Windows 打包的中文文件名（cp437 → GBK），打印入口 index.html 的相对路径（最浅一层）。
用法：python3 unzip-gbk.py <zip> <dest>
"""
import sys, zipfile, os

src, dest = sys.argv[1], sys.argv[2]
os.makedirs(dest, exist_ok=True)
with zipfile.ZipFile(src) as z:
    for info in z.infolist():
        name = info.filename
        if not (info.flag_bits & 0x800):  # 没标 UTF-8，按 GBK 还原
            try:
                name = name.encode('cp437').decode('gbk')
            except Exception:
                try:
                    name = name.encode('cp437').decode('utf-8')
                except Exception:
                    pass
        name = name.replace('\\', '/')  # Windows 打包器有时用反斜杠分隔
        target = os.path.join(dest, name)
        if name.endswith('/'):
            os.makedirs(target, exist_ok=True)
            continue
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with z.open(info) as s, open(target, 'wb') as d:
            d.write(s.read())

best = None
for dirpath, dirnames, filenames in os.walk(dest):
    depth = dirpath[len(dest):].count(os.sep)
    if depth > 2:
        dirnames[:] = []
        continue
    if 'index.html' in filenames:
        rel = os.path.relpath(os.path.join(dirpath, 'index.html'), dest)
        if best is None or rel.count(os.sep) < best.count(os.sep):
            best = rel
print(best or '')
