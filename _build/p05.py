

# ---------------------------------------------------------------------------
# Общие блоки: подвал, форма заявки, CTA-полоса, герой внутренних страниц
# ---------------------------------------------------------------------------
def footer():
    nav = "".join('<li><a href="%s">%s</a></li>' % (h, l) for h, l, _ in NAV)
    svc = "".join('<li><a href="services.html#%s">%s</a></li>' % (s["id"], s["toc"]) for s in SERVICES)
    return (
        '<footer class="site-footer">\n'
        '  <div class="container">\n'
        '    <div class="footer-top">\n'
        '      <div class="footer-brand">\n'
        '        %s\n'
        '        <p>Строительно-проектное бюро «СПБ А2»: проектирование, монтаж и обслуживание систем вентиляции и кондиционирования в Санкт-Петербурге с 2007 года.</p>\n'
        '        <a class="btn btn--primary" href="constructor.html">Открыть 3D-конструктор %s</a>\n'
        '      </div>\n'
        '      <div class="footer-col">\n'
        '        <h4>Разделы</h4>\n'
        '        <ul>%s</ul>\n'
        '      </div>\n'
        '      <div class="footer-col">\n'
        '        <h4>Услуги</h4>\n'
        '        <ul>%s</ul>\n'
        '      </div>\n'
        '      <div class="footer-col">\n'
        '        <h4>Контакты</h4>\n'
        '        <address><a href="%s">%s</a><br><a href="mailto:%s">%s</a><br>%s</address>\n'
        '        <address>%s</address>\n'
        '        <div class="footer-req">ООО «СПБ А2»<br>ИНН %s · ОГРН %s</div>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="footer-bottom">\n'
        '      <span>© <span data-year>2026</span> ООО «СПБ А2». Все права защищены.</span>\n'
        '      <span>Расчёты конструктора предварительные и не являются офертой.</span>\n'
        '      <a href="#top">Наверх ↑</a>\n'
        '    </div>\n'
        '  </div>\n'
        '</footer>\n'
        % (logo(), icon("arrow", "icon-arrow"), nav, svc, PHONE_HREF, PHONE, EMAIL, EMAIL, ADDRESS, HOURS, INN, OGRN)
    )


def lead_form(subject, title="Бесплатная консультация", text=None, source="Сайт spba2.ru", note=None, form_id="lead-form"):
    """Форма заявки: работает через mailto-фолбэк, data-endpoint — точка подключения backend."""
    if text is None:
        text = "Напишите нам — свяжемся с вами в ближайшее время, уточним задачу и предложим решение."
    options = ['<option value="">Выберите тип объекта</option>']
    for value, label in OBJECT_OPTIONS:
        options.append('<option value="%s">%s</option>' % (value, label))
    if note is None:
        note = "Без спама и навязчивых звонков. Данные используем только для ответа на заявку."
    return (
        '<div class="lead-form" id="%s">\n'
        '  <!-- Подключение backend: укажите URL приёма заявок в атрибуте data-endpoint формы. -->\n'
        '  <form class="lead-form__form" data-lead-form data-subject="%s" data-endpoint="" novalidate>\n'
        '    <div class="lead-form__head">\n'
        '      <div>\n'
        '        <h3>%s</h3>\n'
        '        <p>%s</p>\n'
        '      </div>\n'
        '      <span class="lead-form__badge">%sБесплатно</span>\n'
        '    </div>\n'
        '    <div class="form-grid">\n'
        '      <div class="form-field">\n'
        '        <label for="lead-name">Ваше имя <span>*</span></label>\n'
        '        <input id="lead-name" name="name" type="text" required minlength="2" placeholder="Иван" autocomplete="name">\n'
        '        <span class="form-field__error">Укажите имя — не короче 2 символов</span>\n'
        '      </div>\n'
        '      <div class="form-field">\n'
        '        <label for="lead-phone">Телефон <span>*</span></label>\n'
        '        <input id="lead-phone" name="phone" type="tel" required placeholder="+7 (___) ___-__-__" autocomplete="tel">\n'
        '        <span class="form-field__error">Укажите телефон — не менее 10 цифр</span>\n'
        '      </div>\n'
        '      <div class="form-field">\n'
        '        <label for="lead-email">E-mail</label>\n'
        '        <input id="lead-email" name="email" type="email" placeholder="name@example.ru" autocomplete="email">\n'
        '        <span class="form-field__error">Проверьте адрес электронной почты</span>\n'
        '      </div>\n'
        '      <div class="form-field">\n'
        '        <label for="lead-object">Тип объекта</label>\n'
        '        <select id="lead-object" name="object">%s</select>\n'
        '      </div>\n'
        '      <div class="form-field form-field--full">\n'
        '        <label for="lead-message">Задача или комментарий</label>\n'
        '        <textarea id="lead-message" name="message" placeholder="Например: квартира 85 м², нужна приточно-вытяжная вентиляция с рекуперацией"></textarea>\n'
        '      </div>\n'
        '    </div>\n'
        '    <input type="hidden" name="source" value="%s">\n'
        '    <label class="form-consent">\n'
        '      <input type="checkbox" name="consent" required>\n'
        '      <span class="form-consent__box" aria-hidden="true"></span>\n'
        '      <span>Согласен на обработку персональных данных для ответа на заявку <span aria-hidden="true">*</span></span>\n'
        '    </label>\n'
        '    <div class="form-foot">\n'
        '      <button class="btn btn--primary btn--lg" type="submit">Отправить заявку %s</button>\n'
        '      <small>%s</small>\n'
        '    </div>\n'
        '    <div class="form-status" data-form-status role="status" aria-live="polite"></div>\n'
        '  </form>\n'
        '  <div class="lead-form__done" data-form-done>\n'
        '    <span class="lead-form__done-icon">%s</span>\n'
        '    <h3>Заявка сформирована</h3>\n'
        '    <p data-done-note>Мы открыли ваш почтовый клиент с готовым письмом. Осталось нажать «Отправить».</p>\n'
        '    <div class="lead-form__done-actions">\n'
        '      <button class="btn btn--primary btn--sm" type="button" data-copy-target="#lead-done-text">%sСкопировать заявку</button>\n'
        '      <button class="btn btn--ghost btn--sm" type="button" data-reopen-mail>%sОткрыть письмо ещё раз</button>\n'
        '      <a class="btn btn--ghost btn--sm" href="%s">%sПозвонить</a>\n'
        '    </div>\n'
        '    <pre class="lead-form__done-text" id="lead-done-text" data-done-text></pre>\n'
        '  </div>\n'
        '</div>\n'
        % (
            form_id, _escape(subject), _escape(title), _escape(text), icon("check-circle"),
            "".join(options), _escape(source), icon("arrow", "icon-arrow"), _escape(note),
            icon("check-circle"), icon("copy"), icon("send"), PHONE_HREF, icon("phone"),
        )
    )


