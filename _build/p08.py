

# ---------------------------------------------------------------------------
# Блок отзывов (главная + страница «О бюро»)
# ---------------------------------------------------------------------------
def reviews_section(eyebrow="Отзывы", heading="Нам доверяют клиенты"):
    cards = "".join(review_card(r) for r in REVIEWS)
    return (
        '<section class="section section--dark" id="reviews">\n'
        '  <div class="glow" style="width:520px;height:520px;background:#2e8bff;right:-180px;top:6%%" aria-hidden="true"></div>\n'
        '  <div class="container">\n'
        '    <div class="reviews-head section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">%s</span>\n'
        '        <h2 class="h2">%s</h2>\n'
        '      </div>\n'
        '      <div class="reviews-nav">\n'
        '        <button type="button" data-reviews-prev aria-label="Предыдущие отзывы">%s</button>\n'
        '        <button type="button" data-reviews-next aria-label="Следующие отзывы">%s</button>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="reviews-track" data-reviews-track>%s</div>\n'
        '    <div class="reviews-rating"><span class="reviews-rating__stars" aria-hidden="true">%s</span><span>Клиенты отмечают высокое качество услуг, профессионализм сотрудников и внимательное отношение к каждому запросу.</span></div>\n'
        '  </div>\n'
        '</section>\n' % (_escape(eyebrow), _escape(heading), icon("arrow-left"), icon("arrow"), cards, stars(5))
    )


# ---------------------------------------------------------------------------
# Страница «О бюро»
# ---------------------------------------------------------------------------
ABOUT_PARAGRAPHS = [
    "Строительно-проектное бюро А2 уже более 15 лет успешно работает на рынке инженерных решений, специализируясь на проектировании, монтаже и обслуживании систем вентиляции и кондиционирования воздуха.",
    "Мы гордимся тем, что за эти годы стали надёжным партнёром для множества клиентов, среди которых как частные заказчики, так и крупные коммерческие организации.",
    "Основанная в 2007 году, наша команда начала свою деятельность с выполнения проектов небольшой сложности, постепенно расширяя спектр услуг и совершенствуя профессиональные навыки. Сегодня мы предлагаем полный цикл работ — от разработки проекта до ввода системы в эксплуатацию и последующего сервисного обслуживания.",
    "Мы убеждены, что качество работы зависит не только от современных технологий, но и от профессионализма команды. Наши специалисты регулярно проходят обучение и сертификацию, что позволяет им быть в курсе последних тенденций и инноваций в области климатической техники. Каждый член нашей команды обладает многолетним опытом и глубокими знаниями в своей сфере, что гарантирует высокий уровень исполнения любых задач.",
    "Одним из наших ключевых принципов является индивидуальный подход к каждому клиенту. Мы понимаем, что каждая ситуация уникальна, и стремимся предложить решения, максимально соответствующие вашим потребностям и бюджету. От создания комфортной атмосферы в жилых помещениях до сложных промышленных объектов — наши инженеры найдут оптимальный способ реализации вашего проекта.",
    "Кроме того, мы уделяем особое внимание качеству используемых материалов и оборудования. Сотрудничая с ведущими производителями климатического оборудования, мы можем гарантировать надёжность и долговечность установленных систем. Все работы выполняются в строгом соответствии с действующими стандартами и нормами, что обеспечивает безопасность эксплуатации и минимизирует риски возникновения неисправностей.",
    "Мы всегда открыты для диалога и готовы предоставить консультации на любом этапе сотрудничества. Наша цель — сделать ваш дом или офис комфортным и безопасным местом, где приятно работать и отдыхать.",
    "Присоединяйтесь к числу наших довольных клиентов и убедитесь в высоком уровне сервиса и профессионализме нашей компании!",
]

