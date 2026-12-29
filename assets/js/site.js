/* СПБ А2 — общие интерактивные элементы сайта */
(function () {
  'use strict';

  var COMPANY_EMAIL = 'info@spba2.ru';
  var COMPANY_PHONE = '+7 (812) 243-17-51';
  var LEAD_KEY = 'spba2_lead';

  var $ = function (sel, ctx) {
    return (ctx || document).querySelector(sel);
  };
  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Toast ---------- */
  var toastTimer = null;
  function toast(message) {
    var el = $('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-visible');
    }, 3200);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (e) {
        reject(e);
      }
    });
  }

  /* ---------- Шапка ---------- */
  function initHeader() {
    var header = $('.site-header');
    if (!header) return;
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    var burger = $('[data-burger]');
    var menu = $('#mobileMenu');
    if (burger && menu) {
      var setOpen = function (open) {
        burger.classList.toggle('is-open', open);
        menu.classList.toggle('is-open', open);
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        document.body.classList.toggle('is-locked', open);
      };
      burger.addEventListener('click', function () {
        setOpen(!menu.classList.contains('is-open'));
      });
      $$('a', menu).forEach(function (a) {
        a.addEventListener('click', function () {
          setOpen(false);
        });
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && menu.classList.contains('is-open')) setOpen(false);
      });
    }
  }

  /* ---------- Появление блоков при прокрутке ---------- */
  function initReveal() {
    var items = $$('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    items.forEach(function (el) {
      io.observe(el);
    });
  }

  /* ---------- Анимированные счётчики ---------- */
  function initCounters() {
    var items = $$('[data-count]');
    if (!items.length || !('IntersectionObserver' in window)) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          io.unobserve(el);
          var target = parseFloat(el.getAttribute('data-count'));
          var suffix = el.getAttribute('data-suffix') || '';
          var prefix = el.getAttribute('data-prefix') || '';
          if (reduce || isNaN(target)) {
            el.textContent = prefix + target + suffix;
            return;
          }
          var start = performance.now();
          var dur = 1400;
          var tick = function (now) {
            var p = Math.min(1, (now - start) / dur);
            var eased = 1 - Math.pow(1 - p, 3);
            var val = Math.round(target * eased);
            el.textContent = prefix + val + suffix;
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      },
      { threshold: 0.4 }
    );
    items.forEach(function (el) {
      io.observe(el);
    });
  }

  /* ---------- FAQ: открыт только один вопрос ---------- */
  function initFaq() {
    var items = $$('.faq-item');
    items.forEach(function (item) {
      item.addEventListener('toggle', function () {
        if (!item.open) return;
        items.forEach(function (other) {
          if (other !== item) other.open = false;
        });
      });
    });
  }

  /* ---------- Отзывы: прокрутка стрелками ---------- */
  function initReviews() {
    var track = $('[data-reviews-track]');
    if (!track) return;
    var prev = $('[data-reviews-prev]');
    var next = $('[data-reviews-next]');
    var step = function () {
      var card = $('.review-card', track);
      return card ? card.getBoundingClientRect().width + 20 : 360;
    };
    var update = function () {
      var max = track.scrollWidth - track.clientWidth - 4;
      if (prev) prev.disabled = track.scrollLeft <= 4;
      if (next) next.disabled = track.scrollLeft >= max;
    };
    if (prev)
      prev.addEventListener('click', function () {
        track.scrollBy({ left: -step(), behavior: 'smooth' });
      });
    if (next)
      next.addEventListener('click', function () {
        track.scrollBy({ left: step(), behavior: 'smooth' });
      });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- Фильтр проектов ---------- */
  function initFilters() {
    var bar = $('[data-filter-bar]');
    if (!bar) return;
    var chips = $$('[data-filter]', bar);
    var cards = $$('[data-cat]');
    var count = $('[data-projects-count]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var value = chip.getAttribute('data-filter');
        chips.forEach(function (c) {
          var active = c === chip;
          c.classList.toggle('is-active', active);
          c.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        var shown = 0;
        cards.forEach(function (card) {
          var cats = (card.getAttribute('data-cat') || '').split(' ');
          var show = value === 'all' || cats.indexOf(value) !== -1;
          card.classList.toggle('is-hidden', !show);
          if (show) shown++;
        });
        if (count) count.textContent = shown;
      });
    });
  }

  /* ---------- Оглавление страницы услуг ---------- */
  function initToc() {
    var toc = $('[data-toc]');
    if (!toc || !('IntersectionObserver' in window)) return;
    var links = $$('a[href^="#"]', toc);
    var map = {};
    links.forEach(function (link) {
      var id = link.getAttribute('href').slice(1);
      var section = document.getElementById(id);
      if (section) map[id] = link;
    });
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (l) {
            l.classList.remove('is-active');
          });
          var link = map[entry.target.id];
          if (link) link.classList.add('is-active');
        });
      },
      { rootMargin: '-30% 0px -60% 0px', threshold: 0 }
    );
    Object.keys(map).forEach(function (id) {
      io.observe(document.getElementById(id));
    });
  }

  /* ---------- Формы заявок ---------- */
  function digitsCount(str) {
    return String(str).replace(/\D/g, '').length;
  }

  function buildMailto(subject, body) {
    return 'mailto:' + COMPANY_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function validateField(field) {
    var wrap = field.closest('.form-field') || field.closest('.form-consent');
    var value = field.type === 'checkbox' ? field.checked : field.value.trim();
    var ok = true;
    if (field.hasAttribute('required')) {
      if (field.type === 'checkbox') ok = !!value;
      else ok = String(value).length > 0;
    }
    if (ok && field.name === 'name') ok = String(value).length >= 2;
    if (ok && field.name === 'phone') ok = digitsCount(value) >= 10;
    if (ok && field.name === 'email' && String(value).length > 0) ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value));
    if (wrap) wrap.classList.toggle('has-error', !ok);
    return ok;
  }

  function initLeadForms() {
    $$('[data-lead-form]').forEach(function (form) {
      var fields = $$('input[name], select[name], textarea[name]', form);
      fields.forEach(function (field) {
        field.addEventListener('input', function () {
          var wrap = field.closest('.form-field') || field.closest('.form-consent');
          if (wrap && wrap.classList.contains('has-error')) validateField(field);
        });
        field.addEventListener('change', function () {
          var wrap = field.closest('.form-field') || field.closest('.form-consent');
          if (wrap && wrap.classList.contains('has-error')) validateField(field);
        });
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var firstBad = null;
        fields.forEach(function (field) {
          if (field.type === 'hidden' || field.disabled) return;
          if (!validateField(field) && !firstBad) firstBad = field;
        });
        var statusEl = $('[data-form-status]', form.parentNode) || $('[data-form-status]', form);
        if (firstBad) {
          if (statusEl) {
            statusEl.className = 'form-status form-status--error is-visible';
            statusEl.textContent = 'Проверьте выделенные поля: имя — не короче 2 символов, телефон — не менее 10 цифр, согласие обязательно.';
          }
          firstBad.focus({ preventScroll: false });
          return;
        }
        if (statusEl) statusEl.className = 'form-status';

        var data = {};
        fields.forEach(function (field) {
          if (field.type === 'checkbox') data[field.name] = field.checked ? 'да' : 'нет';
          else if (field.name) data[field.name] = field.value.trim();
        });

        var subject = form.getAttribute('data-subject') || 'Заявка с сайта';
        var lines = [];
        lines.push('Заявка с сайта spba2.ru');
        lines.push('------------------------------');
        if (data.name) lines.push('Имя: ' + data.name);
        if (data.phone) lines.push('Телефон: ' + data.phone);
        if (data.email) lines.push('E-mail: ' + data.email);
        if (data.object) lines.push('Тип объекта: ' + data.object);
        if (data.source) lines.push('Источник: ' + data.source);
        if (data.message) {
          lines.push('');
          lines.push('Сообщение:');
          lines.push(data.message);
        }
        var body = lines.join('\n');

        var doneBox = $('[data-form-done]', form.parentNode);
        var doneText = $('[data-done-text]', form.parentNode);
        var submitBtn = $('button[type="submit"]', form);

        var finish = function (note) {
          if (doneBox) {
            form.parentNode.classList.add('is-done');
            if (doneText) doneText.textContent = body;
            var noteEl = $('[data-done-note]', doneBox);
            if (noteEl && note) noteEl.textContent = note;
            doneBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          if (statusEl) {
            statusEl.className = 'form-status form-status--ok is-visible';
            statusEl.textContent = note || 'Заявка сформирована.';
          }
        };

        var endpoint = form.getAttribute('data-endpoint');
        if (endpoint) {
          if (submitBtn) submitBtn.disabled = true;
          fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(data)
          })
            .then(function (r) {
              if (!r.ok) throw new Error('bad status');
              finish('Спасибо! Заявка отправлена — мы свяжемся с вами в ближайшее время.');
            })
            .catch(function () {
              if (statusEl) {
                statusEl.className = 'form-status form-status--error is-visible';
                statusEl.textContent = 'Не удалось отправить заявку. Позвоните нам: ' + COMPANY_PHONE + ' или напишите на ' + COMPANY_EMAIL + '.';
              }
            })
            .finally(function () {
              if (submitBtn) submitBtn.disabled = false;
            });
          return;
        }

        // Без backend: открываем почтовый клиент с готовым письмом
        try {
          localStorage.setItem(
            LEAD_KEY,
            JSON.stringify({ message: body, source: 'form', createdAt: Date.now() })
          );
        } catch (err) {
          /* localStorage может быть недоступен */
        }
        var mailto = buildMailto(subject, body);
        var win = window.open(mailto, '_blank');
        if (!win) window.location.href = mailto;
        finish('Мы открыли ваш почтовый клиент с готовым письмом на ' + COMPANY_EMAIL + '. Осталось нажать «Отправить». Если письмо не открылось — скопируйте заявку и отправьте её нам или позвоните.');
      });
    });

    // Кнопки «Скопировать» в блоке благодарности
    $$('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sel = btn.getAttribute('data-copy-target');
        var target = $(sel);
        if (!target) return;
        copyText(target.textContent)
          .then(function () {
            toast('Текст заявки скопирован');
          })
          .catch(function () {
            toast('Не удалось скопировать — выделите текст вручную');
          });
      });
    });

    // Повторное открытие письма
    $$('[data-reopen-mail]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var form = btn.closest('.lead-form') || btn.closest('.modal__dialog');
        var text = $('[data-done-text]', btn.closest('.lead-form') || btn.closest('.modal__dialog'));
        if (!text) return;
        var subject = $('form[data-subject]', form || document) ? $('form[data-subject]', form || document).getAttribute('data-subject') : 'Заявка с сайта';
        var win = window.open(buildMailto(subject, text.textContent), '_blank');
        if (!win) window.location.href = buildMailto(subject, text.textContent);
      });
    });
  }

  /* ---------- Кнопки «Хочу так же» ---------- */
  function initProjectLikes() {
    $$('[data-like-project]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var name = btn.getAttribute('data-like-project');
        var textarea = $('#lead-message');
        var objectSelect = $('#lead-object');
        if (textarea) {
          var sentence = 'Хочу похожий проект: ' + name + '.';
          if (textarea.value.indexOf(sentence) === -1) {
            textarea.value = sentence + (textarea.value ? '\n' + textarea.value : '');
          }
          var wrap = textarea.closest('.form-field');
          if (wrap) wrap.classList.remove('has-error');
        }
        if (objectSelect) {
          var map = [
            ['пиццерия', 'cafe'], ['сидрерия', 'cafe'], ['клиника', 'medical'], ['студия', 'gym'],
            ['цех', 'production'], ['квартира', 'apartment']
          ];
          var lower = name.toLowerCase();
          for (var i = 0; i < map.length; i++) {
            if (lower.indexOf(map[i][0]) !== -1) {
              objectSelect.value = map[i][1];
              break;
            }
          }
        }
        var form = textarea ? textarea.closest('.lead-form') : null;
        if (form && form.classList.contains('is-done')) {
          form.classList.remove('is-done');
        }
        var target = $('#contact') || $('#lead-form');
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setTimeout(function () {
            if (textarea) textarea.focus({ preventScroll: true });
          }, 650);
        }
      });
    });
  }

  /* ---------- Черновик заявки из 3D-конструктора ---------- */
  function initLeadDraft() {
    var params = new URLSearchParams(window.location.search);
    var textarea = $('#lead-message');
    if (!textarea) return;
    var fromCtor = params.get('lead') === 'constructor';
    var draft = null;
    try {
      var raw = localStorage.getItem(LEAD_KEY);
      if (raw) draft = JSON.parse(raw);
    } catch (err) {
      draft = null;
    }
    if (fromCtor && draft && draft.message) {
      textarea.value = draft.message;
      var objectSelect = $('#lead-object');
      if (objectSelect && draft.object) objectSelect.value = draft.object;
      var statusEl = $('[data-form-status]');
      if (statusEl) {
        statusEl.className = 'form-status form-status--info is-visible';
        statusEl.textContent = 'Черновик заявки из 3D-конструктора уже подставлен в форму. Проверьте данные и отправьте заявку.';
      }
      var source = $('input[name="source"]', textarea.form);
      if (source) source.value = '3D-конструктор';
      try {
        params.delete('lead');
        var qs = params.toString();
        history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + '#contact');
      } catch (err2) {
        /* ignore */
      }
      setTimeout(function () {
        $('#contact').scrollIntoView({ behavior: 'auto', block: 'start' });
      }, 60);
    }
  }

  /* ---------- Инициализация ---------- */
  function init() {
    initHeader();
    initReveal();
    initCounters();
    initFaq();
    initReviews();
    initFilters();
    initToc();
    initLeadForms();
    initProjectLikes();
    initLeadDraft();
    var yearEls = $$('[data-year]');
    yearEls.forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // Небольшой публичный API для страницы конструктора
  window.SPBA = { toast: toast, copyText: copyText, escapeHtml: escapeHtml, email: COMPANY_EMAIL, phone: COMPANY_PHONE, leadKey: LEAD_KEY };
})();
