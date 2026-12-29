# -*- coding: utf-8 -*-
"""Склеивает части _build/p01.py … p10.py в build.py и пересобирает HTML-страницы.

Запуск из корня проекта:  python _build/rebuild.py
"""
import io
import os
import runpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
parts = [os.path.join(HERE, "p%02d.py" % i) for i in range(1, 11)]
src = "".join(io.open(p, encoding="utf-8-sig").read().replace("\r\n", "\n") for p in parts)
build_path = os.path.join(ROOT, "build.py")
io.open(build_path, "w", encoding="utf-8", newline="\n").write(src)
print("build.py:", len(src), "chars")
runpy.run_path(build_path, run_name="__main__")