def cta_band(title, text, primary=("contacts.html#contact", "Получить консультацию"), secondary=None):
    acts = '<a class="btn btn--light btn--lg" href="%s">%s %s</a>' % (primary[0], primary[1], icon("arrow", "icon-arrow"))
    if secondary:
        acts += '<a class="btn btn--warm btn--lg" href="%s">%s %s</a>' % (secondary[0], secondary[1], icon("arrow", "icon-arrow"))
    return (
        '<section class="section section--tight">\n'
        '  <div class="container">\n'
        '    <div class="cta-band" data-reveal>\n'
        '      <div>\n'
        '        <h2>%s</h2>\n'
        '        <p>%s</p>\n'
        '      </div>\n'
        '      <div class="cta-band__actions">%s</div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % (title, text, acts)
    )


def page_hero(title, lead, crumbs, meta=(), title_id="page-title"):
    """crumbs: список (href|None, label)."""
    parts = []
    for href, label in crumbs[:-1]:
        parts.append('<a href="%s">%s</a><i>/</i>' % (href, label))
    parts.append('<span aria-current="page">%s</span>' % crumbs[-1][-1])
    pills = "".join('<span class="pill pill--dark">%s</span>' % m for m in meta)
    meta_html = '<div class="page-hero__meta">%s</div>' % pills if pills else ""
    return (
        '<section class="page-hero">\n'
        '  <div class="container">\n'
        '    <nav class="breadcrumbs" aria-label="Хлебные крошки">%s</nav>\n'
        '    <h1 class="h1" id="%s">%s</h1>\n'
        '    <p class="lead">%s</p>\n'
        '    %s\n'
        '  </div>\n'
        '</section>\n' % ("".join(parts), title_id, title, lead, meta_html)
    )


def scripts(page):
    """page: 'default' | 'home' | 'constructor'."""
    common = ['<script src="assets/js/site.js"></script>']
    if page == "home":
        return "\n".join([
            '<script src="assets/vendor/three.min.js"></script>',
            '<script src="assets/js/vent3d.js"></script>',
            '<script src="assets/js/site.js"></script>',
            '<script src="assets/js/hero.js"></script>',
        ]) + "\n"
    if page == "constructor":
        return "\n".join([
            '<script src="assets/js/site.js"></script>',
            '<script src="assets/vendor/three.min.js"></script>',
            '<script src="assets/js/vent3d.js"></script>',
            '<script src="assets/js/constructor.js"></script>',
        ]) + "\n"
    return "\n".join(common) + "\n"
