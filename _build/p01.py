# -*- coding: utf-8 -*-
"""
Сборка статических страниц сайта ООО «СПБ А2».

Запуск:  python build.py
На выходе: index.html, services.html, projects.html, about.html,
           contacts.html, constructor.html в корне проекта.

Все тексты, ссылки и контакты собраны в этом файле — правьте здесь
и пересобирайте страницы командой `python build.py`.
"""
import io
import os
from html import escape as _escape

ROOT = os.path.dirname(os.path.abspath(__file__))

SITE = "СПБ А2"
PHONE = "+7 (812) 243-17-51"
PHONE_HREF = "tel:+78122431751"
EMAIL = "info@spba2.ru"
ADDRESS = "г. Санкт-Петербург, Кузнечный пер., д. 2–4"
ADDRESS_SHORT = "Санкт-Петербург, Кузнечный пер., 2–4"
HOURS = "пн–пт, с 8:00 до 19:00"
INN = "7840107383"
OGRN = "1237800085225"

NAV = [
    ("index.html", "Главная", "index"),
    ("services.html", "Услуги", "services"),
    ("constructor.html", "3D-конструктор", "constructor"),
    ("projects.html", "Проекты", "projects"),
    ("about.html", "О бюро", "about"),
    ("contacts.html", "Контакты", "contacts"),
]

OBJECT_OPTIONS = [
    ("apartment", "Квартира / частный дом"),
    ("office", "Офис"),
    ("cafe", "Кафе / ресторан"),
    ("shop", "Магазин"),
    ("production", "Производство"),
    ("medical", "Клиника"),
    ("gym", "Фитнес-клуб"),
    ("other", "Другое"),
]

# ---------------------------------------------------------------------------
# Иконки (inline SVG, наследуют цвет через currentColor)
# ---------------------------------------------------------------------------
_ICON_PATHS = {
    "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "arrow-left": '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    "arrow-up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
    "chevron": '<path d="M9 6l6 6-6 6"/>',
    "check": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.8 2.8L16.2 9.6"/>',
    "close": '<path d="M6 6l12 12M18 6 6 18"/>',
    "phone": '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    "mail": '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
    "pin": '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
    "shield": '<path d="M12 3 5 6v5c0 4.6 2.9 8.2 7 10 4.1-1.8 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2.2 2.2L15.4 10"/>',
    "star": '<path fill="currentColor" stroke="none" d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9L12 2.6Z"/>',
    "heart": '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    "wind": '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5"/>',
    "tag": '<path d="M3 3h8l10 10-8 8L3 11V3Z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
    "cube": '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
    "printer": '<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
    "send": '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z"/>',
    "copy": '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "award": '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 7 5-2.6 5 2.6-1.5-7"/>',
    "percent": '<path d="M19 5 5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    "wrench": '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z"/>',
    "cpu": '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    "card": '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    "car": '<path d="M4 16V11l2-5h12l2 5v5M4 16h16M6.5 16v2M17.5 16v2"/><circle cx="7.5" cy="13" r="1"/><circle cx="16.5" cy="13" r="1"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    "layers": '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
    "chat": '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/>',
    "doc": '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    "leaf": '<path d="M5 19c0-8 5-13 14-14 1 9-4 15-11 15-1.5 0-3-1-3-1Z"/><path d="M5 19c3-5 7-8 11-10"/>',
    "trend": '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    "lock": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    "target": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    "home": '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3v-9Z"/>',
    "briefcase": '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M3 13h18"/>',
    "cup": '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17M8 3v2M12 3v2"/>',
    "cart": '<path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    "factory": '<path d="M3 21V10l5 3V10l5 3V10l5 3V6l3 2v13H3Z"/><path d="M7 17h2M12 17h2M17 17h1"/>',
    "med": '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z"/>',
    "dumbbell": '<path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"/>',
}


def icon(name, cls=""):
    """Вернуть inline-SVG иконку по имени."""
    path = _ICON_PATHS[name]
    cls_attr = ' class="%s"' % cls if cls else ""
    return (
        '<svg%s viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>' % (cls_attr, path)
    )
