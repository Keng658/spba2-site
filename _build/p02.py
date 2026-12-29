

# ---------------------------------------------------------------------------
# Общие части страниц
# ---------------------------------------------------------------------------
def logo(href="index.html", aria="СПБ А2 — на главную"):
    return (
        '<a class="logo" href="%s" aria-label="%s">'
        '<span class="logo-mark" aria-hidden="true">А2</span>'
        '<span class="logo-text"><strong>СПБ А2</strong><em>строительно-проектное бюро</em></span>'
        "</a>" % (href, aria)
    )


def head(title, desc, active, extra_css=(), body_class="", body_id="top"):
    css = ['<link rel="stylesheet" href="assets/css/fonts.css">', '<link rel="stylesheet" href="assets/css/main.css">']
    for href in extra_css:
        css.append('<link rel="stylesheet" href="%s">' % href)
    return (
        "<!DOCTYPE html>\n"
        '<html lang="ru">\n'
        "<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        "<title>%s</title>\n"
        '<meta name="description" content="%s">\n'
        '<meta name="theme-color" content="#070c16">\n'
        '<meta property="og:type" content="website">\n'
        '<meta property="og:locale" content="ru_RU">\n'
        '<meta property="og:site_name" content="СПБ А2">\n'
        '<meta property="og:title" content="%s">\n'
        '<meta property="og:description" content="%s">\n'
        '<meta property="og:image" content="assets/img/projects/p4.jpg">\n'
        '<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">\n'
        "%s\n"
        "<noscript><style>[data-reveal]{opacity:1!important;transform:none!important}</style></noscript>\n"
        "</head>\n"
        '<body class="%s" id="%s">\n'
        % (_escape(title), _escape(desc), _escape(title), _escape(desc), "\n".join(css), body_class, body_id)
    )


def header(active, app=False):
    links = []
    for href, label, key in NAV:
        dot = '<span class="nav-dot"></span>' if key == "constructor" else ""
        if key == active:
            links.append('<a class="is-active" href="%s" aria-current="page">%s%s</a>' % (href, dot, label))
        else:
            links.append('<a href="%s">%s%s</a>' % (href, dot, label))
    cls = "site-header site-header--app" if app else "site-header"
    cta_href = "index.html#contact" if app else "contacts.html#contact"
    return (
        '<header class="%s">\n'
        '  <div class="container header-inner">\n'
        "    %s\n"
        '    <nav class="main-nav" aria-label="Основная навигация">%s</nav>\n'
        '    <div class="header-actions">\n'
        '      <a class="header-phone" href="%s">%s</a>\n'
        '      <a class="btn btn--primary btn--sm header-cta" href="%s">Оставить заявку</a>\n'
        '      <button class="burger" type="button" data-burger aria-label="Открыть меню" aria-expanded="false" aria-controls="mobileMenu"><span></span><span></span><span></span></button>\n'
        "    </div>\n"
        "  </div>\n"
        "</header>\n" % (cls, logo(), "".join(links), PHONE_HREF, PHONE, cta_href)
    )


def mobile_menu(active="", app=False):
    items = []
    for i, (href, label, key) in enumerate(NAV):
        cur = ' aria-current="page"' if key == active else ""
        items.append('<a href="%s"%s>%s<span>%02d</span></a>' % (href, cur, label, i + 1))
    cta = "index.html#contact" if app else "contacts.html#contact"
    return (
        '<div class="mobile-menu" id="mobileMenu" aria-label="Мобильное меню">\n'
        '  <nav class="mobile-menu__nav">%s</nav>\n'
        '  <div class="mobile-menu__foot">\n'
        '    <a href="%s">%s</a>\n'
        '    <a href="mailto:%s">%s</a>\n'
        '    <a class="btn btn--primary btn--lg" href="%s">Оставить заявку</a>\n'
        "  </div>\n"
        "</div>\n" % ("".join(items), PHONE_HREF, PHONE, EMAIL, EMAIL, cta)
    )
