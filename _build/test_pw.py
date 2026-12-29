# -*- coding: utf-8 -*-
"""Проверка страниц в headless Chrome: ошибки консоли, переполнение, скриншоты."""
import io
import os
import sys
from playwright.sync_api import sync_playwright

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "_build", "shots")
os.makedirs(SHOTS, exist_ok=True)
BASE = "http://127.0.0.1:8123/"
PAGES = ["index.html", "services.html", "projects.html", "about.html", "contacts.html", "constructor.html"]

only = sys.argv[1:] or PAGES

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for name in only:
        for mode, vp in (("d", {"width": 1440, "height": 900}), ("m", {"width": 390, "height": 844})):
            ctx = browser.new_context(viewport=vp, device_scale_factor=1)
            page = ctx.new_page()
            errors = []
            page.on("console", lambda m: errors.append("console.%s: %s" % (m.type, m.text)) if m.type in ("error",) else None)
            page.on("pageerror", lambda e: errors.append("pageerror: %s" % e))
            page.goto(BASE + name, wait_until="load")
            page.wait_for_timeout(1200)
            info = page.evaluate(
                """() => {
                  const de = document.documentElement;
                  const over = [];
                  const vw = window.innerWidth;
                  document.querySelectorAll('body *').forEach(el => {
                    const r = el.getBoundingClientRect();
                    if (r.width > 1 && r.height > 1 && r.right > vw + 2 && getComputedStyle(el).position !== 'fixed') {
                      // пропускаем элементы внутри контейнеров с overflow hidden/auto
                      let p = el.parentElement, clipped = false;
                      while (p && p !== document.body) {
                        const cs = getComputedStyle(p);
                        if (/(hidden|auto|scroll|clip)/.test(cs.overflowX)) { clipped = true; break; }
                        p = p.parentElement;
                      }
                      if (!clipped) over.push(el.tagName + '.' + (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').toString().split(' ').slice(0,2).join('.') + ' right=' + Math.round(r.right));
                    }
                  });
                  return { sw: de.scrollWidth, cw: de.clientWidth, h: de.scrollHeight, over: over.slice(0, 12) };
                }"""
            )
            shot = os.path.join(SHOTS, "%s-%s.png" % (name.replace(".html", ""), mode))
            page.screenshot(path=shot, full_page=(mode == "d" and name != "constructor.html"))
            print("== %s [%s] scrollW=%s clientW=%s height=%s" % (name, mode, info["sw"], info["cw"], info["h"]))
            if info["over"]:
                print("   overflow:", "; ".join(info["over"]))
            for e in errors:
                print("   ", e[:300])
            ctx.close()
    browser.close()
print("done")
