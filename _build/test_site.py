# -*- coding: utf-8 -*-
"""Интерактивные сценарии сайта: формы, фильтры, TOC, отзывы, FAQ, «Хочу так же», черновик, мобильное меню, file:// и WebGL-fallback."""
import io
import os
import sys
from playwright.sync_api import sync_playwright

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "_build", "shots")
BASE = os.environ.get("SITE_BASE", "http://127.0.0.1:8123/")
CHROME_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
OPEN_STUB = "window.__opened=[]; window.open=function(u){window.__opened.push(String(u)); return {focus:function(){}};};"

fails = []


def check(cond, label, extra=""):
    print(("  OK   " if cond else "  FAIL ") + label + ((" :: " + str(extra)) if extra and not cond else ""))
    if not cond:
        fails.append(label)


def new_page(browser, vp=None, init=OPEN_STUB):
    ctx = browser.new_context(viewport=vp or {"width": 1440, "height": 900})
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append("console.%s: %s" % (m.type, m.text)) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: %s" % e))
    page.on("requestfailed", lambda r: errors.append("requestfailed: %s %s (%s)" % (r.resource_type, r.url, r.failure)))
    if init:
        page.add_init_script(init)
    return ctx, page, errors


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=CHROME_ARGS)

    # ------------------------------------------------------------------ index
    print("== Главная: FAQ, отзывы, «Хочу так же», форма")
    ctx, page, errors = new_page(browser)
    page.goto(BASE + "index.html", wait_until="load")
    page.wait_for_timeout(1500)

    opened_items = page.evaluate("document.querySelectorAll('.faq-item[open]').length")
    check(opened_items == 1, "FAQ: открыт ровно один вопрос изначально", opened_items)
    page.locator(".faq-item summary").nth(2).scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.locator(".faq-item summary").nth(2).click()
    page.wait_for_timeout(400)
    check(page.evaluate("document.querySelectorAll('.faq-item[open]').length") == 1, "FAQ: открыт по-прежнему один вопрос")
    check(page.locator(".faq-item").nth(2).evaluate("el => el.open"), "FAQ: открылся именно выбранный вопрос")

    track = page.locator("[data-reviews-track]")
    track.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    check(page.is_disabled("[data-reviews-prev]"), "отзывы: кнопка «назад» заблокирована в начале")
    sl0 = track.evaluate("el => el.scrollLeft")
    page.click("[data-reviews-next]")
    page.wait_for_timeout(900)
    sl1 = track.evaluate("el => el.scrollLeft")
    check(sl1 > sl0 + 100, "отзывы: трек прокрутился вперёд", "%s -> %s" % (sl0, sl1))
    check(not page.is_disabled("[data-reviews-prev]"), "отзывы: кнопка «назад» активна")

    like = page.locator("[data-like-project]").first
    like.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    like.click()
    page.wait_for_timeout(2600)
    msg = page.input_value("#lead-message")
    check("Хочу похожий проект" in msg, "«Хочу так же»: текст подставлен в форму", msg[:80])
    check(page.input_value("#lead-object") == "cafe", "«Хочу так же»: тип объекта = кафе", page.input_value("#lead-object"))
    y = page.evaluate("window.scrollY")
    contact_top = page.evaluate("document.getElementById('contact').getBoundingClientRect().top + window.scrollY")
    check(abs(y + 92 - contact_top) < 140, "«Хочу так же»: прокрутка к блоку контактов", "%s vs %s" % (y, contact_top))

    print("== Форма на главной: валидация и mailto-фолбэк")
    page.locator("#lead-form button[type=submit]").click()
    page.wait_for_timeout(300)
    st = page.inner_text("#lead-form [data-form-status]")
    check("Проверьте выделенные поля" in st, "пустая форма: сообщение об ошибке", st[:60])
    check(page.locator("#lead-form .has-error").count() >= 3, "пустая форма: подсвечены поля", page.locator("#lead-form .has-error").count())
    page.fill("#lead-name", "Анна")
    page.fill("#lead-phone", "8 (921) 555-11-22")
    page.fill("#lead-email", "anna@example.ru")
    page.fill("#lead-message", "Квартира 85 м², нужна приточно-вытяжная вентиляция с рекуперацией")
    page.locator("#lead-form .form-consent__box").click()
    check(page.locator("#lead-form input[name=consent]").is_checked(), "чекбокс согласия отмечается кликом по боксу")
    page.locator("#lead-form button[type=submit]").click()
    page.wait_for_timeout(900)
    check(page.locator("#lead-form.is-done").count() == 1, "форма: показан блок «Заявка сформирована»")
    done_txt = page.inner_text("#lead-done-text")
    check("Анна" in done_txt and "8 (921) 555-11-22" in done_txt and "Квартира 85 м²" in done_txt, "текст заявки содержит данные", done_txt[:100])
    opened = page.evaluate("window.__opened")
    check(any(u.startswith("mailto:info@spba2.ru") and "subject=" in u for u in opened), "mailto открыт", opened[:1])
    page.click("#lead-form [data-copy-target]")
    page.wait_for_timeout(500)
    clip = page.evaluate("navigator.clipboard.readText().catch(()=> '')")
    check("Анна" in clip and "Квартира 85" in clip, "кнопка «Скопировать заявку» копирует текст", clip[:60])
    n0 = len(page.evaluate("window.__opened"))
    page.click("#lead-form [data-reopen-mail]")
    page.wait_for_timeout(300)
    check(len(page.evaluate("window.__opened")) == n0 + 1, "кнопка «Открыть письмо ещё раз»")
    page.screenshot(path=os.path.join(SHOTS, "_form-done.png"))
    for e in errors:
        print("   ", e[:200])
    check(not errors, "главная: нет ошибок консоли")
    ctx.close()

    # --------------------------------------------------------- проекты
    print("== Проекты: фильтр")
    ctx, page, errors = new_page(browser)
    page.goto(BASE + "projects.html", wait_until="load")
    page.wait_for_timeout(1200)
    total = page.locator("[data-projects-count]").inner_text()
    check(page.locator(".project-card:not(.is-hidden)").count() == 6, "проекты: изначально 6 карточек", total)
    page.click('[data-filter="cafe"]')
    page.wait_for_timeout(500)
    vis = page.locator(".project-card:not(.is-hidden)").count()
    check(vis == 2 and page.inner_text("[data-projects-count]") == "2", "фильтр «Кафе и рестораны» → 2 карточки", "%s / %s" % (vis, page.inner_text("[data-projects-count]")))
    check(page.get_attribute('[data-filter="cafe"]', "aria-pressed") == "true", "активный чип aria-pressed=true")
    check(page.locator(".project-card.is-hidden").count() == 4, "скрыто 4 карточки")
    page.click('[data-filter="medical"]')
    page.wait_for_timeout(400)
    check(page.locator(".project-card:not(.is-hidden)").count() == 1, "фильтр «Медицина» → 1 карточка")
    page.click('[data-filter="all"]')
    page.wait_for_timeout(400)
    check(page.locator(".project-card:not(.is-hidden)").count() == 6, "фильтр «Все проекты» → 6 карточек")
    page.click('[data-filter="home"]')
    page.wait_for_timeout(300)
    check(page.locator(".project-card:not(.is-hidden)").count() == 1, "фильтр «Квартиры» → 1 карточка")
    for e in errors:
        print("   ", e[:200])
    check(not errors, "проекты: нет ошибок консоли")
    ctx.close()

    # --------------------------------------------------------- услуги
    print("== Услуги: оглавление и якоря")
    ctx, page, errors = new_page(browser)
    page.goto(BASE + "services.html", wait_until="load")
    page.wait_for_timeout(1200)
    page.locator('.services-toc a[href="#ducts"]').click()
    page.wait_for_timeout(1500)
    top = page.evaluate("document.getElementById('ducts').getBoundingClientRect().top")
    check(0 < top < 260, "TOC: переход к разделу «Монтаж воздуховодов»", top)
    check(page.evaluate("location.hash") == "#ducts", "TOC: hash обновился")
    check("is-active" in (page.get_attribute('.services-toc a[href="#ducts"]', "class") or ""), "TOC: активный пункт подсвечен")
    page.screenshot(path=os.path.join(SHOTS, "_toc-active.png"))
    check(page.locator(".service-block").count() == 8, "8 блоков услуг")
    check(not errors, "услуги: нет ошибок консоли")
    ctx.close()

    # --------------------------------------------------------- черновик конструктора
    print("== Черновик из конструктора на странице контактов")
    ctx, page, errors = new_page(browser)
    page.goto(BASE + "contacts.html", wait_until="load")
    page.wait_for_timeout(900)
    page.evaluate("""localStorage.setItem('spba2_lead', JSON.stringify({message: 'Расчёт вентиляции из 3D-конструктора\\nОбъект: Офис · 214 м²\\nБюджет: 1 560 000 ₽', object: 'office', source: 'constructor', createdAt: Date.now()}))""")
    page.goto(BASE + "contacts.html?lead=constructor", wait_until="load")
    page.wait_for_timeout(1500)
    check("Расчёт вентиляции из 3D-конструктора" in page.input_value("#lead-message"), "черновик подставлен в textarea")
    check(page.input_value("#lead-object") == "office", "тип объекта подставлен", page.input_value("#lead-object"))
    check(page.input_value('#lead-form input[name="source"]') == "3D-конструктор", "источник = 3D-конструктор")
    st = page.inner_text("#lead-form [data-form-status]")
    check("Черновик заявки из 3D-конструктора" in st, "показано уведомление о черновике", st[:80])
    check("lead=constructor" not in page.url, "параметр lead убран из адреса", page.url)
    check(not errors, "контакты: нет ошибок консоли")
    ctx.close()

    # --------------------------------------------------------- мобильное меню
    print("== Мобильное меню (390px)")
    ctx, page, errors = new_page(browser, vp={"width": 390, "height": 844})
    page.goto(BASE + "index.html", wait_until="load")
    page.wait_for_timeout(1200)
    check(page.is_visible("[data-burger]"), "бургер виден на мобильном")
    check(not page.is_visible(".main-nav"), "десктоп-навигация скрыта")
    page.click("[data-burger]")
    page.wait_for_timeout(500)
    check(page.locator("#mobileMenu.is-open").count() == 1, "меню открылось")
    check(page.locator("body.is-locked").count() == 1, "скролл заблокирован при открытом меню")
    check(page.get_attribute("[data-burger]", "aria-expanded") == "true", "aria-expanded=true")
    page.screenshot(path=os.path.join(SHOTS, "_mobile-menu.png"))
    cur = page.locator('#mobileMenu a[aria-current="page"]').inner_text()
    check("Главная" in cur, "в мобильном меню отмечена текущая страница", cur)
    page.click("[data-burger]")
    page.wait_for_timeout(400)
    check(page.locator("#mobileMenu.is-open").count() == 0, "меню закрылось повторным кликом")
    page.click("[data-burger]")
    page.wait_for_timeout(300)
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    check(page.locator("#mobileMenu.is-open").count() == 0, "меню закрывается по Escape")
    check(not errors, "мобильное меню: нет ошибок консоли")
    ctx.close()

    # --------------------------------------------------------- WebGL fallback
    print("== Конструктор без WebGL")
    no_gl = ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"]
    b2 = p.chromium.launch(channel="chrome", headless=True, args=no_gl)
    ctx, page, errors = new_page(b2)
    page.goto(BASE + "constructor.html", wait_until="load")
    page.wait_for_timeout(2200)
    check(page.locator("#ctorFallback").is_visible(), "показан блок fallback")
    check(page.locator("#ctorLoading.is-hidden").count() == 1, "лоадер скрыт")
    check(page.is_disabled('[data-view="top"]'), "кнопки ракурсов отключены")
    check(page.locator("[data-total-supply]").inner_text() not in ("", "—"), "расчёт при этом работает", page.locator("[data-total-supply]").inner_text())
    check(page.locator("#roomsBox .room-row").count() == 6, "помещения отрисованы")
    page.screenshot(path=os.path.join(SHOTS, "_ctor-nogl.png"))
    for e in errors:
        print("   [nogl]", e[:160])
    ctx.close()
    b2.close()

    # --------------------------------------------------------- file://
    print("== Режим file://")
    for name, must in (("index.html", "#hero3d canvas"), ("constructor.html", "#ctorCanvas canvas"), ("contacts.html", "#lead-form")):
        ctx, page, errors = new_page(browser)
        page.goto("file:///" + os.path.join(ROOT, name).replace("\\", "/"), wait_until="load")
        page.wait_for_timeout(2200)
        check(page.locator(must).count() >= 1, "file:// %s: найден %s" % (name, must))
        if name == "index.html":
            check(page.locator("#hero3d.is-failed").count() == 0, "file:// главная: 3D-сцена запустилась")
        if name == "constructor.html":
            check(page.locator("#ctorLoading.is-hidden").count() == 1, "file:// конструктор: 3D загрузился")
            check(page.locator("[data-total-supply]").inner_text() not in ("", "—"), "file:// конструктор: расчёт работает")
        fonts = page.evaluate("document.fonts.check('600 20px Unbounded') && document.fonts.check('400 16px Onest')")
        check(fonts, "file:// %s: локальные шрифты загружены" % name)
        for e in errors:
            print("   [file]", e[:200])
        check(not errors, "file:// %s: нет ошибок консоли" % name)
        ctx.close()

    browser.close()

print("\nFAILED:" if fails else "\nALL OK", fails if fails else "")
