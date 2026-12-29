# -*- coding: utf-8 -*-
"""Ищет текстовые переполнения: слова шире своего контейнера, блоки за пределами родителя."""
import io
import os
import sys
from playwright.sync_api import sync_playwright

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
BASE = "http://127.0.0.1:8123/"
PAGES = sys.argv[1:] or ["index.html", "services.html", "projects.html", "about.html", "contacts.html", "constructor.html"]

JS = r"""
() => {
  const out = [];
  const seen = new Set();
  const check = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    // 1) контент шире самого элемента
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      const cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').toString().split(' ').slice(0,2).join('.');
      out.push('WIDE ' + el.tagName + '.' + cls + ' sw=' + el.scrollWidth + ' cw=' + el.clientWidth + ' text="' + (el.textContent || '').trim().slice(0, 40) + '"');
    }
    // 2) элемент выходит за правый край родителя, у которого нет overflow clip
    const pr = el.parentElement && el.parentElement.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (pr && r.width > 0 && r.right > pr.right + 2 && r.left >= pr.left - 2) {
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) {
        const pcs = getComputedStyle(p);
        if (/(hidden|auto|scroll|clip)/.test(pcs.overflowX)) { clipped = true; break; }
        p = p.parentElement;
      }
      if (!clipped && el.children.length === 0) {
        const cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').toString().split(' ').slice(0,2).join('.');
        out.push('OUT  ' + el.tagName + '.' + cls + ' right=' + Math.round(r.right) + ' parentRight=' + Math.round(pr.right) + ' text="' + (el.textContent || '').trim().slice(0, 40) + '"');
      }
    }
  };
  document.querySelectorAll('h1, h2, h3, h4, p, a, span, b, small, dt, dd, li, button, div, summary, td, th, output, label').forEach(check);
  return out.slice(0, 40);
}
"""

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    for name in PAGES:
        for mode, vp in (("d", {"width": 1440, "height": 900}), ("m", {"width": 390, "height": 844}), ("t", {"width": 768, "height": 1024})):
            ctx = browser.new_context(viewport=vp)
            page = ctx.new_page()
            page.goto(BASE + name, wait_until="load")
            page.wait_for_timeout(900)
            res = page.evaluate(JS)
            print("== %s [%s] %d" % (name, mode, len(res)))
            for r in res:
                print("   ", r)
            ctx.close()
    browser.close()