PRINCIPLES = [
    ("user", "Индивидуальный подход", "Каждая ситуация уникальна: мы предлагаем решения, максимально соответствующие вашим потребностям и бюджету — от жилых помещений до сложных промышленных объектов."),
    ("shield", "Качество и надёжность", "Сотрудничаем с ведущими производителями климатического оборудования и уделяем особое внимание качеству материалов — это гарантия долговечности систем."),
    ("doc", "Соответствие стандартам", "Все работы выполняются в строгом соответствии с действующими стандартами и нормами: безопасность эксплуатации и минимум рисков неисправностей."),
    ("award", "Профессионализм команды", "Специалисты регулярно проходят обучение и сертификацию, обладают многолетним опытом и глубокими знаниями в своей сфере."),
    ("layers", "Полный цикл работ", "От разработки проекта и монтажа до ввода системы в эксплуатацию и последующего сервисного обслуживания — всё в одном бюро."),
    ("chat", "Открытость к диалогу", "Готовы консультировать на любом этапе сотрудничества и поддерживать обратную связь после сдачи объекта."),
]


def build_about():
    paras = "".join("<p>%s</p>" % _escape(t) for t in ABOUT_PARAGRAPHS)
    principles = ""
    for ic, title, text in PRINCIPLES:
        principles += (
            '<article class="principle-card" data-reveal>\n'
            '  <span class="principle-card__icon" aria-hidden="true">%s</span>\n'
            '  <h3>%s</h3>\n'
            '  <p>%s</p>\n'
            '</article>\n' % (icon(ic), _escape(title), _escape(text))
        )

    html = head(
        "О бюро — строительно-проектное бюро А2, Санкт-Петербург | СПБ А2",
        "Строительно-проектное бюро А2 работает с 2007 года: проектирование, монтаж и обслуживание систем вентиляции и кондиционирования в Санкт-Петербурге. Полный цикл работ, индивидуальный подход, квалифицированная команда.",
        "about",
    )
    html += '<a class="skip-link" href="#main">Перейти к содержанию</a>\n'
    html += header("about")
    html += mobile_menu("about")
    html += '<main id="main">\n'
    html += page_hero(
        "Строительно-проектное бюро А2",
        "Ваш надёжный партнёр в сфере климатических решений с 2007 года: проектирование, монтаж и обслуживание систем вентиляции и кондиционирования.",
        [("index.html", "Главная"), ("О бюро",)],
        meta=["с 2007 года", "полный цикл работ", "частные и коммерческие объекты"],
    )

    html += (
        '<section class="section">\n'
        '  <div class="container">\n'
        '    <div class="about-story">\n'
        '      <div class="about-story__aside">\n'
        '        <span class="eyebrow">О нас</span>\n'
        '        <h2 class="h2">Более 15 лет создаём комфортный микроклимат</h2>\n'
        '        <p class="lead">От проектов небольшой сложности до комплексного оснащения производственных цехов, клиник и общественных пространств.</p>\n'
        '      </div>\n'
        '      <div class="about-story__text">%s</div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n' % paras
    )

    html += (
        '<section class="section section--dark section--tight">\n'
        '  <div class="container">\n'
        '    <div class="numbers-band" data-reveal>\n'
        '      <div class="numbers-band__item"><b>2007</b><span>год основания бюро</span></div>\n'
        '      <div class="numbers-band__item"><b>15<em>+</em></b><span>лет на рынке инженерных решений</span></div>\n'
        '      <div class="numbers-band__item"><b>8</b><span>услуг: от проекта до паспортизации и сервиса</span></div>\n'
        '      <div class="numbers-band__item"><b>6</b><span>объектов в портфолио — от 100 до 1&nbsp;011&nbsp;м²</span></div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n'
    )

    html += (
        '<section class="section">\n'
        '  <div class="container">\n'
        '    <div class="section-head">\n'
        '      <div class="section-head__main">\n'
        '        <span class="eyebrow">Наши принципы</span>\n'
        '        <h2 class="h2">Что отличает нашу работу</h2>\n'
        '      </div>\n'
        '      <div class="section-head__aside">\n'
        '        <p class="muted">Мы верим, что комфортный микроклимат начинается с внимания к задаче клиента и точного инженерного расчёта.</p>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="principles-grid">\n%s    </div>\n'
        '  </div>\n'
        '</section>\n' % principles
    )

    html += reviews_section("Отзывы", "Что говорят клиенты о работе с нами")
    html += cta_band(
        "Присоединяйтесь к числу наших клиентов",
        "Расскажите о задаче — бесплатно проконсультируем, оценим объект и предложим решение для вашего дома, офиса или производства.",
        primary=("contacts.html#contact", "Бесплатная консультация"),
        secondary=("constructor.html", "Рассчитать в 3D"),
    )
    html += '</main>\n'
    html += footer()
    html += scripts("default")
    html += '</body>\n</html>\n'
    return html


