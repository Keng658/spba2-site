

# ---------------------------------------------------------------------------
# Страница 3D-конструктора вентиляции
# ---------------------------------------------------------------------------
CTOR_OBJECTS = [
    ("apartment", "home", "Квартира"),
    ("office", "briefcase", "Офис"),
    ("cafe", "cup", "Кафе / ресторан"),
    ("shop", "cart", "Магазин"),
    ("production", "factory", "Производство"),
    ("medical", "med", "Клиника"),
    ("gym", "dumbbell", "Фитнес-клуб"),
]

CTOR_SYSTEMS = [
    ("recovery", "ПВУ с рекуперацией", "приток + вытяжка · возврат до 80 % тепла"),
    ("pv", "ПВУ без рекуперации", "приток + вытяжка · дешевле в закупке"),
    ("supply", "Только приточная", "приток · вытяжка — естественным перетоком"),
    ("exhaust", "Только вытяжная", "вытяжка · приток — через приточные клапаны"),
]


def build_constructor():
    object_btns = []
    for key, ic, label in CTOR_OBJECTS:
        active = key == "apartment"
        object_btns.append(
            '<button class="object-btn%s" type="button" data-object="%s" aria-pressed="%s">%s<span>%s</span></button>'
            % (" is-active" if active else "", key, "true" if active else "false", icon(ic), _escape(label))
        )

    system_btns = []
    for key, label, sub in CTOR_SYSTEMS:
        active = key == "recovery"
        system_btns.append(
            '<button class="system-btn%s" type="button" data-system="%s" aria-pressed="%s"><b>%s</b><small>%s</small></button>'
            % (" is-active" if active else "", key, "true" if active else "false", _escape(label), _escape(sub))
        )

    views = [("iso", "3D-обзор"), ("top", "Сверху"), ("front", "Сбоку")]
    views_html = "".join(
        '<button class="%s" type="button" data-view="%s">%s</button>' % ("is-active" if k == "iso" else "", k, label)
        for k, label in views
    )

    toggles = [
        ("particles", "wind", "Потоки воздуха"),
        ("labels", "tag", "Подписи"),
        ("walls", "layers", "Стены"),
    ]
    toggles_html = "".join(
        '<button class="is-active" type="button" data-toggle="%s" aria-pressed="true" title="%s">%s<span>%s</span></button>'
        % (key, label, icon(ic), label)
        for key, ic, label in toggles
    )

    html = head(
        "3D-конструктор вентиляции — онлайн-расчёт воздухообмена, установки и бюджета | СПБ А2",
        "Онлайн 3D-конструктор вентиляции СПБ А2: выберите тип объекта, задайте помещения и систему — получите воздухообмен, подбор установки и сечений воздуховодов, бюджет «под ключ», окупаемость рекуперации и интерактивную 3D-модель.",
        "constructor",
        extra_css=("assets/css/vent3d.css", "assets/css/constructor.css"),
        body_class="page-ctor",
    )
    html += '<a class="skip-link" href="#ctorPanel">Перейти к параметрам расчёта</a>\n'
    html += header("constructor", app=True)
    html += mobile_menu("constructor", app=True)

    html += f'''<main class="ctor" id="main">
  <div class="ctor-panel" id="ctorPanel">
    <div class="ctor-panel__scroll">

      <section class="panel-step" aria-labelledby="stepObject">
        <div class="panel-step__head"><span class="step-num">01</span><h2 id="stepObject">Тип объекта</h2></div>
        <div class="object-grid" role="group" aria-label="Тип объекта">
          {"".join(object_btns)}
        </div>
        <p class="panel-hint" id="objectHint">Жилое помещение: приток в жилые комнаты, вытяжка из кухни, санузла и гардеробной.</p>
      </section>

      <section class="panel-step" aria-labelledby="stepRooms">
        <div class="panel-step__head"><span class="step-num">02</span><h2 id="stepRooms">Помещения</h2><span class="panel-meta">до 24 помещений</span></div>
        <div class="rooms" id="roomsBox"></div>
        <div class="rooms-foot">
          <button class="btn-add" type="button" id="addRoom">{icon("plus")}<span>Добавить помещение</span></button>
          <label class="height-field" for="ctorHeight"><span>Высота потолка</span><span class="num-input"><input id="ctorHeight" type="text" inputmode="decimal" value="2,8" autocomplete="off" aria-label="Высота потолка, м"><span>м</span></span></label>
        </div>
      </section>

      <section class="panel-step" aria-labelledby="stepSystem">
        <div class="panel-step__head"><span class="step-num">03</span><h2 id="stepSystem">Система вентиляции</h2></div>
        <div class="system-grid" role="group" aria-label="Тип системы вентиляции">
          {"".join(system_btns)}
        </div>
        <div class="speed-row">
          <label for="ctorSpeed">Скорость в магистрали</label>
          <input id="ctorSpeed" type="range" min="3" max="6" step="0.5" value="4.5" aria-label="Скорость воздуха в магистральном воздуховоде, м/с">
          <output id="speedOut" for="ctorSpeed">4,5 м/с</output>
        </div>
      </section>

      <section class="panel-step" aria-labelledby="stepResult" id="result">
        <div class="panel-step__head"><span class="step-num step-num--accent">04</span><h2 id="stepResult">Результат расчёта</h2><button class="reset-link" type="button" data-reset>Сбросить</button></div>

        <div class="totals">
          <div class="total-card total-card--supply"><small><i></i>Приток</small><b><span data-total-supply>—</span><em>м³/ч</em></b></div>
          <div class="total-card total-card--exhaust"><small><i></i>Вытяжка</small><b><span data-total-exhaust>—</span><em>м³/ч</em></b></div>
        </div>
        <div class="balance" id="balanceBox" role="status" aria-live="polite"></div>

        <div class="unit-card">
          <div class="unit-card__top">
            <div><small>Рекомендуемая установка</small><b class="unit-card__name" data-unit-name>—</b></div>
            <span class="unit-card__tag" data-unit-tag>—</span>
          </div>
          <div class="unit-card__specs" data-unit-specs></div>
        </div>

        <div class="eco-card" id="ecoCard"></div>

        <div class="cost-card">
          <small>Ориентировочный бюджет «под ключ»</small>
          <b data-cost>—</b>
          <span data-cost-range></span>
          <span data-cost-note></span>
        </div>

        <div class="table-wrap">
          <table class="result-table">
            <thead><tr><th>Помещение</th><th>Приток</th><th>Вытяжка</th><th>Воздуховод</th></tr></thead>
            <tbody id="resultTableBody"></tbody>
          </table>
        </div>

        <div class="result-actions">
          <button class="btn btn--primary" type="button" data-open-modal>Отправить расчёт инженеру {icon("send")}</button>
          <button class="btn btn--ghost" type="button" data-print>{icon("printer")}Печать / PDF</button>
        </div>

        <p class="panel-disclaimer"><b>Расчёт предварительный.</b> Нормы воздухообмена укрупнённые, оборудование подбирается по типоразмерному ряду, бюджет — оценка «под ключ» ±15 %. Точные параметры определяются по результатам обследования объекта и в проектной документации. Оценка экономии рекуперации: ΔT 22 °C, КПД 0,8, 213 сут, загрузка 0,65, тариф 2 500 ₽/Гкал.</p>
      </section>

    </div>
  </div>

  <div class="ctor-stage">
    <div class="ctor-canvas" id="ctorCanvas"></div>
    <div class="ctor-loading" id="ctorLoading"><span class="ctor-spinner" aria-hidden="true"></span><span>Строим 3D-модель системы…</span></div>
    <div class="ctor-fallback" id="ctorFallback" hidden>
      {icon("cube")}
      <b>3D-модель недоступна</b>
      <span>Для интерактивной сцены нужен браузер с поддержкой WebGL. Расчёт, таблица помещений, печать и отправка инженеру продолжают работать.</span>
    </div>

    <div class="ctor-topbar">
      <div class="ctor-title">
        <span class="ctor-title__badge" aria-hidden="true">3D</span>
        <div><h1>3D-модель системы вентиляции</h1><small>Вращайте мышью · колесо — масштаб · правая кнопка — сдвиг</small></div>
      </div>
      <div class="ctor-views" role="group" aria-label="Ракурс камеры">{views_html}</div>
    </div>

    <div class="ctor-toggles" role="group" aria-label="Слои 3D-модели">{toggles_html}</div>

    <div class="ctor-legend" aria-hidden="true">
      <span class="leg-supply"><i></i>Приток</span>
      <span class="leg-exhaust"><i></i>Вытяжка</span>
      <span class="leg-both"><i></i>Приток + вытяжка</span>
      <span class="leg-none"><i></i>Переток</span>
    </div>

    <div class="ctor-hint" id="ctorHint">Нажмите на помещение в 3D-модели, чтобы выделить его в расчёте</div>
    <div class="ctor-mobile-summary" data-mobile-summary></div>
    <div class="v3d-tip" id="v3dTip" hidden></div>
  </div>
</main>

<div id="printSheet"></div>

<div class="modal" id="ctorModal" role="dialog" aria-modal="true" aria-labelledby="ctorModalTitle">
  <div class="modal__dialog">
    <div class="modal__form-wrap">
      <button class="modal__close" type="button" data-modal-close aria-label="Закрыть окно">{icon("close")}</button>
      <div class="modal__head">
        <h3 id="ctorModalTitle">Отправить расчёт инженеру</h3>
        <p>Оставьте контакты — инженер бюро проверит расчёт по вашему объекту, уточнит исходные данные и подготовит коммерческое предложение. Выезд на объект в Санкт-Петербурге бесплатный.</p>
      </div>
      <div class="modal__summary modal__summary--ctor">
        <div><small>Объект</small><b data-modal-object>—</b></div>
        <div><small>Воздухообмен</small><b data-modal-flow>—</b></div>
        <div><small>Установка</small><b data-modal-unit>—</b></div>
        <div><small>Ориентировочный бюджет</small><b data-modal-cost>—</b></div>
      </div>
      <form id="ctorForm" novalidate>
        <div class="form-grid">
          <div class="form-field">
            <label for="ctorName">Ваше имя <span>*</span></label>
            <input id="ctorName" name="name" type="text" required minlength="2" placeholder="Иван" autocomplete="name">
            <span class="form-field__error">Укажите имя — не короче 2 символов</span>
          </div>
          <div class="form-field">
            <label for="ctorPhone">Телефон <span>*</span></label>
            <input id="ctorPhone" name="phone" type="tel" required placeholder="+7 (___) ___-__-__" autocomplete="tel">
            <span class="form-field__error">Укажите телефон — не менее 10 цифр</span>
          </div>
          <div class="form-field form-field--full">
            <label for="ctorEmail">E-mail</label>
            <input id="ctorEmail" name="email" type="email" placeholder="name@example.ru" autocomplete="email">
            <span class="form-field__error">Проверьте адрес электронной почты</span>
          </div>
          <div class="form-field form-field--full">
            <label for="ctorComment">Комментарий</label>
            <textarea id="ctorComment" name="comment" placeholder="Адрес объекта, пожелания, сроки…"></textarea>
          </div>
        </div>
        <label class="form-consent">
          <input id="ctorConsent" type="checkbox" name="consent" required>
          <span class="form-consent__box" aria-hidden="true"></span>
          <span>Согласен на обработку персональных данных для ответа на заявку <span aria-hidden="true">*</span></span>
        </label>
        <div class="form-foot">
          <button class="btn btn--primary btn--lg" type="submit">Отправить расчёт {icon("arrow", "icon-arrow")}</button>
          <small>Откроется почтовый клиент с готовым письмом на info@spba2.ru — останется нажать «Отправить». Текст расчёта также сохранится, его можно скопировать.</small>
        </div>
        <div class="form-status" id="ctorFormStatus" role="status" aria-live="polite"></div>
      </form>
    </div>
    <div class="modal__done">
      <div class="modal__done-title"><span aria-hidden="true">{icon("check-circle")}</span>Расчёт готов к отправке</div>
      <p class="modal__done-note">Мы открыли почтовый клиент с готовым письмом на info@spba2.ru. Если окно не появилось — скопируйте текст расчёта и отправьте его нам или откройте письмо ещё раз.</p>
      <pre class="modal__done-text" id="ctorDoneText"></pre>
      <div class="modal__done-actions">
        <button class="btn btn--primary btn--sm" type="button" data-modal-copy>{icon("copy")}Скопировать текст</button>
        <button class="btn btn--ghost btn--sm" type="button" data-modal-reopen>{icon("send")}Открыть письмо ещё раз</button>
        <button class="btn btn--ghost btn--sm" type="button" data-modal-close>Закрыть</button>
      </div>
      <p class="modal__done-note">Или свяжитесь с нами напрямую: <a href="mailto:info@spba2.ru">info@spba2.ru</a> · <a href="tel:+78122431751">+7 (812) 243-17-51</a></p>
    </div>
  </div>
</div>
'''
    html += scripts("constructor")
    html += '</body>\n</html>\n'
    return html
