

# ---------------------------------------------------------------------------
# Страница услуг
# ---------------------------------------------------------------------------
def build_services():
    toc = []
    blocks = []
    for i, s in enumerate(SERVICES):
        n = "%02d" % (i + 1)
        toc.append('<a href="#%s"><span>%s</span>%s</a>' % (s["id"], n, _escape(s["toc"])))
        stages = "".join("<li>%s</li>" % _escape(t) for t in s["list"])
        extra_btn = ""
        if s["id"] in ("vent-design", "cond-design", "equipment"):
            extra_btn = '<a class="btn btn--ghost btn--sm" href="constructor.html">Оценить в 3D-конструкторе</a>'
        blocks.append(
            '<article class="service-block" id="%s" data-reveal>\n'
            '  <div class="service-block__media">\n'
            '    <img src="assets/img/services/%s.jpg" alt="%s — СПБ А2" width="960" height="640" loading="lazy">\n'
            '    <span class="service-block__num">%s</span>\n'
            '  </div>\n'
            '  <div class="service-block__body">\n'
            '    <h2>%s</h2>\n'
            '    <p>%s</p>\n'
            '    <h3>%s</h3>\n'
            '    <ul class="service-stages">%s</ul>\n'
            '    <p class="service-block__note">%s</p>\n'
            '    <div class="service-block__foot">\n'
            '      <div class="service-block__price"><small>Стоимость</small><b>%s</b></div>\n'
            '      <a class="btn btn--primary btn--sm" href="contacts.html#contact">Заказать услугу %s</a>\n'
            '      %s\n'
            '    </div>\n'
            '  </div>\n'
            '</article>\n'
            % (s["id"], s["img"], _escape(s["title"]), n, _escape(s["title"]), _escape(s["intro"]),
               _escape(s["list_title"]), stages, _escape(s["note"]), _escape(s["price"]),
               icon("arrow", "icon-arrow"), extra_btn)
        )

    html = head(
        "Услуги — проектирование, монтаж и обслуживание вентиляции и кондиционирования | СПБ А2",
        "Услуги СПБ А2 в Санкт-Петербурге: проектирование систем вентиляции и кондиционирования от 50 000 ₽, монтаж воздуховодов от 750 ₽, монтаж оборудования и кондиционеров от 15 000 ₽, техническое обслуживание и паспортизация от 5 000 ₽.",
        "services",
    )
    html += '<a class="skip-link" href="#main">Перейти к содержанию</a>\n'
    html += header("services")
    html += mobile_menu("services")
    html += '<main id="main">\n'
    html += page_hero(
        "Услуги по вентиляции и кондиционированию",
        "Проектируем, монтируем и обслуживаем системы вентиляции и кондиционирования в Санкт-Петербурге: от расчёта и рабочей документации до паспортизации и регулярного технического обслуживания.",
        [("index.html", "Главная"), ("Услуги",)],
        meta=["Проектирование — от 50 000 ₽", "Монтаж — от 750 ₽", "Обслуживание — от 5 000 ₽"],
    )
    html += (
        '<section class="section">\n'
        '  <div class="container">\n'
        '    <div class="services-layout">\n'
        '      <aside class="services-toc" data-toc aria-label="Содержание страницы">\n'
        '        %s\n'
        '        <div class="services-toc__cta">\n'
        '          <small>Не знаете, какая система нужна? Получите ориентировочный расчёт и 3D-модель за пару минут.</small>\n'
        '          <a class="btn btn--primary btn--sm btn--block" href="constructor.html">Рассчитать в 3D-конструкторе</a>\n'
        '        </div>\n'
        '      </aside>\n'
        '      <div class="services-list">\n%s      </div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % ("\n        ".join(toc), "".join(blocks))
    )
    html += cta_band(
        "Не знаете, с чего начать?",
        "Бесплатный выезд инженера: осмотрим объект, уточним задачу и предложим оптимальное решение по составу системы и бюджету.",
        primary=("contacts.html#contact", "Заказать выезд инженера"),
        secondary=("constructor.html", "Рассчитать в 3D"),
    )
    html += '</main>\n'
    html += footer()
    html += scripts("default")
    html += '</body>\n</html>\n'
    return html


