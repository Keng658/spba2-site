# -*- coding: utf-8 -*-
"""Пошаговые скриншоты страницы (по вьюпортам), чтобы обойти артефакт full-page захвата Chrome."""
import io
import os
import sys
from playwright.sync_api import sync_playwright

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "_build", "shots")
CROPS = os.path.join(SHOTS, "crops")
os.makedirs(CROPS, exist_ok=True)
BASE = os.environ.get("SITE_BASE", "http://127.0.0.1:8123/")
ALL = ["index", "constructor", "services", "projects", "about", "contacts"]
only = [a.replace(".html", "") for a in sys.argv[1:]] or ALL
modes = os.environ.get("SHOT_MODES", "d,m").split(",")


def scroll_through(page):
    h = page.evaluate("document.documentElement.scrollHeight")
    y = 0
    while y < h:
        page.evaluate("window.scrollTo(0, %d)" % y)
        page.wait_for_timeout(120)
        y += 650
        h = page.evaluate("document.documentElement.scrollHeight")
    page.wait_for_timeout(300)


with sync_playwright() as p:
    browser = p.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    )
    for name in only:
        for mode, vp in (("d", {"width": 1440, "height": 900}), ("m", {"width": 390, "height": 844})):
            if mode not in modes:
                continue
            for f in os.listdir(CROPS):
                if f.startswith("%s-%s-" % (name, mode)):
                    os.remove(os.path.join(CROPS, f))
            ctx = browser.new_context(viewport=vp, device_scale_factor=1)
            page = ctx.new_page()
            errs = []
            page.on("pageerror", lambda e: errs.append(str(e)))
            page.goto(BASE + name + ".html", wait_until="load")
            page.wait_for_timeout(1600)
            if name == "constructor":
                page.screenshot(path=os.path.join(CROPS, "%s-%s-00.png" % (name, mode)))
                print(name, mode, "saved", errs[:3])
                ctx.close()
                continue
            scroll_through(page)
            h = page.evaluate("document.documentElement.scrollHeight")
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(500)
            vh = vp["height"]
            i = 0
            y = 0
            while y < h and i < 40:
                page.evaluate("window.scrollTo(0, %d)" % y)
                page.wait_for_timeout(450 if i == 0 else 250)
                if i > 0:
                    page.add_style_tag(content=".site-header{visibility:hidden!important}")
                page.screenshot(path=os.path.join(CROPS, "%s-%s-%02d.png" % (name, mode, i)))
                i += 1
                y += vh
            print(name, mode, "shots:", i, "h:", h, "errs:", errs[:3])
            ctx.close()
    browser.close()
