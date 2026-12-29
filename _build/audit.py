# -*- coding: utf-8 -*-
"""Статический аудит HTML: дубли id, битые локальные ссылки и якоря, img без alt, meta."""
import io
import os
import re
import sys
from html.parser import HTMLParser

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = ["index.html", "constructor.html", "services.html", "projects.html", "about.html", "contacts.html"]


class P(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.hrefs = []
        self.imgs = []
        self.h1 = 0
        self.title = ""
        self._t = False
        self.desc = None
        self.lang = None
        self.buttons_no_type = 0
        self.labels_for = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a" and "href" in a:
            self.hrefs.append(a["href"])
        if tag == "img":
            self.imgs.append(a)
        if tag == "h1":
            self.h1 += 1
        if tag == "title":
            self._t = True
        if tag == "meta" and a.get("name") == "description":
            self.desc = a.get("content", "")
        if tag == "html":
            self.lang = a.get("lang")
        if tag == "button" and "type" not in a:
            self.buttons_no_type += 1
        if tag == "label" and "for" in a:
            self.labels_for.append(a["for"])

    def handle_endtag(self, tag):
        if tag == "title":
            self._t = False

    def handle_data(self, data):
        if self._t:
            self.title += data


all_ids = {}
parsed = {}
for name in PAGES:
    s = io.open(os.path.join(ROOT, name), encoding="utf-8").read()
    p = P()
    p.feed(s)
    parsed[name] = p
    all_ids[name] = set(p.ids)

problems = 0
for name, p in parsed.items():
    print("== %s: h1=%d, title=%d, desc=%d, lang=%s, imgs=%d, links=%d, buttons-no-type=%d" % (
        name, p.h1, len(p.title), len(p.desc or ""), p.lang, len(p.imgs), len(p.hrefs), p.buttons_no_type))
    if p.h1 != 1:
        print("   ! h1 count =", p.h1); problems += 1
    dup = sorted({i for i in p.ids if p.ids.count(i) > 1})
    if dup:
        print("   ! duplicate ids:", dup); problems += 1
    for img in p.imgs:
        src = img.get("src", "")
        if not src.startswith(("http", "data:")):
            if not os.path.exists(os.path.join(ROOT, src)):
                print("   ! missing image:", src); problems += 1
        if "alt" not in img:
            print("   ! img without alt:", src); problems += 1
    for i in p.ids:
        if not re.match(r"^[A-Za-z][A-Za-z0-9_-]*$", i):
            print("   ! bad id:", i); problems += 1
    for lbl in p.labels_for:
        if lbl not in p.ids:
            print("   ! label for missing id:", lbl); problems += 1

# ссылки и якоря
for name, p in parsed.items():
    for href in p.hrefs:
        if href.startswith(("http", "mailto:", "tel:", "javascript:")):
            continue
        if href.startswith("#"):
            if href != "#" and href[1:] not in all_ids[name]:
                print("   ! %s: anchor #%s not found" % (name, href[1:])); problems += 1
            continue
        path, _, frag = href.partition("#")
        path = path.split("?")[0]
        if not path:
            continue
        if path not in PAGES:
            print("   ! %s: unknown page link %s" % (name, href)); problems += 1
            continue
        if frag and frag not in all_ids[path]:
            print("   ! %s: anchor %s#%s not found" % (name, path, frag)); problems += 1

# ресурсы из head
for name in PAGES:
    s = io.open(os.path.join(ROOT, name), encoding="utf-8").read()
    for m in re.finditer(r'(?:href|src)="(assets/[^"#?]+)"', s):
        if not os.path.exists(os.path.join(ROOT, m.group(1))):
            print("   ! %s: missing asset %s" % (name, m.group(1))); problems += 1

print("\nproblems:", problems)
