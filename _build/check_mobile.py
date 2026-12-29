# -*- coding: utf-8 -*-
"""Быстрая проверка мобильных участков: сцена в hero, промо-мокап, конструктор."""
import io, os, sys
from playwright.sync_api import sync_playwright
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "_build", "shots")
BASE = "http://127.0.0.1:8123/"
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=ARGS)
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page()
    pg.goto(BASE + "index.html", wait_until="load")
    pg.wait_for_timeout(1800)
    # прокрутить до сцены и до промо
    pg.evaluate("document.querySelector('.hero-stage').scrollIntoView({block:'center'})")
    pg.wait_for_timeout(900)
    pg.screenshot(path=os.path.join(SHOTS, "_m-hero-stage.png"))
    pg.evaluate("document.querySelector('.promo-panel').scrollIntoView({block:'start'})")
    pg.wait_for_timeout(1200)
    pg.evaluate("window.scrollBy(0, 520)")
    pg.wait_for_timeout(900)
    pg.screenshot(path=os.path.join(SHOTS, "_m-promo-mock.png"))
    info = pg.evaluate("(() => { const m = document.querySelector('.app-mock'); const b = document.querySelector('.app-mock__body'); const p = document.querySelector('.promo-panel'); return {mock: m.scrollWidth, mockW: m.clientWidth, body: b.scrollWidth, bodyW: b.clientWidth, panel: p.scrollWidth, panelW: p.clientWidth}; })()")
    print("app-mock:", info)
    ctx.close()

    ctx = b.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page()
    pg.goto(BASE + "constructor.html", wait_until="load")
    pg.wait_for_timeout(2600)
    pg.screenshot(path=os.path.join(SHOTS, "_m-ctor.png"))
    ctx.close()
    b.close()
print("ok")