# ---------------------------------------------------------------------------
# Страница контактов
# ---------------------------------------------------------------------------
def map_svg():
    lines = []
    # сетка кварталов
    for x in range(0, 801, 50):
        lines.append('<line x1="%d" y1="0" x2="%d" y2="520"/>' % (x, x))
    for y in range(0, 521, 50):
        lines.append('<line x1="0" y1="%d" x2="800" y2="%d"/>' % (y, y))
    grid = "".join(lines)
    return (
        '<svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">\n'
        '  <defs>\n'
        '    <linearGradient id="mapRiver" x1="0" y1="0" x2="1" y2="1">\n'
        '      <stop offset="0" stop-color="#2e8bff" stop-opacity="0.5"/>\n'
        '      <stop offset="1" stop-color="#6fc6ff" stop-opacity="0.22"/>\n'
        '    </linearGradient>\n'
        '  </defs>\n'
        '  <g stroke="rgba(150,185,255,0.08)" stroke-width="1">%s</g>\n'
        '  <g fill="rgba(150,185,255,0.07)" stroke="rgba(150,185,255,0.12)" stroke-width="1">\n'
        '    <rect x="60" y="60" width="120" height="90" rx="10"/>\n'
        '    <rect x="230" y="50" width="150" height="110" rx="10"/>\n'
        '    <rect x="440" y="70" width="110" height="80" rx="10"/>\n'
        '    <rect x="600" y="50" width="140" height="120" rx="10"/>\n'
        '    <rect x="280" y="250" width="140" height="110" rx="10"/>\n'
        '    <rect x="80" y="250" width="110" height="90" rx="10"/>\n'
        '    <rect x="620" y="260" width="120" height="100" rx="10"/>\n'
        '    <rect x="440" y="300" width="110" height="80" rx="10"/>\n'
        '    <rect x="150" y="420" width="150" height="70" rx="10"/>\n'
        '    <rect x="470" y="430" width="160" height="60" rx="10"/>\n'
        '  </g>\n'
        '  <path d="M-20 200 C 110 170, 220 250, 360 210 S 640 150, 820 190" fill="none" stroke="rgba(150,185,255,0.16)" stroke-width="14" stroke-linecap="round"/>\n'
        '  <path d="M120 -20 C 160 120, 110 260, 190 380 S 260 480, 250 540" fill="none" stroke="rgba(150,185,255,0.2)" stroke-width="18" stroke-linecap="round"/>\n'
        '  <path d="M520 -20 C 500 140, 560 300, 520 540" fill="none" stroke="rgba(150,185,255,0.14)" stroke-width="12" stroke-linecap="round"/>\n'
        '  <path d="M-20 430 C 120 390, 230 450, 340 420 S 580 340, 720 400 S 830 380, 850 390" fill="none" stroke="url(#mapRiver)" stroke-width="34" stroke-linecap="round"/>\n'
        '  <path d="M-20 430 C 120 390, 230 450, 340 420 S 580 340, 720 400 S 830 380, 850 390" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="2" stroke-dasharray="10 14"/>\n'
        '</svg>'
        % grid
    )


