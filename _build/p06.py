

# ---------------------------------------------------------------------------
# Карточки: услуга, проект, отзыв
# ---------------------------------------------------------------------------
def service_card(s, i, lazy=True):
    n = "%02d" % (i + 1)
    return (
        '<a class="service-card" href="services.html#%s" data-reveal>\n'
        '  <div class="service-card__media">\n'
        '    <img src="assets/img/services/%s.jpg" alt="%s — СПБ А2" width="960" height="640"%s>\n'
        '    <span class="service-card__num">%s</span>\n'
        '  </div>\n'
        '  <div class="service-card__body">\n'
        '    <h3 class="service-card__title">%s</h3>\n'
        '    <p class="service-card__text">%s</p>\n'
        '    <div class="service-card__foot">\n'
        '      <span class="service-card__price">%s</span>\n'
        '      <span class="service-card__go" aria-hidden="true">%s</span>\n'
        '    </div>\n'
        '  </div>\n'
        '</a>\n'
        % (s["id"], s["img"], _escape(s["title"]), ' loading="lazy"' if lazy else "", n,
           _escape(s["title"]), _escape(s["card_text"]), _escape(s["price"]), icon("arrow"))
    )


def project_card(p, filterable=False, reveal=True):
    tags = "".join('<span class="tag%s">%s</span>' % (" tag--light" if k else "", _escape(t)) for k, t in enumerate(p["tags"]))
    attrs = ""
    if filterable:
        attrs += ' data-cat="%s"' % p["cat"]
    if reveal:
        attrs += " data-reveal"
    return (
        '<article class="project-card"%s>\n'
        '  <div class="project-card__media">\n'
        '    <img src="assets/img/projects/%s.jpg" alt="%s — проект СПБ А2" width="960" height="720" loading="lazy">\n'
        '    <div class="project-card__tags">%s</div>\n'
        '    <span class="project-card__area">%s</span>\n'
        '  </div>\n'
        '  <div class="project-card__body">\n'
        '    <h3 class="project-card__title">%s</h3>\n'
        '    <p class="project-card__text">%s</p>\n'
        '    <div class="project-card__meta">\n'
        '      <div class="project-card__budget"><small>Бюджет проекта</small><b>%s</b></div>\n'
        '      <button class="project-card__like" type="button" data-like-project="%s" aria-label="Хочу похожий проект: %s">%s<span>Хочу так же</span></button>\n'
        '    </div>\n'
        '  </div>\n'
        '</article>\n'
        % (attrs, p["img"], _escape(p["title"]), tags, _escape(p["area"]), _escape(p["title"]),
           _escape(p["text"]), _escape(p["budget"]), _escape(p["title"]), _escape(p["title"]), icon("heart"))
    )


def initials(name):
    parts = [w for w in name.replace(".", " ").split() if w]
    if not parts:
        return "А"
    if len(parts) == 1:
        return parts[0][0].upper()
    return (parts[0][0] + parts[1][0]).upper()


def review_card(r):
    return (
        '<article class="review-card">\n'
        '  <span class="review-card__quote" aria-hidden="true">«</span>\n'
        '  <p class="review-card__text">%s</p>\n'
        '  <div class="review-card__author">\n'
        '    <span class="review-card__avatar" aria-hidden="true">%s</span>\n'
        '    <div><b>%s</b><span>%s</span></div>\n'
        '  </div>\n'
        '</article>\n'
        % (_escape(r["text"]), _escape(initials(r["name"])), _escape(r["name"]), _escape(r["role"]))
    )


def stars(n=5):
    return "".join(icon("star") for _ in range(n))


