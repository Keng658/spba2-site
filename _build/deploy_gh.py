# -*- coding: utf-8 -*-
"""Публикация сайта на GitHub: создать репозиторий, включить Pages (workflow), запушить main, дождаться деплоя.

Токен берётся из переменной окружения GH_TOKEN (в файл не записывается).
Запуск:  python _build/deploy_gh.py [repo-name]
"""
import io
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.github.com"
TOKEN = os.environ.get("GH_TOKEN", "").strip()
REPO = (sys.argv[1] if len(sys.argv) > 1 else "spba2-site").strip()
if not TOKEN:
    raise SystemExit("GH_TOKEN is not set")


def api(method, path, data=None, ok=(200, 201, 204), raw=False):
    url = path if path.startswith("http") else API + path
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("Authorization", "Bearer " + TOKEN)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    req.add_header("User-Agent", "spba2-deploy")
    if body is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            text = r.read().decode("utf-8", "replace")
            if raw:
                return r.status, text
            return r.status, (json.loads(text) if text.strip() else {})
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", "replace")
        if e.code in ok:
            return e.code, {}
        raise RuntimeError("HTTP %s %s %s -> %s" % (e.code, method, path, text[:400]))


# 1) кто мы
st, me = api("GET", "/user")
login = me.get("login")
print("user:", login)

# 2) репозиторий
st, repo = api("GET", "/repos/%s/%s" % (login, REPO), ok=(200, 404))
if st == 404:
    _, repo = api("POST", "/user/repos", {
        "name": REPO,
        "description": "Сайт СПБ А2 с 3D-конструктором вентиляции",
        "homepage": "https://%s.github.io/%s/" % (login, REPO),
        "private": False,
        "has_issues": False,
        "has_wiki": False,
        "has_projects": False,
        "auto_init": False,
    })
    print("created repo:", repo.get("full_name"))
else:
    print("repo exists:", repo.get("full_name"))
full = repo["full_name"]
html_url = repo.get("html_url")
print("html:", html_url)

# 3) Pages: сначала пробуем workflow-режим
pages_ok = False
try:
    st, pg = api("GET", "/repos/%s/pages" % full, ok=(200, 404))
    if st == 200:
        print("pages exists: build_type=%s, status=%s, url=%s" % (pg.get("build_type"), pg.get("status"), pg.get("html_url")))
        pages_ok = True
    else:
        _, pg = api("POST", "/repos/%s/pages" % full, {"build_type": "workflow"})
        print("pages enabled (workflow):", pg.get("html_url"), "build_type:", pg.get("build_type"))
        pages_ok = True
except Exception as e:
    print("pages workflow setup failed:", str(e)[:300])

if not pages_ok:
    raise SystemExit("Pages not enabled")

# 3.5) автор коммита — noreply-адрес GitHub (иначе push отклоняется из-за email privacy)
noreply = "%s+%s@users.noreply.github.com" % (me.get("id"), login)
subprocess.run(["git", "config", "user.email", noreply], cwd=ROOT, check=True)
subprocess.run(["git", "config", "user.name", login], cwd=ROOT, check=True)
cur_email = subprocess.run(["git", "log", "-1", "--format=%ae"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
if cur_email != noreply:
    r = subprocess.run(["git", "commit", "--amend", "--no-edit", "--reset-author"], cwd=ROOT, capture_output=True, text=True)
    print("amend:", r.returncode, (r.stderr or r.stdout).strip()[:120])
# 4) remote и push
subprocess.run(["git", "remote", "remove", "origin"], cwd=ROOT, capture_output=True)
subprocess.run(["git", "remote", "add", "origin", "https://github.com/%s.git" % full], cwd=ROOT, check=True)
basic = subprocess.run(
    [sys.executable, "-c", "import base64,sys; print(base64.b64encode(('x-access-token:'+sys.argv[1]).encode()).decode())", TOKEN],
    capture_output=True, text=True, check=True,
).stdout.strip()
env = dict(os.environ)
env["GIT_TERMINAL_PROMPT"] = "0"
cmd = ["git", "-c", "http.https://github.com/.extraheader=Authorization: Basic " + basic, "push", "-u", "origin", "main"]
r = subprocess.run(cmd, cwd=ROOT, env=env, capture_output=True, text=True)
print("push rc:", r.returncode, (r.stderr or r.stdout).strip()[-300:])
if r.returncode != 0:
    raise SystemExit("push failed")

# 5) ждём workflow
print("waiting for workflow run...")
run = None
for i in range(40):
    time.sleep(6)
    _, runs = api("GET", "/repos/%s/actions/runs?per_page=5" % full)
    items = runs.get("workflow_runs") or []
    if items:
        run = items[0]
        print("  run #%s: %s / %s (%s)" % (run.get("run_number"), run.get("name"), run.get("status"), run.get("conclusion")))
        if run.get("status") == "completed":
            break
if not run or run.get("status") != "completed":
    raise SystemExit("workflow did not finish in time")
if run.get("conclusion") != "success":
    print("WORKFLOW FAILED:", run.get("html_url"))
    raise SystemExit(2)

# 6) проверяем сайт
site = "https://%s.github.io/%s/" % (login, REPO)
print("site url:", site)
ok = False
for i in range(25):
    time.sleep(6)
    try:
        req = urllib.request.Request(site, headers={"User-Agent": "spba2-check", "Cache-Control": "no-cache"})
        with urllib.request.urlopen(req, timeout=25) as resp:
            text = resp.read().decode("utf-8", "replace")
            print("  GET / ->", resp.status, "bytes", len(text), "has-title:", "СПБ А2" in text)
            if resp.status == 200 and "СПБ А2" in text:
                ok = True
                break
    except Exception as e:
        print("  not ready:", str(e)[:120])
print("RESULT:", "OK" if ok else "NOT_READY", site)
print("pages:", api("GET", "/repos/%s/pages" % full)[1].get("html_url"), "status:", api("GET", "/repos/%s/pages" % full)[1].get("status"))
