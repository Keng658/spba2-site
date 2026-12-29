# -*- coding: utf-8 -*-
"""Проверка опубликованного сайта на GitHub Pages."""
import io, os, sys, urllib.request
from playwright.sync_api import sync_playwright
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
BASE = "https://keng658.github.io/spba2-site/"
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

for name in ("index.html", "constructor.html", "services.html", "projects.html", "about.html", "contacts.html", "assets/js/vent3d.js", "assets/js/constructor.js", "assets/css/main.css", "assets/img/projects/p1.jpg", ".nojekyll"):
    try:
        r = urllib.request.urlopen(urllib.request.Request(BASE + name, headers={"User-Agent": "check"}), timeout=25)
        print("HTTP", r.status, len(r.read()), name)
    except Exception as e:
        print("HTTP FAIL", name, e)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=ARGS)
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("requestfailed", lambda r: errs.append("requestfailed: " + r.url))
    pg.goto(BASE, wait_until="load")
    pg.wait_for_timeout(2500)
    print("index: hero canvas =", pg.locator("#hero3d canvas").count(), "failed =", pg.locator("#hero3d.is-failed").count(), "errors =", errs)
    pg.screenshot(path=os.path.join(SHOTS, "_live-index.png"))

    errs.clear()
    pg.goto(BASE + "constructor.html", wait_until="load")
    pg.wait_for_timeout(3000)
    print("ctor: canvas =", pg.locator("#ctorCanvas canvas").count(), "loader hidden =", pg.locator("#ctorLoading.is-hidden").count(),
          "supply =", pg.locator("[data-total-supply]").inner_text(), "unit =", pg.locator("[data-unit-name]").inner_text(),
          "cost =", pg.locator("[data-cost]").inner_text(), "errors =", errs)
    pg.click('[data-object="cafe"]')
    pg.wait_for_timeout(800)
    print("ctor cafe: supply =", pg.locator("[data-total-supply]").inner_text(), "unit =", pg.locator("[data-unit-name]").inner_text())
    pg.screenshot(path=os.path.join(SHOTS, "_live-ctor.png"))
    ctx.close()
    b.close()