def build_contacts():
    html = head(
        "Контакты — СПБ А2, Санкт-Петербург, Кузнечный пер., 2–4",
        "Контакты ООО «СПБ А2»: телефон +7 (812) 243-17-51, почта info@spba2.ru, адрес: г. Санкт-Петербург, Кузнечный пер., д. 2–4. Режим работы: пн–пт с 8:00 до 19:00. Оставьте заявку на бесплатную консультацию.",
        "contacts",
    )
    html += '<a class="skip-link" href="#main">Перейти к содержанию</a>\n'
    html += header("contacts")
    html += mobile_menu("contacts")
    html += '<main id="main">\n'
    html += page_hero(
        "Контакты СПБ А2",
        "Офис строительно-проектного бюро находится в центре Санкт-Петербурга. Позвоните, напишите на почту или оставьте заявку — ответим в рабочее время и бесплатно оценим задачу.",
        [("index.html", "Главная"), ("Контакты",)],
        meta=[PHONE, EMAIL, "пн–пт, с 8:00 до 19:00"],
    )

    html += (
        '<section class="section">\n'
        '  <div class="container">\n'
        '    <div class="contacts-grid">\n'
        '      <a class="contact-card" href="%s" data-reveal>\n'
        '        <span class="contact-card__icon" aria-hidden="true">%s</span>\n'
        '        <small>Телефон</small>\n'
        '        <b>%s</b>\n'
        '        <span>Звоните в рабочее время — проконсультируем по задаче и запишем на бесплатный выезд инженера.</span>\n'
        '      </a>\n'
        '      <a class="contact-card" href="mailto:%s" data-reveal>\n'
        '        <span class="contact-card__icon" aria-hidden="true">%s</span>\n'
        '        <small>Электронная почта</small>\n'
        '        <b>%s</b>\n'
        '        <span>Присылайте планы, техзадание или просто опишите объект — ответим в рабочее время.</span>\n'
        '      </a>\n'
        '      <div class="contact-card" data-reveal>\n'
        '        <span class="contact-card__icon" aria-hidden="true">%s</span>\n'
        '        <small>Адрес офиса</small>\n'
        '        <b>%s</b>\n'
        '        <span>Здесь заключаем договоры, обсуждаем проекты и проводим консультации.</span>\n'
        '      </div>\n'
        '      <div class="contact-card" data-reveal>\n'
        '        <span class="contact-card__icon" aria-hidden="true">%s</span>\n'
        '        <small>Режим работы</small>\n'
        '        <b>%s</b>\n'
        '        <span>Обращения через форму на сайте принимаем круглосуточно — ответим в ближайшее рабочее время.</span>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="map-card" data-reveal>\n'
        '      <div class="map-card__canvas">%s<div class="map-pin" aria-hidden="true"></div></div>\n'
        '      <div class="map-card__info">\n'
        '        <h3>Как нас найти</h3>\n'
        '        <p>Офис бюро расположен в Кузнечном переулке, в историческом центре Санкт-Петербурга.</p>\n'
        '        <div class="map-card__row">%s<span>%s</span></div>\n'
        '        <div class="map-card__row">%s<span>%s</span></div>\n'
        '        <a class="btn btn--primary" href="https://yandex.ru/maps/?text=%s" target="_blank" rel="noopener">Открыть в Яндекс Картах %s</a>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="requisites">\n'
        '      <div><small>Организация</small><b>ООО «СПБ А2»</b></div>\n'
        '      <div><small>ИНН</small><b>%s</b></div>\n'
        '      <div><small>ОГРН</small><b>%s</b></div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>\n'
        % (PHONE_HREF, icon("phone"), PHONE, EMAIL, icon("mail"), EMAIL, icon("pin"), ADDRESS, icon("clock"), HOURS,
           map_svg(), icon("pin"), ADDRESS_SHORT, icon("clock"), HOURS,
           "Санкт-Петербург%2C%20Кузнечный%20переулок%2C%202%E2%80%934", icon("arrow", "icon-arrow"), INN, OGRN)
    )

    html += contact_section(
        "Заявка со страницы контактов — СПБ А2",
        heading="Напишите нам",
        text="Оставьте заявку в форме — она откроется как готовое письмо на info@spba2.ru. Можно также позвонить по телефону +7 (812) 243-17-51 в рабочее время.",
    )
    html += '</main>\n'
    html += footer()
    html += scripts("default")
    html += '</body>\n</html>\n'
    return html
