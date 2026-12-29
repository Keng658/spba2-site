/* ==========================================================================
   3D-конструктор вентиляции СПБ А2
   Расчёт воздухообмена, подбор установки, сечений, бюджета и окупаемости.
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, ctx) {
    return (ctx || document).querySelector(sel);
  };
  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };

  var STORAGE_KEY = 'spba2_ctor_v1';
  var MARGIN = 1.1; // запас 10 % на неучтённые подсосы и раздачу

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function round1(n) {
    return Math.round(n * 10) / 10;
  }
  function formatNumber(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  }
  function formatMoney(n) {
    return formatNumber(Math.round((Number(n) || 0) / 1000) * 1000) + '\u00A0₽';
  }
  function formatArea(n) {
    return String(round1(Number(n) || 0)).replace('.', ',') + '\u00A0м²';
  }
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ======================================================================
     Справочники
     ====================================================================== */

  function P(id, short, role, mode, norm) {
    return { id: id, short: short, role: role, mode: mode, norm: norm };
  }

  // role: supply — только приток, exhaust — только вытяжка, both — приток и вытяжка, none — переток
  // mode: m2 — м³/ч на м², ach — кратность об/ч, m3h — фиксированный расход м³/ч
  var PURPOSES = {
    apartment: [
      P('living', 'Жилая комната', 'supply', 'm2', 3),
      P('bedroom', 'Спальня', 'supply', 'm2', 3),
      P('kitchen', 'Кухня', 'exhaust', 'm3h', 60),
      P('bath', 'Санузел', 'exhaust', 'm3h', 25),
      P('wardrobe', 'Гардеробная', 'exhaust', 'ach', 1),
      P('hall', 'Прихожая / коридор', 'none', 'ach', 0)
    ],
    office: [
      P('office', 'Офис / open space', 'both', 'ach', 3),
      P('meeting', 'Переговорная', 'both', 'ach', 3),
      P('cabinet', 'Кабинет руководителя', 'both', 'ach', 3),
      P('hall', 'Холл / ресепшн', 'none', 'ach', 0),
      P('stock', 'Кладовая', 'both', 'ach', 1.5),
      P('bath', 'Санузел', 'exhaust', 'ach', 8)
    ],
    cafe: [
      P('hall', 'Зал кафе', 'both', 'ach', 3),
      P('hot', 'Горячий цех', 'both', 'ach', 12),
      P('cold', 'Холодный цех', 'both', 'ach', 6),
      P('wash', 'Моечная', 'both', 'ach', 6),
      P('stock', 'Склад', 'both', 'ach', 1.5),
      P('bath', 'Санузел', 'exhaust', 'ach', 8)
    ],
    shop: [
      P('hall', 'Торговый зал', 'both', 'ach', 2),
      P('stock', 'Склад', 'both', 'ach', 1.5),
      P('office', 'Офис / касса', 'both', 'ach', 3),
      P('bath', 'Санузел', 'exhaust', 'ach', 8)
    ],
    production: [
      P('shop', 'Производственный цех', 'both', 'ach', 4),
      P('stock', 'Склад', 'both', 'ach', 1.5),
      P('office', 'Офис / бытовые', 'both', 'ach', 3),
      P('locker', 'Раздевалка', 'both', 'ach', 4),
      P('bath', 'Санузел', 'exhaust', 'ach', 8)
    ],
    medical: [
      P('cab', 'Кабинет врача', 'both', 'ach', 6),
      P('proc', 'Процедурный кабинет', 'both', 'ach', 6),
      P('ster', 'Стерилизационная', 'both', 'ach', 6),
      P('hall', 'Холл ожидания', 'none', 'ach', 0),
      P('bath', 'Санузел', 'exhaust', 'ach', 8)
    ],
    gym: [
      P('hall', 'Тренажёрный зал', 'both', 'ach', 4),
      P('group', 'Зал групповых занятий', 'both', 'ach', 4),
      P('locker', 'Раздевалка / душевые', 'both', 'ach', 4),
      P('recep', 'Ресепшн', 'both', 'ach', 3),
      P('bath', 'Санузел', 'exhaust', 'ach', 8)
    ]
  };

  var ROLE_LABEL = { supply: 'приток', exhaust: 'вытяжка', both: 'приток + вытяжка', none: 'переток' };

  function purposeLabel(p) {
    if (p.role === 'none') return 'переток';
    if (p.mode === 'm2') return p.norm + ' м³/ч на м²';
    if (p.mode === 'm3h') return p.norm + ' м³/ч';
    return p.norm + ' об/ч';
  }

  function findPurpose(objectKey, purposeId) {
    var list = PURPOSES[objectKey] || PURPOSES.apartment;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === purposeId) return list[i];
    }
    return list[0];
  }

  function room(name, p, area) {
    return { name: name, p: p, area: area };
  }

  var PRESETS = {
    apartment: {
      label: 'Квартира',
      hint: 'Жилое помещение: приток в жилые комнаты, вытяжка из кухни, санузла и гардеробной.',
      height: 2.8,
      rooms: [
        room('Гостиная', 'living', 24),
        room('Спальня', 'living', 16),
        room('Кухня', 'kitchen', 12),
        room('Санузел', 'bath', 6),
        room('Гардеробная', 'wardrobe', 5),
        room('Прихожая', 'hall', 10)
      ]
    },
    office: {
      label: 'Офис',
      hint: 'Административные и офисные помещения: 3-кратный воздухообмен, санузел — отдельная вытяжка.',
      height: 3.2,
      rooms: [
        room('Open space', 'office', 120),
        room('Переговорная', 'meeting', 28),
        room('Кабинет', 'cabinet', 22),
        room('Холл', 'hall', 30),
        room('Кладовая', 'stock', 6),
        room('Санузел', 'bath', 8)
      ]
    },
    cafe: {
      label: 'Кафе / ресторан',
      hint: 'Горячий цех — 12 об/ч, холодный цех и моечная — 6 об/ч, зал — 3 об/ч.',
      height: 3.2,
      rooms: [
        room('Зал кафе', 'hall', 140),
        room('Горячий цех', 'hot', 28),
        room('Холодный цех', 'cold', 18),
        room('Моечная', 'wash', 8),
        room('Склад', 'stock', 12),
        room('Санузел', 'bath', 6)
      ]
    },
    shop: {
      label: 'Магазин',
      hint: 'Торговый зал — 2 об/ч, склад — 1,5 об/ч, санузел — 8 об/ч.',
      height: 3.4,
      rooms: [
        room('Торговый зал', 'hall', 180),
        room('Склад', 'stock', 24),
        room('Офис / касса', 'office', 14),
        room('Санузел', 'bath', 6)
      ]
    },
    production: {
      label: 'Производство',
      hint: 'Производственный цех — 4 об/ч, склады — 1,5 об/ч, бытовые помещения — 3–4 об/ч.',
      height: 4.5,
      rooms: [
        room('Производственный цех', 'shop', 420),
        room('Склад', 'stock', 90),
        room('Офис / бытовые', 'office', 40),
        room('Раздевалка', 'locker', 24),
        room('Санузел', 'bath', 10)
      ]
    },
    medical: {
      label: 'Клиника',
      hint: 'Кабинеты и процедурные — 6 об/ч, санузел — 8 об/ч, холл — переток.',
      height: 3.0,
      rooms: [
        room('Кабинет врача', 'cab', 22),
        room('Процедурный кабинет', 'proc', 20),
        room('Стерилизационная', 'ster', 9),
        room('Холл ожидания', 'hall', 32),
        room('Санузел', 'bath', 5)
      ]
    },
    gym: {
      label: 'Фитнес-клуб',
      hint: 'Залы и раздевалки — 4 об/ч, ресепшн — 3 об/ч, санузел — 8 об/ч.',
      height: 3.6,
      rooms: [
        room('Тренажёрный зал', 'hall', 220),
        room('Зал групповых занятий', 'group', 60),
        room('Раздевалка / душевые', 'locker', 36),
        room('Ресепшн', 'recep', 18),
        room('Санузел', 'bath', 10)
      ]
    }
  };

  var OBJECT_ORDER = ['apartment', 'office', 'cafe', 'shop', 'production', 'medical', 'gym'];

  var SYSTEMS = {
    recovery: { name: 'Приточно-вытяжная с рекуперацией', short: 'ПВУ с рекуперацией', hasSupply: true, hasExhaust: true, recovery: 80, factor: 1.0, prefix: 'ПВУ' },
    pv: { name: 'Приточно-вытяжная без рекуперации', short: 'ПВУ без рекуперации', hasSupply: true, hasExhaust: true, recovery: 0, factor: 0.82, prefix: 'ПВУ' },
    supply: { name: 'Только приточная', short: 'Приточная', hasSupply: true, hasExhaust: false, recovery: 0, factor: 0.72, prefix: 'ПУ' },
    exhaust: { name: 'Только вытяжная', short: 'Вытяжная', hasSupply: false, hasExhaust: true, recovery: 0, factor: 0.62, prefix: 'ВУ' }
  };

  // Типоразмерный ряд приточных установок, м³/ч
  var UNIT_SIZES = [150, 250, 350, 500, 700, 1000, 1500, 2000, 3000, 4000, 5000, 6500, 8000, 10000, 12000];
  // Ориентировочная стоимость установки с автоматикой, ₽ (без монтажа)
  var UNIT_PRICES = [120000, 150000, 185000, 230000, 290000, 380000, 500000, 620000, 830000, 1050000, 1300000, 1650000, 2000000, 2400000, 2800000];

  // Стандартный ряд круглых воздуховодов, мм
  var ROUND_DUCTS = [100, 125, 160, 200, 250, 315, 355, 400, 450, 500, 560, 630, 710, 800, 900, 1000, 1120, 1250, 1400, 1600];

  function roundDuctMm(flow, velocity) {
    if (!(flow > 0)) return 0;
    var area = flow / 3600 / Math.max(1, velocity);
    var d = Math.sqrt((4 * area) / Math.PI) * 1000;
    for (var i = 0; i < ROUND_DUCTS.length; i++) {
      if (ROUND_DUCTS[i] >= d - 0.01) return ROUND_DUCTS[i];
    }
    return Math.ceil(d / 50) * 50;
  }

  /* ======================================================================
     Расчёт
     ====================================================================== */
  function defaultState(objectKey) {
    var key = PRESETS[objectKey] ? objectKey : 'apartment';
    return {
      object: key,
      height: PRESETS[key].height,
      system: 'recovery',
      velocity: 4.5,
      rooms: [],
      options: { particles: true, labels: true, walls: true },
      view: 'iso',
      selected: null
    };
  }

  function roomsFromPreset(key) {
    return PRESETS[key].rooms.map(function (r) {
      return { name: r.name, p: r.p, area: r.area };
    });
  }

  function calculate(state) {
    var sys = SYSTEMS[state.system] || SYSTEMS.recovery;
    var height = clamp(Number(state.height) || 3, 2.2, 8);
    var velocity = clamp(Number(state.velocity) || 4.5, 3, 6);
    var branchV = clamp(round1(velocity * 0.68), 2.2, 4.2);

    var rows = [];
    var sumS = 0;
    var sumE = 0;
    var totalArea = 0;
    var totalVolume = 0;

    for (var i = 0; i < state.rooms.length; i++) {
      var r = state.rooms[i];
      var p = findPurpose(state.object, r.p);
      var area = clamp(Number(r.area) || 0, 0, 100000);
      var volume = area * height;
      var qRaw = 0;
      if (area > 0 && p.role !== 'none') {
        if (p.mode === 'm2') qRaw = p.norm * area;
        else if (p.mode === 'm3h') qRaw = p.norm;
        else qRaw = p.norm * volume;
      }
      var allowS = sys.hasSupply && (p.role === 'supply' || p.role === 'both');
      var allowE = sys.hasExhaust && (p.role === 'exhaust' || p.role === 'both');
      var fs = allowS ? Math.round(qRaw * MARGIN) : 0;
      var fe = allowE ? Math.round(qRaw * MARGIN) : 0;
      if (qRaw <= 0) {
        fs = 0;
        fe = 0;
      }
      sumS += fs;
      sumE += fe;
      totalArea += area;
      totalVolume += volume;
      rows.push({
        id: 'r' + i + '_' + (r.uid || i),
        index: i,
        name: (r.name || 'Помещение').trim() || 'Помещение',
        purposeId: p.id,
        purposeLabel: p.short,
        normLabel: purposeLabel(p),
        role: p.role,
        area: area,
        height: height,
        volume: volume,
        qRaw: qRaw,
        supply: fs,
        exhaust: fe,
        ductS: fs > 0 ? roundDuctMm(fs, branchV) : 0,
        ductE: fe > 0 ? roundDuctMm(fe, branchV) : 0,
        airRate: volume > 0 && fs + fe > 0 ? round1(Math.max(fs, fe) / volume) : 0
      });
    }

    var maxFlow = Math.max(sumS, sumE);
    var balance = sumS - sumE;
    var imbalancePct = maxFlow > 0 ? (Math.abs(balance) / maxFlow) * 100 : 0;
    var designFlow = Math.max(sumS, sumE);

    // подбор установки
    var unit = null;
    if (designFlow > 0) {
      var idx = UNIT_SIZES.length - 1;
      for (var u = 0; u < UNIT_SIZES.length; u++) {
        if (UNIT_SIZES[u] >= designFlow - 0.5) {
          idx = u;
          break;
        }
      }
      var size = UNIT_SIZES[idx];
      var multiple = designFlow > UNIT_SIZES[UNIT_SIZES.length - 1] ? Math.ceil(designFlow / UNIT_SIZES[UNIT_SIZES.length - 1]) : 1;
      unit = {
        idx: idx,
        size: size,
        multiple: multiple,
        flow: designFlow,
        load: Math.round((designFlow / (size * multiple)) * 100),
        recovery: sys.hasSupply && sys.hasExhaust ? sys.recovery : 0,
        name: sys.prefix + '-' + size + (multiple > 1 ? ' ×' + multiple : ''),
        price: UNIT_PRICES[idx] * multiple
      };
    }

    var mainS = sumS > 0 ? roundDuctMm(sumS, velocity) : 0;
    var mainE = sumE > 0 ? roundDuctMm(sumE, velocity) : 0;

    var calc = {
      state: state,
      sys: sys,
      height: height,
      velocity: velocity,
      branchV: branchV,
      rows: rows,
      sumS: sumS,
      sumE: sumE,
      maxFlow: maxFlow,
      designFlow: designFlow,
      balance: balance,
      imbalancePct: Math.round(imbalancePct),
      totalArea: totalArea,
      totalVolume: totalVolume,
      unit: unit,
      mainS: mainS,
      mainE: mainE
    };

    calc.eco = calcEco(state, calc);
    calc.budget = calcBudget(state, calc, state.system);
    return calc;
  }

  /* ---------- Смета ---------- */
  function calcBudget(state, calc, systemKey) {
    var sys = SYSTEMS[systemKey] || SYSTEMS.recovery;
    var factor = sys.factor;
    var unitCost = calc.unit ? calc.unit.price * factor : 0;

    // сеть воздуховодов и монтаж: площадь + расход
    var network = calc.totalArea * 1600 + calc.designFlow * 0.6;

    // воздухораспределители: диффузоры притока и решётки вытяжки
    var equip = 0;
    for (var i = 0; i < calc.rows.length; i++) {
      var r = calc.rows[i];
      if (sys.hasSupply && r.supply > 0) equip += Math.max(1, Math.ceil(r.supply / 450)) * 9000;
      if (sys.hasExhaust && r.exhaust > 0) equip += Math.max(1, Math.ceil(r.exhaust / 450)) * 8000;
    }

    // проектирование (на сайте — от 50 000 ₽)
    var design = Math.max(50000, calc.totalArea * 450);
    // монтаж и пусконаладка
    var install = (unitCost + network + equip) * 0.14;

    // если расчёт для другой конфигурации системы — пересчитываем расходы грубо
    var total = unitCost + network + equip + design + install;
    return {
      unit: unitCost,
      network: network,
      equip: equip,
      design: design,
      install: install,
      total: Math.round(total / 1000) * 1000
    };
  }

  /* ---------- Рекуперация: экономия и окупаемость ---------- */
  function calcEco(state, calc) {
    var flowForHeat = Math.min(calc.sumS, calc.sumE);
    var dT = 22; // °C, средняя разность температур за отопительный период
    var eff = 0.8; // КПД рекуператора
    var days = 213; // продолжительность отопительного периода, сут
    var loadFactor = 0.65; // среднесезонная загрузка
    var tariff = 2500; // ₽/Гкал
    var heatKw = (flowForHeat / 3600) * 1.2 * 1.005 * dT * eff;
    var gcalPerHour = heatKw / 1163;
    var savingYear = Math.round((gcalPerHour * tariff * 24 * days * loadFactor) / 100) * 100;

    var costRec = calcBudget(state, calc, 'recovery').total;
    var costPv = calcBudget(state, calc, 'pv').total;
    var extraCapex = Math.max(0, costRec - costPv);
    var payback = savingYear > 0 ? extraCapex / savingYear : 0;

    return {
      flowForHeat: flowForHeat,
      heatKw: heatKw,
      savingYear: savingYear,
      extraCapex: extraCapex,
      payback: payback
    };
  }


  /* ======================================================================
     Интерактивная часть
     ====================================================================== */
  var ICON = {
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14 1 9-4 15-11 15-1.5 0-3-1-3-1Z"/><path d="M5 19c3-5 7-8 11-10"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v4.5M12 17.5h.01"/></svg>'
  };

  var engine = null;
  var lastCalc = null;
  var commitTimer = null;
  var saveTimer = null;
  var uidCounter = 1;
  var state = loadState();
  var roomsBox = $('#roomsBox');
  var tipEl = $('#v3dTip');

  function makeUid() {
    uidCounter += 1;
    return 'u' + uidCounter.toString(36) + Math.floor(Math.random() * 1e5).toString(36);
  }

  function cleanPurpose(objectKey, purposeId) {
    var list = PURPOSES[objectKey] || PURPOSES.apartment;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === purposeId) return purposeId;
    }
    return list[0].id;
  }

  function prepareRooms(list) {
    return list.map(function (r) {
      return {
        uid: makeUid(),
        name: String(r.name == null ? 'Помещение' : r.name).slice(0, 36),
        p: String(r.p || r.purposeId || ''),
        area: clamp(Number(r.area) || 0, 0, 100000)
      };
    });
  }

  function loadState() {
    var raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (err) {
      raw = null;
    }
    var base = defaultState(raw && PRESETS[raw.object] ? raw.object : 'apartment');
    if (!raw || typeof raw !== 'object') {
      base.rooms = prepareRooms(PRESETS[base.object].rooms);
      return base;
    }
    base.height = clamp(Number(raw.height) || PRESETS[base.object].height, 2.2, 8);
    base.system = SYSTEMS[raw.system] ? raw.system : 'recovery';
    base.velocity = clamp(Number(raw.velocity) || 4.5, 3, 6);
    base.view = raw.view === 'top' || raw.view === 'front' ? raw.view : 'iso';
    base.options = {
      particles: raw.options && raw.options.particles === false ? false : true,
      labels: raw.options && raw.options.labels === false ? false : true,
      walls: raw.options && raw.options.walls === false ? false : true
    };
    var rooms = [];
    if (Array.isArray(raw.rooms)) {
      for (var i = 0; i < raw.rooms.length && i < 24; i++) {
        var r = raw.rooms[i];
        if (!r || typeof r !== 'object') continue;
        rooms.push({
          uid: makeUid(),
          name: String(r.name == null ? '' : r.name).slice(0, 36),
          p: cleanPurpose(base.object, r.p),
          area: clamp(Number(r.area) || 0, 0, 100000)
        });
      }
    }
    base.rooms = rooms.length ? rooms : prepareRooms(PRESETS[base.object].rooms);
    base.selected = null;
    return base;
  }

  function saveState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            object: state.object,
            height: state.height,
            system: state.system,
            velocity: state.velocity,
            rooms: state.rooms.map(function (r) {
              return { name: r.name, p: r.p, area: r.area };
            }),
            options: state.options,
            view: state.view
          })
        );
      } catch (err) {
        /* localStorage может быть отключён */
      }
    }, 250);
  }

  function api() {
    return window.SPBA || { toast: function () {}, copyText: function () { return Promise.reject(new Error('copy')); }, email: 'info@spba2.ru' };
  }

  /* ---------- Модель для 3D-сцены ---------- */
  function buildModel(calc) {
    return {
      rooms: calc.rows.map(function (r) {
        return { id: r.id, name: r.name, area: r.area || 1, flowSupply: r.supply, flowExhaust: r.exhaust };
      }),
      height: calc.height,
      system: calc.sys.hasSupply && calc.sys.hasExhaust ? 'both' : calc.sys.hasSupply ? 'supply' : 'exhaust',
      mainVelocity: calc.velocity,
      aspect: 1.5,
      totals: { unitQ: calc.unit ? calc.unit.flow : 0 },
      unit: { name: calc.unit ? calc.unit.name : 'Нет расхода', recovery: calc.unit ? calc.unit.recovery : 0 }
    };
  }

  /* ---------- Синхронизация элементов управления ---------- */
  function syncControls() {
    $$('[data-object]').forEach(function (b) {
      var active = b.getAttribute('data-object') === state.object;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var hint = $('#objectHint');
    if (hint) hint.textContent = PRESETS[state.object].hint;
    $$('[data-system]').forEach(function (b) {
      var active = b.getAttribute('data-system') === state.system;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var h = $('#ctorHeight');
    if (h && document.activeElement !== h) h.value = String(round1(state.height)).replace('.', ',');
    var sp = $('#ctorSpeed');
    if (sp) sp.value = String(state.velocity);
    var so = $('#speedOut');
    if (so) so.textContent = round1(state.velocity).toFixed(1).replace('.', ',') + ' м/с';
    $$('[data-view]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-view') === state.view);
    });
    $$('[data-toggle]').forEach(function (b) {
      var key = b.getAttribute('data-toggle');
      var on = !!state.options[key];
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ---------- Список помещений ---------- */
  function purposeOptions(objectKey, selectedId) {
    var list = PURPOSES[objectKey] || PURPOSES.apartment;
    return list
      .map(function (p) {
        return (
          '<option value="' + p.id + '"' + (p.id === selectedId ? ' selected' : '') + '>' + escapeHtml(p.short + ' — ' + purposeLabel(p)) + '</option>'
        );
      })
      .join('');
  }

  function renderRooms() {
    if (!roomsBox) return;
    if (!state.rooms.length) {
      roomsBox.innerHTML = '<div class="rooms-empty">Помещений пока нет. Нажмите «Добавить помещение».</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < state.rooms.length; i++) {
      var r = state.rooms[i];
      var areaVal = r.area > 0 ? String(round1(r.area)).replace('.', ',') : '';
      html +=
        '<div class="room-row' + (i === 0 ? ' is-selected' : '') + '" data-uid="' + r.uid + '">' +
          '<div class="room-row__head" data-row-head title="Выделить помещение в 3D-модели">' +
            '<span class="room-idx">' + (i + 1) + '</span>' +
            '<input class="room-name" type="text" data-field="name" value="' + escapeHtml(r.name) + '" maxlength="36" placeholder="Название" aria-label="Название помещения" autocomplete="off">' +
            '<span class="room-flow room-flow--none" data-flow>—</span>' +
            '<button class="room-del" type="button" data-del aria-label="Удалить помещение «' + escapeHtml(r.name) + '»" title="Удалить помещение">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="room-row__body">' +
            '<select class="room-select" data-field="purpose" aria-label="Назначение помещения">' + purposeOptions(state.object, r.p) + '</select>' +
            '<div class="area-input"><input type="number" data-field="area" min="1" max="5000" step="1" inputmode="decimal" value="' + areaVal + '" placeholder="0" aria-label="Площадь помещения, м²"><span>м²</span></div>' +
          '</div>' +
        '</div>';
    }
    roomsBox.innerHTML = html;
    syncRowsDelete();
  }

  function syncRowsDelete() {
    var rows = $$('.room-row', roomsBox);
    rows.forEach(function (el) {
      var btn = $('[data-del]', el);
      if (btn) btn.disabled = rows.length <= 1;
      el.classList.toggle('is-selected', rowIdAt(rows.indexOf(el)) === state.selected);
    });
  }

  function rowIndex(uid) {
    for (var i = 0; i < state.rooms.length; i++) {
      if (state.rooms[i].uid === uid) return i;
    }
    return -1;
  }

  function rowIdAt(index) {
    return lastCalc && lastCalc.rows[index] ? lastCalc.rows[index].id : null;
  }

  function flowBadge(row) {
    if (row.supply > 0 && row.exhaust > 0) return '↓' + formatNumber(row.supply) + '  ↑' + formatNumber(row.exhaust);
    if (row.supply > 0) return '↓ ' + formatNumber(row.supply);
    if (row.exhaust > 0) return '↑ ' + formatNumber(row.exhaust);
    return 'переток';
  }

  function rowRole(row) {
    if (row.supply > 0 && row.exhaust > 0) return 'both';
    if (row.supply > 0) return 'supply';
    if (row.exhaust > 0) return 'exhaust';
    return 'none';
  }

  function updateRows(calc) {
    var rows = $$('.room-row', roomsBox);
    rows.forEach(function (el, i) {
      var data = calc.rows[i];
      if (!data) return;
      var badge = $('[data-flow]', el);
      if (badge) {
        badge.className = 'room-flow room-flow--' + rowRole(data);
        badge.textContent = flowBadge(data);
        badge.title =
          'Приток: ' + formatNumber(data.supply) + ' м³/ч' +
          ' · Вытяжка: ' + formatNumber(data.exhaust) + ' м³/ч' +
          ' · Норма: ' + data.normLabel;
      }
      var idx = $('.room-idx', el);
      if (idx) idx.textContent = String(i + 1);
      var sel = $('[data-field="purpose"]', el);
      var r = state.rooms[i];
      if (sel && r && sel.value !== r.p) sel.value = r.p;
      el.classList.toggle('is-selected', data.id === state.selected);
    });
    syncRowsDelete();
  }

  /* ---------- Вывод результатов ---------- */
  function paybackText(years) {
    if (!(years > 0) || !isFinite(years)) return '—';
    if (years < 1) return 'менее года';
    if (years > 40) return 'более 40 лет';
    var y = Math.round(years * 10) / 10;
    var s = String(y).replace('.', ',');
    var n10 = Math.round(y) % 10;
    var n100 = Math.round(y) % 100;
    var word = 'лет';
    if (n100 < 11 || n100 > 14) {
      if (n10 === 1) word = 'год';
      else if (n10 >= 2 && n10 <= 4) word = 'года';
    }
    return '≈ ' + s + ' ' + word;
  }

  function balanceHtml(calc) {
    var sys = calc.sys;
    if (!calc.maxFlow) {
      return { warn: true, html: '<b>Пока нет расхода воздуха.</b> Укажите площадь помещений — расчёт и модель обновятся автоматически.' };
    }
    if (!(sys.hasSupply && sys.hasExhaust)) {
      var flow = sys.hasSupply ? calc.sumS : calc.sumE;
      return {
        warn: true,
        html:
          '<b>Однонаправленная система.</b> ' +
          (sys.hasSupply ? 'Приток' : 'Вытяжка') + ' ' + formatNumber(flow) + ' м³/ч — ' +
          'для нормальной работы нужен компенсирующий воздух: переток через решётки или вторая установка.'
      };
    }
    var pct = calc.imbalancePct;
    var sign = calc.balance > 0 ? '+' : '−';
    if (pct <= 15) {
      return {
        warn: false,
        html:
          '<b>Воздушный баланс в норме.</b> Приток ' + formatNumber(calc.sumS) + ' м³/ч, вытяжка ' + formatNumber(calc.sumE) +
          ' м³/ч, дисбаланс ' + pct + ' % — компенсируется перетоком через дверные решётки.'
      };
    }
    return {
      warn: true,
      html:
        '<b>Дисбаланс ' + sign + formatNumber(Math.abs(calc.balance)) + ' м³/ч (' + pct + ' %).</b> ' +
        (calc.balance > 0 ? 'Приток больше вытяжки' : 'Вытяжка больше притока') +
        '. Добавьте ' + (calc.balance > 0 ? 'вытяжку' : 'приток') + ' или запланируйте переток — иначе двери будут «свистеть», а установка работать с перегрузкой.'
    };
  }

  function unitSpecs(calc) {
    var unit = calc.unit;
    var sys = calc.sys;
    if (!unit) return [];
    var out = [];
    out.push('Расход ' + formatNumber(calc.designFlow) + ' м³/ч');
    out.push('Типоразмер ' + unit.size + (unit.multiple > 1 ? ' ×' + unit.multiple : ''));
    if (unit.recovery) out.push('КПД рекуперации ' + unit.recovery + ' %');
    if (calc.mainS && calc.mainE) out.push('Магистраль Ø ' + calc.mainS + ' / ' + calc.mainE + ' мм');
    else if (calc.mainS) out.push('Магистраль Ø ' + calc.mainS + ' мм');
    else if (calc.mainE) out.push('Магистраль Ø ' + calc.mainE + ' мм');
    if (sys.hasSupply) {
      var eff = unit.recovery / 100;
      var heaterKw = (calc.sumS * 1.2 * 1.005 * (44 - 22 * eff)) / 3600;
      out.push('Калорифер ≈ ' + round1(heaterKw).toString().replace('.', ',') + ' кВт');
    }
    return out;
  }

  function ecoHtml(calc) {
    var eco = calc.eco;
    if (!calc.maxFlow) {
      return '<h4>' + ICON.info + 'Экономика рекуперации</h4><p>После расчёта покажем, сколько тепла возвращает рекуператор и за какой срок он окупается.</p>';
    }
    var note =
      '<p class="eco-note">Оценка при ΔT 22 °C, КПД рекуператора 0,8, отопительном периоде 213 сут, загрузке 0,65 и тарифе 2 500 ₽/Гкал. Для справки, не является офертой.</p>';
    if (state.system === 'recovery') {
      return (
        '<h4>' + ICON.leaf + 'Рекуперация ' + calc.unit.recovery + ' %</h4>' +
        '<p>Возвращает до ' + calc.unit.recovery + ' % тепла вытяжного воздуха. Экономия на отоплении — <b>≈ ' + formatNumber(eco.savingYear) + ' ₽/год</b>, ориентировочная окупаемость — <b>' + paybackText(eco.payback) + '</b>.</p>' +
        note
      );
    }
    if (state.system === 'pv') {
      return (
        '<h4>' + ICON.leaf + 'Рекуперация не выбрана</h4>' +
        '<p>С рекуператором 80 % экономия на отоплении составила бы <b>≈ ' + formatNumber(eco.savingYear) + ' ₽/год</b>, а срок окупаемости — <b>' + paybackText(eco.payback) + '</b>.</p>' +
        '<button class="eco-link" type="button" data-action="use-recovery">Включить рекуперацию →</button>' +
        note
      );
    }
    return (
      '<h4>' + ICON.info + (calc.sys.hasSupply ? 'Только приточная система' : 'Только вытяжная система') + '</h4>' +
      '<p>Рекуперация работает в приточно-вытяжной системе и возвращает до 80 % тепла вытяжного воздуха. Добавьте вторую установку или выберите ПВУ с рекуперацией в шаге 3.</p>'
    );
  }

  function renderResults(calc) {
    var sys = calc.sys;
    // Сводка
    var sEl = $('[data-total-supply]');
    var eEl = $('[data-total-exhaust]');
    if (sEl) sEl.textContent = calc.sumS > 0 ? formatNumber(calc.sumS) : '—';
    if (eEl) eEl.textContent = calc.sumE > 0 ? formatNumber(calc.sumE) : '—';
    var sCard = sEl && sEl.closest('.total-card');
    var eCard = eEl && eEl.closest('.total-card');
    if (sCard) sCard.classList.toggle('is-empty', !(calc.sumS > 0));
    if (eCard) eCard.classList.toggle('is-empty', !(calc.sumE > 0));

    var bal = $('#balanceBox');
    if (bal) {
      var b = balanceHtml(calc);
      bal.className = 'balance' + (b.warn ? ' is-warn' : '');
      bal.innerHTML = b.html;
    }

    // Установка
    var uName = $('[data-unit-name]');
    var uTag = $('[data-unit-tag]');
    var uSpecs = $('[data-unit-specs]');
    if (uName) uName.textContent = calc.unit ? calc.unit.name : '—';
    if (uTag) {
      if (!calc.unit) uTag.textContent = 'нет данных';
      else if (calc.unit.multiple > 1) uTag.textContent = calc.unit.multiple + ' установки';
      else if (sys.hasSupply && sys.hasExhaust) uTag.textContent = calc.unit.recovery ? 'рекуперация ' + calc.unit.recovery + ' %' : 'без рекуперации';
      else uTag.textContent = sys.hasSupply ? 'приточная' : 'вытяжная';
    }
    if (uSpecs) {
      uSpecs.innerHTML = unitSpecs(calc)
        .map(function (t) {
          return '<span>' + escapeHtml(t) + '</span>';
        })
        .join('');
    }

    // Экономика
    var eco = $('#ecoCard');
    if (eco) {
      eco.className = 'eco-card' + (state.system === 'recovery' ? ' is-on' : '');
      eco.innerHTML = ecoHtml(calc);
    }

    // Бюджет
    var costEl = $('[data-cost]');
    var costRange = $('[data-cost-range]');
    var costNote = $('[data-cost-note]');
    if (costEl) costEl.textContent = calc.unit ? formatMoney(calc.budget.total) : '—';
    if (costRange) costRange.textContent = calc.unit ? 'Ориентир ±15 %: ' + formatMoney(calc.budget.total * 0.85) + ' – ' + formatMoney(calc.budget.total * 1.15) : 'Добавьте помещения с расходом воздуха';
    if (costNote) {
      costNote.innerHTML =
        'Проект, оборудование, воздуховоды, монтаж и пусконаладка «под ключ».<br>' +
        'В смете: установка — ' + formatMoney(calc.budget.unit) + ', сеть — ' + formatMoney(calc.budget.network + calc.budget.equip) +
        ', проект — ' + formatMoney(calc.budget.design) + ', монтаж — ' + formatMoney(calc.budget.install) + '.';
    }

    // Таблица помещений
    var tbody = $('#resultTableBody');
    if (tbody) {
      if (!calc.rows.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="t-empty">Помещений пока нет</td></tr>';
      } else {
        tbody.innerHTML = calc.rows
          .map(function (r) {
            var duct;
            if (r.ductS && r.ductE) duct = 'Ø ' + r.ductS + ' / ' + r.ductE;
            else if (r.ductS) duct = 'Ø ' + r.ductS;
            else if (r.ductE) duct = 'Ø ' + r.ductE;
            else duct = '—';
            return (
              '<tr data-room-row="' + r.id + '"' + (r.id === state.selected ? ' class="is-selected"' : '') + '>' +
                '<td>' + escapeHtml(r.name) + '<span class="t-sub">' + escapeHtml(r.purposeLabel) + '</span></td>' +
                '<td class="t-flow ' + (r.supply > 0 ? 't-flow--s' : 't-flow--none') + '">' + (r.supply > 0 ? formatNumber(r.supply) : '—') + '</td>' +
                '<td class="t-flow ' + (r.exhaust > 0 ? 't-flow--e' : 't-flow--none') + '">' + (r.exhaust > 0 ? formatNumber(r.exhaust) : '—') + '</td>' +
                '<td class="t-duct">' + duct + '</td>' +
              '</tr>'
            );
          })
          .join('');
      }
    }

    // Мобильная сводка
    var ms = $('[data-mobile-summary]');
    if (ms) {
      ms.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5"/></svg>' +
        '<span>' + (calc.unit ? formatNumber(calc.designFlow) + ' м³/ч · ' + escapeHtml(calc.unit.name) : 'Нет расхода') + '</span>';
    }
  }

  /* ---------- Пересчёт и обновление сцены ---------- */
  function commit() {
    clearTimeout(commitTimer);
    var calc = calculate(state);
    lastCalc = calc;
    // если выбранного помещения больше нет — сбрасываем выбор
    if (state.selected && !calc.rows.some(function (r) { return r.id === state.selected; })) {
      state.selected = null;
    }
    renderResults(calc);
    updateRows(calc);
    if (engine) {
      engine.setProject(buildModel(calc));
      engine.selectRoom(state.selected);
      engine.setOptions({ particles: state.options.particles, labels: state.options.labels, walls: state.options.walls });
      var loading = $('#ctorLoading');
      if (loading) loading.classList.add('is-hidden');
    }
    saveState();
  }

  function scheduleCommit(delay) {
    clearTimeout(commitTimer);
    commitTimer = setTimeout(commit, delay == null ? 140 : delay);
  }

  function selectRoom(id, source) {
    if (id && lastCalc && !lastCalc.rows.some(function (r) { return r.id === id; })) id = null;
    state.selected = id || null;
    if (engine) engine.selectRoom(state.selected);
    $$('.room-row', roomsBox).forEach(function (el, i) {
      el.classList.toggle('is-selected', rowIdAt(i) === state.selected);
    });
    $$('#resultTableBody tr[data-room-row]').forEach(function (tr) {
      tr.classList.toggle('is-selected', tr.getAttribute('data-room-row') === state.selected);
    });
    if (id && source === 'scene') {
      var idx = lastCalc.rows.findIndex(function (r) { return r.id === id; });
      var rowEl = $$('.room-row', roomsBox)[idx];
      if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      var tr = $('#resultTableBody tr[data-room-row="' + id + '"]');
      if (tr) tr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  /* ---------- Всплывающая подсказка над помещением ---------- */
  function showTip(id, x, y) {
    if (!tipEl) return;
    var stage = $('.ctor-stage');
    if (!id || !lastCalc || !stage || typeof x !== 'number') {
      tipEl.hidden = true;
      return;
    }
    var row = lastCalc.rows.find(function (r) { return r.id === id; });
    if (!row) {
      tipEl.hidden = true;
      return;
    }
    var html = '<b>' + escapeHtml(row.name) + '</b>';
    html += '<div class="tip-row"><span>Площадь</span><strong>' + formatArea(row.area) + '</strong></div>';
    html += '<div class="tip-row"><span>Норма</span><strong>' + escapeHtml(row.normLabel) + '</strong></div>';
    if (row.supply > 0) html += '<div class="tip-row"><span>Приток</span><strong class="tip-s">' + formatNumber(row.supply) + ' м³/ч</strong></div>';
    if (row.exhaust > 0) html += '<div class="tip-row"><span>Вытяжка</span><strong class="tip-e">' + formatNumber(row.exhaust) + ' м³/ч</strong></div>';
    if (row.ductS || row.ductE) {
      var d = row.ductS && row.ductE ? 'Ø ' + row.ductS + ' / ' + row.ductE : 'Ø ' + (row.ductS || row.ductE);
      html += '<div class="tip-row"><span>Воздуховод</span><strong>' + d + ' мм</strong></div>';
    }
    if (row.supply === 0 && row.exhaust === 0) html += '<div class="tip-note">Переток воздуха — без отдельных воздуховодов</div>';
    else html += '<div class="tip-note">Нажмите, чтобы выделить помещение</div>';
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    var rect = stage.getBoundingClientRect();
    var tw = tipEl.offsetWidth;
    var th = tipEl.offsetHeight;
    var px = clamp(x - rect.left + 18, 10, Math.max(10, rect.width - tw - 10));
    var py = y - rect.top - th - 14;
    if (py < 10) py = y - rect.top + 22;
    py = clamp(py, 10, Math.max(10, rect.height - th - 10));
    tipEl.style.transform = 'translate3d(' + px.toFixed(0) + 'px,' + py.toFixed(0) + 'px,0)';
  }

  /* ---------- Действия с помещениями ---------- */
  function setObject(key) {
    if (!PRESETS[key]) return;
    state.object = key;
    state.rooms = prepareRooms(PRESETS[key].rooms);
    state.height = PRESETS[key].height;
    state.selected = null;
    syncControls();
    renderRooms();
    commit();
  }

  function addRoom() {
    if (state.rooms.length >= 24) {
      api().toast('В демо-конструкторе — до 24 помещений');
      return;
    }
    var list = PURPOSES[state.object];
    var p = list[0];
    state.rooms.push({ uid: makeUid(), name: 'Помещение ' + (state.rooms.length + 1), p: p.id, area: 15 });
    renderRooms();
    commit();
    var rows = $$('.room-row', roomsBox);
    var last = rows[rows.length - 1];
    if (last) {
      last.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      var nameInput = $('.room-name', last);
      if (nameInput) {
        nameInput.focus({ preventScroll: true });
        nameInput.select();
      }
    }
  }

  function removeRoom(uid) {
    if (state.rooms.length <= 1) {
      api().toast('Нужно оставить хотя бы одно помещение');
      return;
    }
    var idx = rowIndex(uid);
    if (idx < 0) return;
    var removedId = rowIdAt(idx);
    state.rooms.splice(idx, 1);
    if (state.selected === removedId) state.selected = null;
    renderRooms();
    commit();
  }

  /* ---------- События панели ---------- */
  function bindUI() {
    $$('[data-object]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setObject(btn.getAttribute('data-object'));
      });
    });
    $$('[data-system]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-system');
        if (!SYSTEMS[key]) return;
        state.system = key;
        syncControls();
        commit();
      });
    });

    var addBtn = $('#addRoom');
    if (addBtn) addBtn.addEventListener('click', addRoom);

    var heightInput = $('#ctorHeight');
    if (heightInput) {
      heightInput.addEventListener('input', function () {
        var v = parseFloat(String(heightInput.value).replace(',', '.'));
        if (isFinite(v)) {
          state.height = clamp(v, 2.2, 8);
          scheduleCommit(160);
        }
      });
      heightInput.addEventListener('change', function () {
        var v = parseFloat(String(heightInput.value).replace(',', '.'));
        if (!isFinite(v)) v = PRESETS[state.object].height;
        state.height = clamp(v, 2.2, 8);
        heightInput.value = String(round1(state.height)).replace('.', ',');
        commit();
      });
    }

    var speed = $('#ctorSpeed');
    if (speed) {
      speed.addEventListener('input', function () {
        state.velocity = clamp(parseFloat(speed.value) || 4.5, 3, 6);
        var so = $('#speedOut');
        if (so) so.textContent = round1(state.velocity).toFixed(1).replace('.', ',') + ' м/с';
        scheduleCommit(70);
      });
    }

    var reset = $('[data-reset]');
    if (reset) {
      reset.addEventListener('click', function () {
        var key = state.object;
        state.rooms = prepareRooms(PRESETS[key].rooms);
        state.height = PRESETS[key].height;
        state.system = 'recovery';
        state.velocity = 4.5;
        state.selected = null;
        state.view = 'iso';
        syncControls();
        if (engine) engine.setView('iso', true);
        renderRooms();
        commit();
        api().toast('Параметры сброшены к примеру «' + PRESETS[key].label + '»');
      });
    }

    if (roomsBox) {
      roomsBox.addEventListener('input', function (e) {
        var t = e.target;
        var rowEl = t.closest ? t.closest('.room-row') : null;
        if (!rowEl) return;
        var idx = rowIndex(rowEl.getAttribute('data-uid'));
        if (idx < 0) return;
        var r = state.rooms[idx];
        var field = t.getAttribute('data-field');
        if (field === 'name') {
          r.name = t.value.slice(0, 36);
          scheduleCommit(180);
        } else if (field === 'area') {
          var v = parseFloat(String(t.value).replace(',', '.'));
          r.area = isFinite(v) ? clamp(v, 0, 100000) : 0;
          scheduleCommit(200);
        }
      });
      roomsBox.addEventListener('change', function (e) {
        var t = e.target;
        var rowEl = t.closest ? t.closest('.room-row') : null;
        if (!rowEl) return;
        var idx = rowIndex(rowEl.getAttribute('data-uid'));
        if (idx < 0) return;
        var r = state.rooms[idx];
        var field = t.getAttribute('data-field');
        if (field === 'purpose') {
          r.p = cleanPurpose(state.object, t.value);
          commit();
        } else if (field === 'area') {
          if (!(Number(r.area) > 0)) {
            r.area = 1;
            t.value = '1';
          }
          commit();
        }
      });
      roomsBox.addEventListener('click', function (e) {
        var t = e.target;
        var del = t.closest ? t.closest('[data-del]') : null;
        if (del) {
          var rowEl = del.closest('.room-row');
          if (rowEl) removeRoom(rowEl.getAttribute('data-uid'));
          return;
        }
        if (t.closest && t.closest('input, select, textarea, button')) return;
        var row = t.closest('.room-row');
        if (!row) return;
        var idx = rowIndex(row.getAttribute('data-uid'));
        if (idx >= 0) selectRoom(rowIdAt(idx), 'panel');
      });
      roomsBox.addEventListener('focusin', function (e) {
        if (!e.target.closest) return;
        var row = e.target.closest('.room-row');
        if (!row) return;
        var idx = rowIndex(row.getAttribute('data-uid'));
        if (idx >= 0) {
          var id = rowIdAt(idx);
          if (id !== state.selected) selectRoom(id, 'panel');
        }
      });
    }

    var tbody = $('#resultTableBody');
    if (tbody) {
      tbody.addEventListener('click', function (e) {
        var tr = e.target.closest ? e.target.closest('tr[data-room-row]') : null;
        if (tr) selectRoom(tr.getAttribute('data-room-row'), 'panel');
      });
    }

    var eco = $('#ecoCard');
    if (eco) {
      eco.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-action="use-recovery"]') : null;
        if (!btn) return;
        state.system = 'recovery';
        syncControls();
        commit();
        api().toast('Включена приточно-вытяжная система с рекуперацией 80 %');
      });
    }

    // Камера
    $$('[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-view');
        if (v !== 'iso' && v !== 'top' && v !== 'front') return;
        state.view = v;
        $$('[data-view]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        if (engine) engine.setView(v);
        saveState();
      });
    });

    // Слои
    $$('[data-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-toggle');
        if (!(key in state.options)) return;
        state.options[key] = !state.options[key];
        var on = state.options[key];
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (engine) {
          var patch = {};
          patch[key] = on;
          engine.setOptions(patch);
        }
        saveState();
      });
    });

    var printBtn = $('[data-print]');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        buildPrintSheet();
        setTimeout(function () {
          window.print();
        }, 60);
      });
    }
    var openModal = $('[data-open-modal]');
    if (openModal) openModal.addEventListener('click', openModalFn);
  }

  /* ---------- Печатная форма расчёта ---------- */
  function buildPrintSheet() {
    var sheet = $('#printSheet');
    var calc = lastCalc;
    if (!sheet || !calc) return '';

    var date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    var preset = PRESETS[state.object];
    var sys = calc.sys;
    var unit = calc.unit;
    var rowsHtml = calc.rows
      .map(function (r, i) {
        var duct = r.ductS && r.ductE ? 'Ø ' + r.ductS + ' / ' + r.ductE : r.ductS ? 'Ø ' + r.ductS : r.ductE ? 'Ø ' + r.ductE : '—';
        return (
          '<tr><td>' + (i + 1) + '. ' + escapeHtml(r.name) + '</td><td>' + escapeHtml(r.purposeLabel) + '</td><td class="num">' + (r.area ? formatArea(r.area) : '—') + '</td>' +
          '<td class="num">' + (r.supply ? formatNumber(r.supply) : '—') + '</td><td class="num">' + (r.exhaust ? formatNumber(r.exhaust) : '—') + '</td><td class="num">' + duct + '</td></tr>'
        );
      })
      .join('');
    var dateObj = new Date();
    var stamp = dateObj.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    sheet.innerHTML =
      '<div class="print-head">' +
        '<div><div class="print-brand"><span class="logo-mark">А2</span><span class="logo-text"><strong>СПБ А2</strong><em>строительно-проектное бюро</em></span></div>' +
        '<h1>Расчёт системы вентиляции</h1><p class="print-sub">Предварительный расчёт из 3D-конструктора · ' + date + '</p></div>' +
        '<div class="print-contacts"><b>+7 (812) 243-17-51</b><br>info@spba2.ru<br>Санкт-Петербург, Кузнечный пер., 2–4</div>' +
      '</div>' +
      '<table class="print-params"><tbody>' +
        '<tr><th>Объект</th><td>' + escapeHtml(preset.label) + ' · ' + formatArea(calc.totalArea) + ' · высота ' + round1(calc.height).toString().replace('.', ',') + ' м</td><th>Система</th><td>' + escapeHtml(sys.name) + '</td></tr>' +
        '<tr><th>Приток</th><td>' + (calc.sumS ? formatNumber(calc.sumS) + ' м³/ч' : '—') + '</td><th>Вытяжка</th><td>' + (calc.sumE ? formatNumber(calc.sumE) + ' м³/ч' : '—') + '</td></tr>' +
        '<tr><th>Установка</th><td>' + escapeHtml(unit ? unit.name : '—') + (unit ? ' · расход ' + formatNumber(unit.flow) + ' м³/ч' : '') + '</td><th>Магистральные воздуховоды</th><td>' + (calc.mainS || calc.mainE ? 'Ø ' + (calc.mainS || '—') + ' / ' + (calc.mainE || '—') + ' мм' : '—') + '</td></tr>' +
        '<tr><th>Воздухообмен</th><td>' + (calc.rows.reduce(function (a, r) { return a + (r.supply || r.exhaust); }, 0) ? calc.rows.filter(function (r) { return r.supply || r.exhaust; }).length + ' пом.' : '—') + '</td><th>Ориентировочный бюджет</th><td><b>' + (unit ? formatMoney(calc.budget.total) + ' ±15 %' : '—') + '</b></td></tr>' +
      '</tbody></table>' +
      '<h2>Помещения и воздухообмен</h2>' +
      '<table class="print-table"><thead><tr><th>Помещение</th><th>Назначение</th><th class="num">Площадь</th><th class="num">Приток, м³/ч</th><th class="num">Вытяжка, м³/ч</th><th class="num">Воздуховод, мм</th></tr></thead><tbody>' +
      rowsHtml +
      '<tr class="total"><td colspan="3">Итого (с запасом 10 %)</td><td class="num">' + formatNumber(calc.sumS) + '</td><td class="num">' + formatNumber(calc.sumE) + '</td><td></td></tr>' +
      '</tbody></table>' +
      '<h2>Экономика</h2>' +
      '<p>' + (state.system === 'recovery' ? 'Рекуперация ' + unit.recovery + ' %: экономия на отоплении ≈ ' + formatNumber(calc.eco.savingYear) + ' ₽/год, окупаемость — ' + paybackText(calc.eco.payback) + '.' : 'Выбрана система «' + sys.name + '». ' + (state.system === 'pv' ? 'С рекуперацией 80 % экономия составила бы ≈ ' + formatNumber(calc.eco.savingYear) + ' ₽/год, окупаемость — ' + paybackText(calc.eco.payback) + '.' : 'Рекуперация доступна в приточно-вытяжной системе.')) + '</p>' +
      '<p><b>Состав бюджета:</b> установка — ' + formatMoney(calc.budget.unit) + ', сеть и воздухораспределение — ' + formatMoney(calc.budget.network + calc.budget.equip) + ', проектирование — ' + formatMoney(calc.budget.design) + ', монтаж и пусконаладка — ' + formatMoney(calc.budget.install) + '.</p>' +
      '<div class="print-note"><b>Важно.</b> Расчёт предварительный и ориентировочный: нормы воздухообмена укрупнённые, оборудование подбирается по типоразмерному ряду, бюджет — оценка «под ключ» ±15 %. Точные параметры определяются по результатам обследования объекта и проектной документации. Оценка экономии: ΔT 22 °C, КПД 0,8, 213 сут, 0,65, 2 500 ₽/Гкал.</div>' +
      '<div class="print-foot"><span>ООО «СПБ А2» · ИНН 7840107383 · ОГРН 1237800085225</span><span>Сформировано ' + stamp + '</span></div>';
    return sheet.innerText || '';
  }

  /* ---------- Модальное окно: отправка расчёта инженеру ---------- */
  var modal = null;
  var modalPrevFocus = null;

  function calcSummaryText(calc) {
    var sys = calc.sys;
    var preset = PRESETS[state.object];
    var unit = calc.unit;
    var lines = [];
    lines.push('Расчёт вентиляции из 3D-конструктора');
    lines.push('Объект: ' + preset.label + ' · ' + formatArea(calc.totalArea) + ' · высота ' + round1(calc.height).toString().replace('.', ',') + ' м');
    lines.push('Система: ' + sys.name);
    lines.push('Воздухообмен: приток ' + formatNumber(calc.sumS) + ' м³/ч · вытяжка ' + formatNumber(calc.sumE) + ' м³/ч (с запасом 10 %)');
    lines.push('Установка: ' + (unit ? unit.name + ' · ' + formatNumber(unit.flow) + ' м³/ч' + (unit.recovery ? ' · рекуперация ' + unit.recovery + ' %' : '') : 'не подобрана'));
    lines.push('Магистральные воздуховоды: ' + (calc.mainS || calc.mainE ? 'приток Ø ' + (calc.mainS || '—') + ' мм · вытяжка Ø ' + (calc.mainE || '—') + ' мм' : '—'));
    lines.push('Бюджет «под ключ»: ' + (unit ? '≈ ' + formatMoney(calc.budget.total) + ' (±15 %)' : '—'));
    if (state.system === 'recovery' && unit) {
      lines.push('Экономия рекуперации: ≈ ' + formatNumber(calc.eco.savingYear) + ' ₽/год · окупаемость ' + paybackText(calc.eco.payback));
    }
    lines.push('');
    lines.push('Помещения:');
    calc.rows.forEach(function (r, i) {
      var duct = r.ductS && r.ductE ? 'Ø ' + r.ductS + ' / ' + r.ductE : r.ductS ? 'Ø ' + r.ductS : r.ductE ? 'Ø ' + r.ductE : 'без воздуховодов';
      lines.push(
        (i + 1) + '. ' + r.name + ' (' + r.purposeLabel + ') — ' + (r.area ? formatArea(r.area) : 'площадь не указана') +
        ' — приток ' + formatNumber(r.supply) + ' / вытяжка ' + formatNumber(r.exhaust) + ' м³/ч — ' + duct + ' мм'
      );
    });
    return lines.join('\n');
  }

  function openModalFn() {
    if (!modal) modal = $('#ctorModal');
    if (!modal || !lastCalc) return;
    modalPrevFocus = document.activeElement;
    modal.classList.remove('is-done');
    modal.classList.remove('is-open');
    // сброс формы
    var form = $('#ctorForm');
    if (form) {
      form.reset();
      $$('.has-error', form).forEach(function (el) { el.classList.remove('has-error'); });
    }
    var st = $('#ctorFormStatus');
    if (st) {
      st.className = 'form-status';
      st.textContent = '';
    }
    var calc = lastCalc;
    var preset = PRESETS[state.object];
    var set = function (sel, text) {
      var el = $(sel, modal);
      if (el) el.textContent = text;
    };
    set('[data-modal-object]', preset.label + ' · ' + formatArea(calc.totalArea));
    set('[data-modal-flow]', calc.unit ? 'приток ' + formatNumber(calc.sumS) + ' / вытяжка ' + formatNumber(calc.sumE) + ' м³/ч' : 'нет расхода');
    set('[data-modal-unit]', calc.unit ? calc.unit.name : '—');
    set('[data-modal-cost]', calc.unit ? formatMoney(calc.budget.total) + ' ±15 %' : '—');
    var comment = $('#ctorComment');
    if (comment) comment.value = '';
    void modal.offsetWidth;
    modal.classList.add('is-open');
    document.body.classList.add('is-locked');
    setTimeout(function () {
      var nameInput = $('#ctorName');
      if (nameInput) nameInput.focus();
    }, 80);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    if (modalPrevFocus && modalPrevFocus.focus) {
      try {
        modalPrevFocus.focus({ preventScroll: true });
      } catch (err) {
        /* ignore */
      }
    }
  }

  function setFieldError(field, bad) {
    var wrap = field.closest('.form-field') || field.closest('.form-consent');
    if (wrap) wrap.classList.toggle('has-error', bad);
    return !bad;
  }

  function mailtoHref(subject, body) {
    return 'mailto:' + api().email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function buildLeadMessage(user) {
    var calc = lastCalc;
    if (!calc) return '';
    var lines = [calcSummaryText(calc), ''];
    if (user.comment) {
      lines.push('Комментарий: ' + user.comment);
    }
    lines.push('Контакт: ' + user.name + ' · ' + user.phone + (user.email ? ' · ' + user.email : ''));
    return lines.join('\n');
  }

  function initModal() {
    modal = $('#ctorModal');
    if (!modal) return;
    $$('[data-modal-close]', modal).forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });
    modal.addEventListener('mousedown', function (e) {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });

    var form = $('#ctorForm');
    if (form) {
      $$('input[name], textarea[name]', form).forEach(function (f) {
        f.addEventListener('input', function () {
          var wrap = f.closest('.form-field') || f.closest('.form-consent');
          if (wrap && wrap.classList.contains('has-error')) setFieldError(f, false);
        });
        f.addEventListener('change', function () {
          var wrap = f.closest('.form-field') || f.closest('.form-consent');
          if (wrap && wrap.classList.contains('has-error')) setFieldError(f, false);
        });
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!lastCalc) return;
        var nameF = $('#ctorName', form);
        var phoneF = $('#ctorPhone', form);
        var emailF = $('#ctorEmail', form);
        var consentF = $('#ctorConsent', form);
        var commentF = $('#ctorComment', form);
        var status = $('#ctorFormStatus', modal);

        var name = nameF.value.trim();
        var phone = phoneF.value.trim();
        var email = emailF.value.trim();
        var digits = phone.replace(/\D/g, '').length;
        var badName = !setFieldError(nameF, name.length < 2);
        var badPhone = !setFieldError(phoneF, digits < 10);
        var badEmail = !setFieldError(emailF, email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email));
        var badConsent = !setFieldError(consentF, !consentF.checked);

        if (badName || badPhone || badEmail || badConsent) {
          if (status) {
            status.className = 'form-status form-status--error is-visible';
            status.textContent = 'Проверьте поля: имя — не короче 2 символов, телефон — не менее 10 цифр, согласие на обработку данных обязательно.';
          }
          var firstBad = badName ? nameF : badPhone ? phoneF : badEmail ? emailF : consentF;
          firstBad.focus({ preventScroll: false });
          return;
        }

        var message = buildLeadMessage({ name: name, phone: phone, email: email, comment: commentF.value.trim() });
        var subject = 'Расчёт вентиляции из 3D-конструктора — ' + PRESETS[state.object].label;
        try {
          localStorage.setItem(api().leadKey || 'spba2_lead', JSON.stringify({ message: message, object: state.object, source: 'constructor', createdAt: Date.now() }));
        } catch (err) {
          /* ignore */
        }
        if (status) {
          status.className = 'form-status';
          status.textContent = '';
        }
        var win = null;
        try {
          win = window.open(mailtoHref(subject, message), '_blank');
        } catch (err) {
          win = null;
        }
        if (!win) {
          // всё равно показываем результат: письмо можно открыть кнопкой ниже
        }
        var doneText = $('#ctorDoneText', modal);
        if (doneText) doneText.textContent = message;
        modal.classList.add('is-done');
        var copyBtn = $('[data-modal-copy]', modal);
        if (copyBtn) {
          copyBtn.onclick = function () {
            api()
              .copyText(message)
              .then(function () { api().toast('Текст расчёта скопирован'); })
              .catch(function () { api().toast('Не удалось скопировать — выделите текст вручную'); });
          };
        }
        var reopenBtn = $('[data-modal-reopen]', modal);
        if (reopenBtn) {
          reopenBtn.onclick = function () {
            var w = window.open(mailtoHref(subject, message), '_blank');
            if (!w) window.location.href = mailtoHref(subject, message);
          };
        }
      });
    }
  }

  /* ---------- 3D-сцена ---------- */
  function showEngineFallback() {
    var fb = $('#ctorFallback');
    if (fb) fb.hidden = false;
    var loading = $('#ctorLoading');
    if (loading) loading.classList.add('is-hidden');
    $$('[data-toggle], [data-view]').forEach(function (b) {
      b.disabled = true;
    });
  }

  function initEngine() {
    var stage = $('#ctorCanvas');
    if (!stage) return;
    if (!window.THREE || !window.Vent3D) {
      showEngineFallback();
      return;
    }
    try {
      engine = new window.Vent3D(stage, {
        view: state.view || 'iso',
        labels: state.options.labels,
        particles: state.options.particles,
        walls: state.options.walls,
        select: true,
        fitMargin: 1.03,
        particleSize: 0.16,
        onSelectRoom: function (id) {
          selectRoom(id, 'scene');
        },
        onHoverRoom: function (id, x, y) {
          showTip(id, x, y);
        }
      });
    } catch (err) {
      engine = null;
      showEngineFallback();
      return;
    }
    var hint = $('#ctorHint');
    if (hint) {
      var hideHint = function () {
        hint.classList.add('is-hidden');
        stage.removeEventListener('pointerdown', hideHint);
      };
      stage.addEventListener('pointerdown', hideHint);
    }
  }

  /* ---------- Запуск ---------- */
  function init() {
    if (!roomsBox || !$('#resultTableBody')) return;
    syncControls();
    renderRooms();
    bindUI();
    initModal();
    initEngine();
    commit();
    window.addEventListener('beforeprint', function () {
      buildPrintSheet();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
