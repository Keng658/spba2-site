# -*- coding: utf-8 -*-
"""Интерактивный тест 3D-конструктора и модального окна в headless Chrome."""
import io
import os
import sys
from playwright.sync_api import sync_playwright

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "_build", "shots")
BASE = os.environ.get("SITE_BASE", "http://127.0.0.1:8123/")

fails = []


def check(cond, label, extra=""):
    print(("  OK   " if cond else "  FAIL ") + label + ((" :: " + str(extra)) if extra and not cond else ""))
    if not cond:
        fails.append(label)


with sync_playwright() as p:
    browser = p.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    )
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append("console.%s: %s" % (m.type, m.text)) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: %s" % e))
    page.add_init_script("window.__opened=[]; window.open=function(u){window.__opened.push(String(u)); return {focus:function(){}};};")
    page.goto(BASE + "constructor.html", wait_until="load")
    page.wait_for_timeout(2200)

    print("== Первичный расчёт")
    supply0 = page.inner_text("[data-total-supply]")
    exhaust0 = page.inner_text("[data-total-exhaust]")
    unit0 = page.inner_text("[data-unit-name]")
    cost0 = page.inner_text("[data-cost]")
    rows0 = page.locator("#roomsBox .room-row").count()
    print("   supply=%s exhaust=%s unit=%s cost=%s rows=%d" % (supply0, exhaust0, unit0, cost0, rows0))
    check(supply0 not in ("", "—") and exhaust0 not in ("", "—"), "итоги притока/вытяжки посчитаны")
    check("ПВУ" in unit0, "установка ПВУ подобрана", unit0)
    check("₽" in cost0, "бюджет посчитан", cost0)
    check(rows0 == 6, "в пресете квартиры 6 помещений", rows0)
    check(page.locator("#resultTableBody tr").count() == rows0, "таблица результатов заполнена")
    check(page.locator("#ctorLoading.is-hidden").count() == 1, "лоадер 3D скрыт после запуска")
    check(page.locator("#ctorCanvas canvas").count() == 1, "canvas 3D создан")
    check(page.locator("#ctorFallback").is_hidden(), "fallback скрыт (WebGL работает)")
    check(page.locator("#v3dTip").count() == 1, "подсказка #v3dTip присутствует")
    eco0 = page.inner_text("#ecoCard")
    check("рекуперац" in eco0.lower(), "эко-карточка про рекуперацию", eco0[:80])

    print("== Тип объекта: офис")
    page.click('[data-object="office"]')
    page.wait_for_timeout(700)
    supply1 = page.inner_text("[data-total-supply]")
    unit1 = page.inner_text("[data-unit-name]")
    hint1 = page.inner_text("#objectHint")
    check(supply1 != supply0, "воздухообмен изменился", supply1)
    check("офис" in hint1.lower() or "сотрудник" in hint1.lower() or "open" in hint1.lower(), "подсказка объекта обновилась", hint1)
    check(page.get_attribute('[data-object="office"]', "aria-pressed") == "true", "aria-pressed у офиса")
    check(page.get_attribute('[data-object="apartment"]', "aria-pressed") == "false", "aria-pressed у квартиры снят")
    check(page.locator("#roomsBox .room-row").count() >= 5, "помещения офиса загружены", page.locator("#roomsBox .room-row").count())
    print("   office supply=%s unit=%s hint=%s" % (supply1, unit1, hint1[:70]))
    page.screenshot(path=os.path.join(SHOTS, "_ctor-office.png"))

    print("== Система: только приточная")
    page.click('[data-system="supply"]')
    page.wait_for_timeout(600)
    unit2 = page.inner_text("[data-unit-name]")
    eco2 = page.inner_text("#ecoCard")
    check(unit2.startswith("ПУ"), "префикс установки ПУ для приточной системы", unit2)
    check("рекуперац" in eco2.lower(), "эко-карточка объясняет про рекуперацию", eco2[:80])
    page.click('[data-system="exhaust"]')
    page.wait_for_timeout(500)
    unit3 = page.inner_text("[data-unit-name]")
    check(unit3.startswith("ВУ"), "префикс установки ВУ для вытяжной", unit3)
    page.click('[data-system="recovery"]')
    page.wait_for_timeout(500)
    check(page.inner_text("[data-unit-name]").startswith("ПВУ"), "возврат к ПВУ")

    print("== Помещения: добавить / изменить / удалить")
    n_before = page.locator("#roomsBox .room-row").count()
    page.click("#addRoom")
    page.wait_for_timeout(400)
    n_after = page.locator("#roomsBox .room-row").count()
    check(n_after == n_before + 1, "помещение добавилось", "%d -> %d" % (n_before, n_after))
    last = page.locator("#roomsBox .room-row").last
    last.locator(".area-input input").fill("35")
    last.locator(".area-input input").dispatch_event("input")
    last.locator(".area-input input").dispatch_event("change")
    page.wait_for_timeout(500)
    check(page.locator("#resultTableBody tr").count() == n_after, "таблица обновилась после добавления")
    # удалить последнее
    last.locator("[data-del]").click()
    page.wait_for_timeout(400)
    check(page.locator("#roomsBox .room-row").count() == n_before, "помещение удалилось")

    print("== Высота и скорость")
    page.fill("#ctorHeight", "3,2")
    page.locator("#ctorHeight").dispatch_event("change")
    page.wait_for_timeout(500)
    page.eval_on_selector("#ctorSpeed", "el => { el.value = '6'; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); }")
    page.wait_for_timeout(500)
    check(page.inner_text("#speedOut").replace("\u00a0", " ").strip() in ("6,0 м/с", "6 м/с"), "значение скорости обновилось", page.inner_text("#speedOut"))

    print("== Пресеты камер и слои")
    page.click('[data-view="top"]')
    page.wait_for_timeout(500)
    check("is-active" in (page.get_attribute('[data-view="top"]', "class") or ""), "вид сверху активен")
    page.click('[data-view="front"]')
    page.wait_for_timeout(400)
    page.click('[data-view="iso"]')
    page.wait_for_timeout(400)
    for key in ("particles", "labels", "walls"):
        before = page.get_attribute('[data-toggle="%s"]' % key, "aria-pressed")
        page.click('[data-toggle="%s"]' % key)
        page.wait_for_timeout(250)
        after = page.get_attribute('[data-toggle="%s"]' % key, "aria-pressed")
        check(before != after, "переключатель %s меняет состояние" % key, "%s -> %s" % (before, after))
        page.click('[data-toggle="%s"]' % key)
        page.wait_for_timeout(200)

    print("== Выделение помещения")
    row = page.locator("#roomsBox .room-row").nth(1)
    row.click(position={"x": 20, "y": 12})
    page.wait_for_timeout(400)
    check("is-selected" in (row.get_attribute("class") or ""), "строка помещения выделяется", row.get_attribute("class"))

    print("== Сброс")
    page.click("[data-reset]")
    page.wait_for_timeout(700)
    check(page.inner_text("[data-total-supply]") == supply1, "сброс вернул расчёт к примеру текущего объекта (офис)", page.inner_text("[data-total-supply]"))
    check(page.inner_text("[data-unit-name]").startswith("ПВУ"), "сброс вернул систему с рекуперацией", page.inner_text("[data-unit-name]"))
    check(page.get_attribute('[data-object="office"]', "aria-pressed") == "true", "сброс сохранил выбранный тип объекта")

    print("== Скролл панели к результату")
    page.eval_on_selector(".ctor-panel__scroll", "el => el.scrollTo(0, el.scrollHeight)")
    page.wait_for_timeout(600)
    page.screenshot(path=os.path.join(SHOTS, "_ctor-result.png"))

    print("== Модальное окно: валидация")
    page.click("[data-open-modal]")
    page.wait_for_timeout(600)
    check(page.locator("#ctorModal.is-open").count() == 1, "модалка открылась")
    check(page.locator("body.is-locked").count() == 1, "фон заблокирован")
    m_obj = page.text_content("#ctorModal [data-modal-object]") or ""
    m_flow = page.text_content("#ctorModal [data-modal-flow]") or ""
    check("Офис" in m_obj and "м³/ч" in m_flow, "сводка в модалке заполнена", m_obj + " | " + m_flow)
    page.screenshot(path=os.path.join(SHOTS, "_ctor-modal.png"))
    page.click("#ctorForm button[type=submit]")
    page.wait_for_timeout(300)
    st = page.inner_text("#ctorFormStatus")
    check("Проверьте поля" in st, "пустая форма — ошибка валидации", st)
    check(page.locator("#ctorForm .has-error").count() >= 3, "подсвечены ошибочные поля", page.locator("#ctorForm .has-error").count())
    page.fill("#ctorName", "Иван")
    page.fill("#ctorPhone", "+7 (900) 123-45-67")
    page.fill("#ctorEmail", "bad-email")
    page.click("#ctorForm .form-consent__box")
    check(page.is_checked("#ctorConsent"), "клик по чекбоксу согласия отмечает его")
    page.click("#ctorForm button[type=submit]")
    page.wait_for_timeout(300)
    check(page.locator("#ctorForm .form-field.has-error").count() == 1, "неверный e-mail ловится", page.locator("#ctorForm .has-error").count())
    page.fill("#ctorEmail", "ivan@example.ru")
    page.fill("#ctorComment", "Дом на Невском, нужен выезд")
    page.click("#ctorForm button[type=submit]")
    page.wait_for_timeout(600)
    check(page.locator("#ctorModal.is-done").count() == 1, "успех: показан блок «готово»")
    done_text = page.text_content("#ctorDoneText") or ""
    check("Расчёт вентиляции из 3D-конструктора" in done_text and "Иван" in done_text, "текст письма сформирован", done_text[:120])
    check("Дом на Невском" in done_text, "комментарий попал в письмо")
    opened = page.evaluate("window.__opened")
    check(any(u.startswith("mailto:info@spba2.ru") for u in opened), "mailto открыт", opened[:1])
    page.screenshot(path=os.path.join(SHOTS, "_ctor-modal-done.png"))
    # копирование
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    page.click("#ctorModal [data-modal-copy]")
    page.wait_for_timeout(400)
    clip = page.evaluate("navigator.clipboard.readText().catch(()=> '')")
    check("Расчёт вентиляции" in clip, "текст скопирован в буфер", clip[:60])
    # повтор письма
    n_open = len(opened)
    page.click("#ctorModal [data-modal-reopen]")
    page.wait_for_timeout(300)
    check(len(page.evaluate("window.__opened")) == n_open + 1, "повторное открытие письма")
    # закрытие
    page.click("#ctorModal .modal__done [data-modal-close]")
    page.wait_for_timeout(400)
    check(page.locator("#ctorModal.is-open").count() == 0, "модалка закрылась")
    check(page.locator("body.is-locked").count() == 0, "разблокировка фона")
    # черновик в localStorage
    draft = page.evaluate("localStorage.getItem('spba2_lead')")
    check(draft is not None and "constructor" in draft, "черновик сохранён в localStorage", (draft or "")[:60])

    print("== Печать")
    page.evaluate("document.querySelector('[data-print]').click()")
    page.wait_for_timeout(500)
    page.emulate_media(media="print")
    page.wait_for_timeout(400)
    ps = page.evaluate("(() => { const s = document.getElementById('printSheet'); const cs = getComputedStyle(s); return {len: s.innerText.length, display: cs.display, vis: s.getBoundingClientRect().height}; })()")
    check(ps["len"] > 500 and ps["display"] != "none", "печатная форма заполнена и видима в print-режиме", ps)
    page.screenshot(path=os.path.join(SHOTS, "_ctor-print.png"), full_page=False)
    page.emulate_media(media="screen")

    print("== Ошибки консоли")
    for e in errors:
        print("   ", e[:200])
    check(len(errors) == 0, "нет ошибок консоли")

    ctx.close()
    browser.close()

print("\nFAILED:" if fails else "\nALL OK", fails if fails else "")
