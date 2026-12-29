

# ---------------------------------------------------------------------------
# Точка входа: сборка всех страниц
# ---------------------------------------------------------------------------
PAGES = [
    ("index.html", build_index),
    ("constructor.html", build_constructor),
    ("services.html", build_services),
    ("projects.html", build_projects),
    ("about.html", build_about),
    ("contacts.html", build_contacts),
]


def main():
    for filename, builder in PAGES:
        html = builder()
        path = os.path.join(ROOT, filename)
        with io.open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(html)
        print("%-18s %7d bytes" % (filename, len(html.encode("utf-8"))))


if __name__ == "__main__":
    main()