# ---------------------------------------------------------------------------
# Главная страница
# ---------------------------------------------------------------------------
def build_index():
    marquee_items = [
        "Работаем с 2007 года",
        "Вентиляция и кондиционирование под ключ",
        "Проектирование · монтаж · обслуживание",
        "Бесплатный выезд инженера",
        "Скидка 50 % на проект при последующем заказе",
        "Первое техническое обслуживание бесплатно",
        "Рассрочка от банков-партнёров",
        "Санкт-Петербург и регионы России",
    ]
    track = "".join('<span class="marquee__item">%s</span>' % _escape(t) for t in marquee_items)

    services_html = "".join(service_card(s, i) for i, s in enumerate(SERVICES))
    projects_html = "".join(project_card(p) for p in PROJECTS)
    reviews_html = "".join(review_card(r) for r in REVIEWS)

    adv_html = ""
    for a in ADVANTAGES:
        adv_html += (
            '<article class="%s" data-reveal>\n'
            '  <span class="adv-card__icon" aria-hidden="true">%s</span>\n'
            '  <h3>%s</h3>\n'
            '  <p>%s</p>\n'
            '</article>\n' % (a["cls"], icon(a["icon"]), _escape(a["title"]), _escape(a["text"]))
        )

    process_html = ""
    for num, title, text in PROCESS:
        process_html += (
            '<div class="process-step" data-reveal>\n'
            '  <span class="process-step__num">%s</span>\n'
            '  <h3>%s</h3>\n'
            '  <p>%s</p>\n'
            '  <span class="process-step__line" aria-hidden="true"></span>\n'
            '</div>\n' % (num, _escape(title), _escape(text))
        )

    faq_html = ""
    for i, (q, a) in enumerate(FAQ):
        faq_html += (
            '<details class="faq-item"%s>\n'
            '  <summary>%s</summary>\n'
            '  <div class="faq-item__body"><p>%s</p></div>\n'
            '</details>\n' % (" open" if i == 0 else "", _escape(q), a)
        )

    about_points = [
        "Команда инженеров с многолетним опытом и регулярным обучением",
        "Работаем в строгом соответствии с действующими стандартами и нормами",
        "Сотрудничаем с ведущими российскими и зарубежными производителями",
        "Реализуем проекты в Санкт-Петербурге и других регионах России",
    ]
    about_points_html = "".join("<li>%s<span>%s</span></li>" % (icon("check-circle"), _escape(t)) for t in about_points)

    html = head(
        "СПБ А2 — проектирование, монтаж и обслуживание систем вентиляции и кондиционирования в Санкт-Петербурге",
        "Строительно-проектное бюро «СПБ А2» с 2007 года: проектирование, монтаж и техническое обслуживание систем вентиляции и кондиционирования. Онлайн 3D-конструктор вентиляции с расчётом воздухообмена, подбором установки и бюджета.",
        "index",
        extra_css=("assets/css/vent3d.css",),
    )
    html += '<a class="skip-link" href="#main">Перейти к содержанию</a>\n'
    html += header("index")
    html += mobile_menu("index")
    html += '<main id="main">\n'

    # --- Hero ---
    html += (
        '<section class="hero" aria-labelledby="hero-title">\n'
        '  <div class="hero-bg" aria-hidden="true">\n'
        '    <svg class="hero-flow" viewBox="0 0 1440 700" preserveAspectRatio="none" focusable="false">\n'
        '      <defs>\n'
        '        <linearGradient id="flowGrad" x1="0" y1="0" x2="1" y2="0">\n'
        '          <stop offset="0" stop-color="#2e8bff" stop-opacity="0"/>\n'
        '          <stop offset="0.5" stop-color="#6fc6ff"/>\n'
        '          <stop offset="1" stop-color="#ffc15a" stop-opacity="0"/>\n'
        '        </linearGradient>\n'
        '      </defs>\n'
        '      <path d="M-20 170 C 280 90, 520 300, 860 220 S 1280 110, 1460 200"/>\n'
        '      <path d="M-20 360 C 320 300, 560 470, 900 380 S 1300 300, 1460 380"/>\n'
        '      <path d="M-20 540 C 340 500, 600 620, 940 540 S 1300 480, 1460 560"/>\n'
        '    </svg>\n'
        '  </div>\n'
        '  <div class="container hero-grid">\n'
        '    <div class="hero-copy">\n'
        '      <span class="eyebrow-pill"><span class="pulse" aria-hidden="true"></span>Санкт-Петербург · работаем с 2007 года</span>\n'
        '      <h1 class="h1" id="hero-title">Комплексные работы по вентиляции и кондиционированию <span class="grad-text">под ключ</span></h1>\n'
        '      <p class="lead">Проектируем, монтируем и обслуживаем системы вентиляции и кондиционирования для квартир, офисов, кафе, клиник и производств. Комфортный климат в каждом помещении — с расчётом, проектом и сопровождением.</p>\n'
        '      <div class="hero-actions">\n'
        '        <a class="btn btn--primary btn--lg" href="constructor.html">Рассчитать систему в 3D %s</a>\n'
        '        <a class="btn btn--ghost btn--lg" href="#contact">Бесплатная консультация</a>\n'
        '      </div>\n'
        '      <dl class="hero-stats">\n'
        '        <div><dt>с 2007</dt><dd>года проектируем и монтируем инженерные системы</dd></div>\n'
        '        <div><dt>8</dt><dd>направлений — от проекта до паспортизации и сервиса</dd></div>\n'
        '        <div><dt>3D</dt><dd>предварительный расчёт и модель системы онлайн</dd></div>\n'
        '      </dl>\n'
        '    </div>\n'
        '    <div class="hero-stage">\n'
        '      <div class="stage-top"><span class="stage-dot" aria-hidden="true"></span>3D-модель · офис 188 м²<span class="stage-badge">ПВУ · рекуперация 80 %%</span></div>\n'
        '      <div class="stage-canvas" id="hero3d">\n'
        '        <div class="stage-fallback" data-hero-fallback hidden>\n'
        '          %s\n'
        '          <b>3D-модель системы вентиляции</b>\n'
        '          <span>Для просмотра интерактивной модели нужен браузер с поддержкой WebGL. Полный расчёт доступен в 3D-конструкторе.</span>\n'
        '        </div>\n'
        '      </div>\n'
        '      <div class="stage-legend" aria-hidden="true"><span><i></i>Приток</span><span><i></i>Вытяжка</span></div>\n'
        '      <div class="stage-chip stage-chip--a"><small>Приток</small><b>1 676<i>м³/ч</i></b></div>\n'
        '      <div class="stage-chip stage-chip--b"><small>Вытяжка</small><b>1 831<i>м³/ч</i></b></div>\n'
        '      <div class="stage-chip stage-chip--c"><small>Рекуперация</small><b>80<i>%%</i></b></div>\n'
        '      <a class="stage-cta" href="constructor.html"><span>Собрать свою систему в 3D-конструкторе</span><span class="stage-cta__arrow" aria-hidden="true">%s</span></a>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n'
        % (icon("arrow", "icon-arrow"), icon("cube"), icon("arrow"))
    )

    # --- Trust marquee ---
    html += (
        '<div class="trust">\n'
        '  <div class="container trust-inner">\n'
        '    <span class="trust-label">Комплексные инженерные решения для жилых и коммерческих объектов</span>\n'
        '    <div class="marquee"><div class="marquee__track">%s</div><div class="marquee__track" aria-hidden="true">%s</div></div>\n'
        '  </div>\n'
        '</div>\n' % (track, track)
    )

    # --- Services ---
    html += (
        '<section class="section" id="services">\n'
        '  <div class="container">\n'
        '    <div class="section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">Наши услуги</span>\n'
        '        <h2 class="h2">Полный цикл работ по вентиляции и кондиционированию</h2>\n'
        '      </div>\n'
        '      <div class="section-head__aside">\n'
        '        <p class="muted">От расчёта и проекта до монтажа, пусконаладки, паспортизации и сервисного обслуживания — всё в одном бюро.</p>\n'
        '        <a class="link-arrow" href="services.html">Все услуги и цены %s</a>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="services-grid">\n%s    </div>\n'
        '  </div>\n'
        '</section>\n' % (icon("arrow"), services_html)
    )

    # --- Constructor promo ---
    html += (
        '<section class="section constructor-promo" id="constructor">\n'
        '  <div class="container">\n'
        '    <div class="promo-panel">\n'
        '      <div class="promo-copy" data-reveal>\n'
        '        <span class="eyebrow">Новый сервис · 3D-конструктор</span>\n'
        '        <h2 class="h2">Рассчитайте вентиляцию и увидьте её в 3D</h2>\n'
        '        <p class="lead">Выберите тип объекта, задайте помещения и систему — конструктор рассчитает воздухообмен, подберёт установку и сечения воздуховодов, оценит бюджет и окупаемость рекуперации.</p>\n'
        '        <ul class="promo-features">\n'
        '          <li><span class="check" aria-hidden="true">%s</span>Воздухообмен по укрупнённым нормам для 7 типов объектов</li>\n'
        '          <li><span class="check" aria-hidden="true">%s</span>Подбор типоразмера установки и магистральных воздуховодов</li>\n'
        '          <li><span class="check" aria-hidden="true">%s</span>Бюджет «под ключ» с точностью ±15 %% и окупаемость рекуперации</li>\n'
        '          <li><span class="check" aria-hidden="true">%s</span>Интерактивная 3D-модель с потоками воздуха и видом сверху и сбоку</li>\n'
        '        </ul>\n'
        '        <div class="promo-actions">\n'
        '          <a class="btn btn--primary btn--lg" href="constructor.html">Открыть 3D-конструктор %s</a>\n'
        '          <span class="promo-note">Бесплатно · без регистрации · расчёт можно распечатать</span>\n'
        '        </div>\n'
        '      </div>\n'
        '      <div class="app-mock" data-reveal aria-hidden="true">\n'
        '        <div class="app-mock__bar"><i></i><i></i><i></i><span>3D-конструктор · офис 188 м²</span></div>\n'
        '        <div class="app-mock__body">\n'
        '          <div class="app-mock__row"><span class="app-mock__label">Приток</span><span class="app-mock__value app-mock__value--blue">1 676<small>м³/ч</small></span></div>\n'
        '          <div class="app-mock__row"><span class="app-mock__label">Вытяжка</span><span class="app-mock__value app-mock__value--amber">1 831<small>м³/ч</small></span></div>\n'
        '          <div class="app-mock__bars">\n'
        '            <div class="app-mock__bar-row"><span>Open space</span><div class="app-mock__track"><i style="width:82%%"></i></div><b>1 014</b></div>\n'
        '            <div class="app-mock__bar-row"><span>Переговорная</span><div class="app-mock__track"><i style="width:24%%"></i></div><b>275</b></div>\n'
        '            <div class="app-mock__bar-row"><span>Санузел</span><div class="app-mock__track"><i style="width:19%%"></i></div><b>225</b></div>\n'
        '          </div>\n'
        '          <div class="app-mock__result">\n'
        '            <div><small>Установка</small><b>ПВУ-2000 · рекуперация 80 %%</b></div>\n'
        '            <span class="app-mock__badge">баланс в норме</span>\n'
        '          </div>\n'
        '        </div>\n'
        '      </div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % (icon("check"), icon("check"), icon("check"), icon("check"), icon("arrow", "icon-arrow"))
    )

    # --- Projects ---
    html += (
        '<section class="section section--paper" id="projects">\n'
        '  <div class="container">\n'
        '    <div class="section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">Наши работы</span>\n'
        '        <h2 class="h2">Проекты, которыми мы гордимся</h2>\n'
        '      </div>\n'
        '      <div class="section-head__aside">\n'
        '        <p class="muted">Кафе и рестораны, производство, клиники, спортивные студии и квартиры — для каждого объекта подбираем оборудование под задачу и бюджет.</p>\n'
        '        <a class="link-arrow" href="projects.html">Смотреть все проекты %s</a>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="projects-grid">\n%s    </div>\n'
        '    <div class="projects-foot">\n'
        '      <div class="projects-foot__stats"><span><b>6</b> объектов в портфолио</span><span>от <b>100</b> до <b>1 011 м²</b></span><span>Санкт-Петербург, Ленинградская область, Саратов</span></div>\n'
        '      <a class="btn btn--dark" href="projects.html">Все проекты %s</a>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % (icon("arrow"), projects_html, icon("arrow", "icon-arrow"))
    )

    # --- Advantages ---
    html += (
        '<section class="section" id="advantages">\n'
        '  <div class="container">\n'
        '    <div class="section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">Почему мы</span>\n'
        '        <h2 class="h2">Шесть причин доверить объект СПБ А2</h2>\n'
        '      </div>\n'
        '      <div class="section-head__aside">\n'
        '        <p class="muted">Мы убеждены, что качество работы зависит не только от современных технологий, но и от профессионализма команды.</p>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="advantages-grid">\n%s    </div>\n'
        '  </div>\n'
        '</section>\n' % adv_html
    )

    # --- Process ---
    html += (
        '<section class="section section--paper section--tight" id="process">\n'
        '  <div class="container">\n'
        '    <div class="section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">Как мы работаем</span>\n'
        '        <h2 class="h2">От заявки до работающей системы — четыре шага</h2>\n'
        '      </div>\n'
        '      <div class="section-head__aside">\n'
        '        <p class="muted">Первичный осмотр объекта, оценка и консультация на месте выполняются бесплатно.</p>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="process-grid">\n%s    </div>\n'
        '  </div>\n'
        '</section>\n' % process_html
    )

    # --- About teaser ---
    html += (
        '<section class="section" id="about">\n'
        '  <div class="container">\n'
        '    <div class="about-teaser">\n'
        '      <div class="about-collage" data-reveal>\n'
        '        <div class="about-collage__img about-collage__img--top"><img src="assets/img/projects/p2.jpg" alt="Реконструкция вентиляции в сидрерии на Моховой" width="960" height="1280" loading="lazy"></div>\n'
        '        <div class="about-collage__img"><img src="assets/img/projects/p4.jpg" alt="Система вентиляции производственного цеха" width="960" height="1280" loading="lazy"></div>\n'
        '        <div class="about-collage__badge"><b>с 2007</b><span>года проектируем и монтируем<br>инженерные системы</span></div>\n'
        '      </div>\n'
        '      <div class="about-copy">\n'
        '        <span class="eyebrow">О бюро</span>\n'
        '        <h2 class="h2">Строительно-проектное бюро А2</h2>\n'
        '        <p>С 2007 года мы специализируемся на проектировании, монтаже и обслуживании систем вентиляции и кондиционирования. Начинали с проектов небольшой сложности, а сегодня предлагаем полный цикл работ — от разработки проекта до ввода системы в эксплуатацию и последующего сервисного обслуживания.</p>\n'
        '        <p>Среди наших клиентов — частные заказчики и крупные коммерческие организации. Каждая ситуация уникальна, поэтому мы стремимся предложить решение, максимально соответствующее вашим потребностям и бюджету.</p>\n'
        '        <ul class="about-points">%s</ul>\n'
        '        <a class="link-arrow" href="about.html">Подробнее о бюро %s</a>\n'
        '      </div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % (about_points_html, icon("arrow"))
    )

    # --- Reviews ---
    html += (
        '<section class="section section--dark" id="reviews">\n'
        '  <div class="glow" style="width:520px;height:520px;background:#2e8bff;right:-180px;top:6%%" aria-hidden="true"></div>\n'
        '  <div class="container">\n'
        '    <div class="reviews-head section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">Отзывы</span>\n'
        '        <h2 class="h2">Нам доверяют клиенты</h2>\n'
        '      </div>\n'
        '      <div class="reviews-nav">\n'
        '        <button type="button" data-reviews-prev aria-label="Предыдущие отзывы">%s</button>\n'
        '        <button type="button" data-reviews-next aria-label="Следующие отзывы">%s</button>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="reviews-track" data-reviews-track>%s</div>\n'
        '    <div class="reviews-rating"><span class="reviews-rating__stars" aria-hidden="true">%s</span><span>Клиенты отмечают высокое качество услуг, профессионализм сотрудников и внимательное отношение к каждому запросу.</span></div>\n'
        '  </div>\n'
        '</section>\n' % (icon("arrow-left"), icon("arrow"), reviews_html, stars(5))
    )

    # --- FAQ ---
    html += (
        '<section class="section section--paper" id="faq">\n'
        '  <div class="container">\n'
        '    <div class="faq-layout">\n'
        '      <div class="faq-aside">\n'
        '        <span class="eyebrow">Вопросы и ответы</span>\n'
        '        <h2 class="h2">Отвечаем на частые вопросы</h2>\n'
        '        <p>Собрали то, что чаще всего спрашивают перед началом работы. Не нашли ответ — задайте вопрос инженеру.</p>\n'
        '        <a class="btn btn--primary" href="contacts.html#contact">Задать вопрос %s</a>\n'
        '      </div>\n'
        '      <div class="faq-list">\n%s      </div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % (icon("arrow", "icon-arrow"), faq_html)
    )

    # --- Contact ---
    html += (
        '<section class="section section--dark" id="contact">\n'
        '  <div class="glow" style="width:460px;height:460px;background:#ff8a3d;left:-200px;bottom:-120px;opacity:.25" aria-hidden="true"></div>\n'
        '  <div class="container">\n'
        '    <div class="contact-panel">\n'
        '      <div class="contact-info" data-reveal>\n'
        '        <span class="eyebrow">Контакты</span>\n'
        '        <h2 class="h2">Обсудим ваш объект?</h2>\n'
        '        <p class="lead">Позвоните или оставьте заявку — ответим на вопросы и предложим решение под задачу и бюджет. Выезд инженера на объект в Санкт-Петербурге бесплатный.</p>\n'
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
        % (PHONE_HREF, icon("phone"), PHONE, EMAIL, icon("mail"), EMAIL, icon("pin"), ADDRESS, icon("clock"), HOURS,
           lead_form("Заявка с главной страницы — СПБ А2"))
    )

    html += '</main>\n'
    html += footer()
    html += scripts("home")
    html += '</body>\n</html>\n'
    return html