# ---------------------------------------------------------------------------
# Блок контактов с формой (используется на страницах проектов и контактов)
# ---------------------------------------------------------------------------
def contact_section(subject, heading="Обсудим ваш объект?", text=None, form_title="Бесплатная консультация", form_text=None):
    if text is None:
        text = "Позвоните или оставьте заявку — ответим на вопросы и предложим решение под задачу и бюджет. Выезд инженера на объект в Санкт-Петербурге бесплатный."
    return (
        '<section class="section section--dark" id="contact">\n'
        '  <div class="glow" style="width:460px;height:460px;background:#ff8a3d;left:-200px;bottom:-120px;opacity:.25" aria-hidden="true"></div>\n'
        '  <div class="container">\n'
        '    <div class="contact-panel">\n'
        '      <div class="contact-info" data-reveal>\n'
        '        <span class="eyebrow">Контакты</span>\n'
        '        <h2 class="h2">%s</h2>\n'
        '        <p class="lead">%s</p>\n'
        '        <div class="contact-list">\n'
        '          <a class="contact-item" href="%s"><span class="contact-item__icon" aria-hidden="true">%s</span><span><small>Телефон</small><b>%s</b></span></a>\n'
        '          <a class="contact-item" href="mailto:%s"><span class="contact-item__icon" aria-hidden="true">%s</span><span><small>Электронная почта</small><b>%s</b></span></a>\n'
        '          <div class="contact-item"><span class="contact-item__icon" aria-hidden="true">%s</span><span><small>Адрес</small><b>%s</b></span></div>\n'
        '          <div class="contact-item"><span class="contact-item__icon" aria-hidden="true">%s</span><span><small>Режим работы</small><b>%s</b></span></div>\n'
        '        </div>\n'
        '      </div>\n'
        '      <div data-reveal>%s</div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n'
        % (_escape(heading), _escape(text), PHONE_HREF, icon("phone"), PHONE, EMAIL, icon("mail"), EMAIL,
           icon("pin"), ADDRESS, icon("clock"), HOURS, lead_form(subject, title=form_title, text=form_text))
    )


# ---------------------------------------------------------------------------
# Страница проектов
# ---------------------------------------------------------------------------
PROJECT_FILTERS = [
    ("all", "Все проекты"),
    ("cafe", "Кафе и рестораны"),
    ("production", "Производство"),
    ("medical", "Медицина"),
    ("gym", "Спорт и студии"),
    ("home", "Квартиры"),
]


def build_projects():
    chips = []
    for i, (value, label) in enumerate(PROJECT_FILTERS):
        active = i == 0
        chips.append(
            '<button class="filter-chip%s" type="button" data-filter="%s" aria-pressed="%s">%s</button>'
            % (" is-active" if active else "", value, "true" if active else "false", _escape(label))
        )
    cards = "".join(project_card(p, filterable=True) for p in PROJECTS)

    html = head(
        "Проекты — реализованные системы вентиляции и кондиционирования | СПБ А2",
        "Реализованные проекты СПБ А2: пиццерия «Белый Налив», сидрерия на Моховой, студия «Легенданс», производственный цех 1 011 м², квартира в Саратове, клиника BIORISE. Площади, состав систем и бюджеты.",
        "projects",
    )
    html += '<a class="skip-link" href="#main">Перейти к содержанию</a>\n'
    html += header("projects")
    html += mobile_menu("projects")
    html += '<main id="main">\n'
    html += page_hero(
        "Проекты СПБ А2",
        "Кафе и рестораны, производственные цеха, клиники, спортивные студии и квартиры. В каждом проекте — расчёт, подбор оборудования, монтаж и пусконаладка систем вентиляции и кондиционирования.",
        [("index.html", "Главная"), ("Проекты",)],
        meta=["6 объектов", "от 100 до 1 011 м²", "Санкт-Петербург и регионы России"],
    )
    html += (
        '<section class="section section--paper">\n'
        '  <div class="container">\n'
        '    <div class="filter-bar" data-filter-bar aria-label="Фильтр проектов по типу объекта">%s<span class="filter-count">Показано: <b data-projects-count>6</b></span></div>\n'
        '    <div class="projects-grid">\n%s    </div>\n'
        '    <p class="projects-note">Бюджеты и площади указаны по данным реализованных проектов. Нажмите «Хочу так же» — мы подставим проект в заявку, и инженер предложит решение для вашего объекта.</p>\n'
        '  </div>\n'
        '</section>\n' % ("".join(chips), cards)
    )
    html += contact_section(
        "Заявка со страницы проектов — СПБ А2",
        heading="Хотите такой же результат?",
        text="Расскажите о вашем объекте — инженер бесплатно оценит задачу, подберёт оборудование и подготовит предложение. Кнопка «Хочу так же» в карточке проекта уже подставит проект в форму.",
    )
    html += '</main>\n'
    html += footer()
    html += scripts("default")
    html += '</body>\n</html>\n'
    return html
