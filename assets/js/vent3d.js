/* ==========================================================================
   Vent3D — интерактивная 3D-схема системы вентиляции (Three.js r149, UMD)
   Строит планировку помещений, воздуховоды, диффузоры, вентустановку и
   анимацию воздушных потоков по данным расчёта.
   ========================================================================== */
(function () {
  'use strict';

  if (!window.THREE) {
    console.warn('Vent3D: Three.js не загружен');
    return;
  }

  var THREE = window.THREE;
  var UP = new THREE.Vector3(0, 1, 0);
  var V3 = function (x, y, z) {
    return new THREE.Vector3(x, y, z);
  };

  var SUPPLY = 0x4fb6ff;
  var SUPPLY_GLOW = 0x86d4ff;
  var EXHAUST = 0xff8a3d;
  var EXHAUST_GLOW = 0xffb264;
  var BOTH = 0x8b7cff;

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function formatNumber(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  /* ---------- Раскладка помещений: squarified treemap ---------- */
  function worstRatio(row, side) {
    var s = 0;
    var rmax = 0;
    var rmin = Infinity;
    for (var i = 0; i < row.length; i++) {
      var a = row[i].area;
      s += a;
      if (a > rmax) rmax = a;
      if (a < rmin) rmin = a;
    }
    if (s <= 0) return Infinity;
    return Math.max((side * side * rmax) / (s * s), (s * s) / (side * side * rmin));
  }

  function squarify(items, x, z, w, d, out) {
    var rest = items.slice();
    var guard = 0;
    while (rest.length && guard++ < 500) {
      var side = Math.min(w, d);
      var row = [rest[0]];
      var i = 1;
      while (i < rest.length) {
        var candidate = row.concat([rest[i]]);
        if (worstRatio(candidate, side) <= worstRatio(row, side)) {
          row = candidate;
          i++;
        } else break;
      }
      var sum = 0;
      for (var k = 0; k < row.length; k++) sum += row[k].area;
      if (w >= d) {
        // вертикальная колонка слева
        var rw = sum / d;
        var zz = z;
        for (var a = 0; a < row.length; a++) {
          var h = row[a].area / rw;
          out.push({ id: row[a].id, x: x, z: zz, w: rw, d: h });
          zz += h;
        }
        x += rw;
        w -= rw;
      } else {
        // горизонтальный ряд сверху
        var rd = sum / w;
        var xx = x;
        for (var b = 0; b < row.length; b++) {
          var ww = row[b].area / rd;
          out.push({ id: row[b].id, x: xx, z: z, w: ww, d: rd });
          xx += ww;
        }
        z += rd;
        d -= rd;
      }
      rest = rest.slice(row.length);
    }
  }

  /**
   * Раскладывает помещения в прямоугольник площадью ~sum(area) с соотношением 1:1.5.
   * @param {Array} rooms [{id, area}]
   * @returns {{W:number, D:number, items:Object}}
   */
  function layoutRooms(rooms, aspect) {
    var total = 0;
    var list = [];
    for (var i = 0; i < rooms.length; i++) {
      var area = Number(rooms[i].area);
      if (!(area > 0)) continue;
      total += area;
      list.push({ id: rooms[i].id, area: area });
    }
    if (!list.length) return { W: 1, D: 1, items: {} };
    var ratio = aspect || 1.5;
    var W = Math.sqrt(total * ratio);
    var D = total / W;
    list.sort(function (a, b) {
      return b.area - a.area;
    });
    var out = [];
    squarify(list, 0, 0, W, D, out);
    var map = {};
    for (var j = 0; j < out.length; j++) map[out[j].id] = out[j];
    return { W: W, D: D, items: map };
  }

  /* ---------- Стандартные диаметры и скорости ---------- */
  var ROUND_DUCTS = [100, 125, 160, 200, 250, 315, 355, 400, 450, 500, 560, 630, 710, 800, 900, 1000, 1120, 1250];
  function roundDuctMm(flow, velocity) {
    if (!(flow > 0)) return 0;
    var area = flow / 3600 / Math.max(1, velocity);
    var d = Math.sqrt((4 * area) / Math.PI) * 1000;
    for (var i = 0; i < ROUND_DUCTS.length; i++) {
      if (ROUND_DUCTS[i] >= d - 0.01) return ROUND_DUCTS[i];
    }
    return Math.ceil(d / 50) * 50;
  }
  function visualRadius(ductMm, isMain) {
    var r = (ductMm / 2000) * 1.72;
    return isMain ? clamp(r, 0.15, 0.34) : clamp(r, 0.07, 0.2);
  }

  /* ---------- Общие геометрии ---------- */
  function createSharedGeometries() {
    return {
      cyl: new THREE.CylinderGeometry(1, 1, 1, 22, 1, false),
      cylOpen: new THREE.CylinderGeometry(1, 1, 1, 22, 1, true),
      sphere: new THREE.SphereGeometry(1, 22, 14),
      box: new THREE.BoxGeometry(1, 1, 1),
      plane: new THREE.PlaneGeometry(1, 1),
      torus: new THREE.TorusGeometry(1, 0.085, 10, 36),
      disc: new THREE.CircleGeometry(1, 32),
      cone: new THREE.ConeGeometry(1, 1, 18),
      boxEdges: new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))
    };
  }

  /* ---------- Текстура передней панели вентустановки ---------- */
  function drawUnitFace(canvas, info) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width;
    var H = canvas.height;
    var s = W / 1150;
    ctx.clearRect(0, 0, W, H);

    // корпус
    var body = ctx.createLinearGradient(0, 0, 0, H);
    body.addColorStop(0, '#f3f6fb');
    body.addColorStop(0.45, '#dfe6f0');
    body.addColorStop(1, '#b7c4d6');
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, W, H);

    // верхний блик
    var gloss = ctx.createLinearGradient(0, 0, W, 0);
    gloss.addColorStop(0, 'rgba(255,255,255,0.55)');
    gloss.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    gloss.addColorStop(1, 'rgba(255,255,255,0.35)');
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, W, 10 * s);

    // секции
    var sec = [
      [26, 26, 348, 628],
      [398, 26, 356, 628],
      [778, 26, 346, 628]
    ];
    for (var i = 0; i < sec.length; i++) {
      var r = sec[i];
      var g = ctx.createLinearGradient(r[0], r[1], r[0] + r[2], r[1] + r[3]);
      g.addColorStop(0, '#e9eef6');
      g.addColorStop(1, '#c3cfdf');
      ctx.fillStyle = g;
      roundRect(ctx, r[0] * s, r[1] * s, r[2] * s, r[3] * s, 18 * s);
      ctx.fill();
      ctx.lineWidth = 2 * s;
      ctx.strokeStyle = 'rgba(52,74,104,0.35)';
      ctx.stroke();
    }

    // --- левая секция: вентиляторы ---
    drawFan(ctx, 128 * s, 320 * s, 84 * s, s);
    drawFan(ctx, 286 * s, 320 * s, 84 * s, s);
    ctx.fillStyle = '#6a7c95';
    ctx.font = '600 ' + 19 * s + 'px Unbounded, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ВЕНТИЛЯТОРЫ', 200 * s, 470 * s);

    // --- средняя секция: рекуператор ---
    ctx.save();
    ctx.translate(576 * s, 300 * s);
    ctx.rotate(Math.PI / 4);
    var dh = 190 * s;
    var dg = ctx.createLinearGradient(-dh, -dh, dh, dh);
    dg.addColorStop(0, '#6fc6ff');
    dg.addColorStop(0.55, '#2e8bff');
    dg.addColorStop(1, '#6a5cf0');
    ctx.fillStyle = dg;
    roundRect(ctx, -dh / 2, -dh / 2, dh, dh, 20 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3 * s;
    roundRect(ctx, -dh / 2 + 9 * s, -dh / 2 + 9 * s, dh - 18 * s, dh - 18 * s, 14 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 2 * s;
    for (var l = -5; l <= 5; l++) {
      var off = l * 22 * s;
      ctx.beginPath();
      ctx.moveTo(-dh / 2 + 16 * s, off);
      ctx.lineTo(dh / 2 - 16 * s, off);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#41546e';
    ctx.font = '600 ' + 20 * s + 'px Unbounded, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('РЕКУПЕРАТОР', 576 * s, 540 * s);
    ctx.fillStyle = '#155eef';
    ctx.font = '700 ' + 34 * s + 'px Unbounded, Arial, sans-serif';
    var eff = info.recovery ? info.recovery + '%' : '—';
    ctx.fillText('КПД ' + eff, 576 * s, 588 * s);

    // --- правая секция: фильтр + автоматика ---
    ctx.fillStyle = '#2a3b55';
    roundRect(ctx, 806 * s, 52 * s, 290 * s, 132 * s, 18 * s);
    ctx.fill();
    ctx.fillStyle = '#7fe0ff';
    ctx.textAlign = 'left';
    ctx.font = '600 ' + 15 * s + 'px Unbounded, Arial, sans-serif';
    ctx.fillText('РАСХОД ВОЗДУХА', 828 * s, 86 * s);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + 42 * s + 'px Unbounded, Arial, sans-serif';
    ctx.fillText(String(info.flow) + ' м³/ч', 828 * s, 142 * s);
    ctx.fillStyle = '#4fe0b6';
    ctx.beginPath();
    ctx.arc(1074 * s, 80 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();

    // фильтр — гофра
    ctx.strokeStyle = '#6f829b';
    ctx.lineWidth = 4 * s;
    ctx.lineJoin = 'round';
    for (var rowF = 0; rowF < 3; rowF++) {
      var y0 = (232 + rowF * 76) * s;
      ctx.beginPath();
      for (var x = 0; x <= 12; x++) {
        var px = (822 + x * 21) * s;
        var py = y0 + (x % 2 === 0 ? 0 : 30 * s);
        if (x === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#41546e';
    ctx.font = '600 ' + 19 * s + 'px Unbounded, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ФИЛЬТР G4 / F7', 951 * s, 508 * s);
    ctx.fillStyle = '#6a7c95';
    ctx.font = '600 ' + 16 * s + 'px Onest, Arial, sans-serif';
    ctx.fillText('СПБ А2 · ' + info.name, 951 * s, 560 * s);
    ctx.fillText('Санкт-Петербург · с 2007 года', 951 * s, 588 * s);

    // нижняя кромка
    ctx.fillStyle = 'rgba(20,34,56,0.55)';
    ctx.fillRect(0, H - 12 * s, W, 12 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 0, W, 4 * s);
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawFan(ctx, cx, cy, r, s) {
    ctx.save();
    var g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#3b5372');
    g.addColorStop(0.65, '#16263d');
    g.addColorStop(1, '#0a1424');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8ea2bc';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
    // лопасти
    ctx.fillStyle = 'rgba(226,236,250,0.9)';
    for (var i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i / 7) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(r * 0.2, -r * 0.09);
      ctx.quadraticCurveTo(r * 0.62, -r * 0.42, r * 0.86, -r * 0.14);
      ctx.quadraticCurveTo(r * 0.7, r * 0.08, r * 0.2, r * 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#dbe6f4';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e8bff';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    // защитная решётка
    ctx.strokeStyle = 'rgba(190,208,230,0.4)';
    ctx.lineWidth = 2 * s;
    for (var k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (k / 3.6), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- Вспомогательные фабрики ---------- */
  function makeSpriteTexture() {
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function createEnvironment(renderer) {
    var pmrem = new THREE.PMREMGenerator(renderer);
    var env = new THREE.Scene();
    env.background = new THREE.Color(0x05080f);
    var geo = new THREE.BoxGeometry(1, 1, 1);
    function panel(color, intensity, pos, scale) {
      var mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.scale.set(scale[0], scale[1], scale[2]);
      env.add(mesh);
    }
    panel(0xffffff, 5.5, [0, 7, 1], [12, 0.1, 12]);
    panel(0x3f8dff, 4.2, [-8, 2, 2], [0.1, 7, 9]);
    panel(0xff9a4d, 2.6, [8, 1.5, 2], [0.1, 6, 8]);
    panel(0xbfd9ff, 2.8, [0, 2.5, 8], [10, 5, 0.1]);
    panel(0x6fa8ff, 1.2, [0, 2, -8], [10, 5, 0.1]);
    var rt = pmrem.fromScene(env, 0.035);
    env.traverse(function (o) {
      if (o.isMesh) o.material.dispose();
    });
    geo.dispose();
    pmrem.dispose();
    return rt;
  }


  /* ======================================================================
     Класс Vent3D
     ====================================================================== */
  function Vent3D(container, options) {
    if (!(this instanceof Vent3D)) return new Vent3D(container, options);
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) throw new Error('Vent3D: контейнер не найден');

    var defaults = {
      compact: false,
      autoRotate: false,
      rotateSpeed: 0.22,
      rotate: true,
      zoom: true,
      pan: true,
      select: true,
      labels: true,
      particles: true,
      walls: true,
      bg: 0x070d19,
      fitMargin: 1.04,
      pixelRatio: 2,
      particleSize: 0.15,
      view: 'iso',
      onSelectRoom: null,
      onHoverRoom: null,
      onReady: null
    };
    this.opts = {};
    for (var k in defaults) {
      if (defaults.hasOwnProperty(k)) this.opts[k] = defaults[k];
    }
    if (options) for (var o in options) if (options[o] !== undefined) this.opts[o] = options[o];

    this.GEO = createSharedGeometries();
    this._disposed = false;
    this._visible = true;
    this._raf = null;
    this._lastTime = 0;
    this._time = 0;
    this._userMoved = false;
    this._model = null;
    this._world = null;
    this._layout = null;
    this._labelsOn = this.opts.labels !== false;
    this._particlesOn = this.opts.particles !== false;
    this._wallsOn = this.opts.walls !== false;
    this._selectedId = null;
    this._hoverId = null;
    this._roomViews = {};
    this._labelItems = [];
    this._fans = [];
    this._paths = [];
    this._points = [];
    this._pointMats = {};
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();
    this._pointers = {};
    this._pointerCount = 0;
    this._pinchDist = 0;
    this._downInfo = null;
    this._dragMode = null;

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._reduceMotion = !!reduceMotion;

    this._orbit = {
      cur: { theta: -0.62, phi: 0.66, radius: 20, target: new THREE.Vector3() },
      goal: { theta: -0.62, phi: 0.66, radius: 20, target: new THREE.Vector3() }
    };
    this._view = this.opts.view || 'iso';
    this._width = 0;
    this._height = 0;
    this._dragging = false;
    this._unitCanvas = null;
    this._unitTex = null;
    this._floorMeshes = [];
    this._fit = { radius: 20, center: new THREE.Vector3(), box: null };

    this._initRenderer();
    this._initScene();
    this._initDOM();
    this._bindEvents();
    this._observe();
  }

  Vent3D.prototype._initRenderer = function () {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (err) {
      this.container.classList.add('v3d--failed');
      throw err;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.opts.pixelRatio || 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(this.opts.bg, 1);
    renderer.domElement.className = 'v3d-canvas';
    renderer.domElement.setAttribute('aria-label', 'Интерактивная 3D-модель системы вентиляции');
    renderer.domElement.setAttribute('role', 'img');
    this.renderer = renderer;
    this.container.appendChild(renderer.domElement);
  };

  Vent3D.prototype._initScene = function () {
    var scene = new THREE.Scene();
    scene.background = new THREE.Color(this.opts.bg);
    scene.fog = new THREE.Fog(this.opts.bg, 40, 120);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
    scene.add(this.camera);

    try {
      this.envRT = createEnvironment(this.renderer);
      scene.environment = this.envRT.texture;
    } catch (err) {
      this.envRT = null;
    }

    this.hemi = new THREE.HemisphereLight(0xd4e5ff, 0x0a1322, 0.5);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffffff, 1.55);
    this.sun.position.set(10, 18, 13);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.width = 2048;
    this.sun.shadow.mapSize.height = 2048;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 90;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 3;
    this.sun.shadow.camera.left = -18;
    this.sun.shadow.camera.right = 18;
    this.sun.shadow.camera.top = 18;
    this.sun.shadow.camera.bottom = -18;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.rim = new THREE.DirectionalLight(0x6fc6ff, 0.55);
    this.rim.position.set(-12, 8, -10);
    scene.add(this.rim);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.42 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.ground.position.y = -0.2;
    scene.add(this.ground);

    this.grid = null;

    this.world = new THREE.Group();
    scene.add(this.world);
  };

  Vent3D.prototype._initDOM = function () {
    this.labelsRoot = document.createElement('div');
    this.labelsRoot.className = 'v3d-labels';
    this.container.appendChild(this.labelsRoot);
  };

  /* ---------- Материалы-помощники ---------- */
  Vent3D.prototype._mat = function (opts) {
    var m = new THREE.MeshStandardMaterial(opts);
    return m;
  };

  /* ======================================================================
     Сборка 3D-сцены по модели
     ====================================================================== */
  Vent3D.prototype.setProject = function (model) {
    if (this._disposed) return;
    this._model = model;
    this._disposeWorld();
    this._resetScene();
    if (!model || !model.rooms || !model.rooms.length) {
      this._renderOnce();
      return;
    }
    this._layout = this._computeLayout(model);
    this._buildPlan();
    this._buildUnit();
    this._buildDucts();
    this._buildParticles();
    this._buildLabels();
    this._applyVisibility();
    this._finalizeScene();
    this._userMoved = false;
    this.setView(this.opts.view || 'iso', true);
    if (typeof this.opts.onReady === 'function') this.opts.onReady(this);
    this._renderOnce();
  };

  Vent3D.prototype._resetScene = function () {
    this._roomViews = {};
    this._labelItems = [];
    this._fans = [];
    this._paths = [];
    this._points = [];
    this._pointMats = {};
    this._selectedId = null;
    this._hoverId = null;
    while (this.labelsRoot.firstChild) this.labelsRoot.removeChild(this.labelsRoot.firstChild);
  };

  Vent3D.prototype._disposeWorld = function () {
    var world = this.world;
    if (!world) return;
    world.traverse(function (obj) {
      if (obj.isMesh || obj.isPoints || obj.isLine || obj.isLineSegments) {
        var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i];
          if (!m) continue;
          if (m.map && m.map.__procedural) m.map.dispose();
          m.dispose();
        }
      }
    });
    while (world.children.length) world.remove(world.children[0]);
  };

  Vent3D.prototype._computeLayout = function (model) {
    var height = clamp(Number(model.height) || 3, 2.2, 8);
    var roomsIn = [];
    var i, r;
    for (i = 0; i < model.rooms.length; i++) {
      r = model.rooms[i];
      var area = Math.max(1, Number(r.area) || 0);
      roomsIn.push({
        id: r.id,
        name: r.name || 'Помещение',
        area: area,
        flowSupply: Math.max(0, Number(r.flowSupply) || 0),
        flowExhaust: Math.max(0, Number(r.flowExhaust) || 0),
        note: r.note || '',
        role: ''
      });
    }
    for (i = 0; i < roomsIn.length; i++) {
      r = roomsIn[i];
      r.role = r.flowSupply > 0 && r.flowExhaust > 0 ? 'both' : r.flowSupply > 0 ? 'supply' : r.flowExhaust > 0 ? 'exhaust' : 'none';
    }
    var lay = layoutRooms(roomsIn, model.aspect || 1.5);
    var W = lay.W;
    var D = lay.D;

    var sumS = 0;
    var sumE = 0;
    for (i = 0; i < roomsIn.length; i++) {
      sumS += roomsIn[i].flowSupply;
      sumE += roomsIn[i].flowExhaust;
    }
    var hasSupply = sumS > 0.5;
    var hasExhaust = sumE > 0.5;
    var mainV = clamp(Number(model.mainVelocity) || 4.5, 3, 6);
    var branchV = clamp(mainV * 0.68, 2.2, 4.2);
    var dS = hasSupply ? roundDuctMm(sumS, mainV) : 0;
    var dE = hasExhaust ? roundDuctMm(sumE, mainV) : 0;
    var rS = hasSupply ? visualRadius(dS, true) : 0;
    var rE = hasExhaust ? visualRadius(dE, true) : 0;

    var xAhu = -2.95;
    var unitLen = 2.3;
    var unitDepth = 1.58;
    var unitH = 1.3;
    var zU = hasSupply ? -(rS + 0.26) : -0.75;
    var zS = hasSupply ? zU : 0;
    var zE = hasExhaust ? D + rE + 0.26 : 0;
    var yDuct = height + 0.46 + Math.max(rS, rE) * 0.95;
    var xS0 = xAhu + 0.84;
    var xE0 = xAhu - 0.42;

    var roomGeom = {};
    var maxXS = -Infinity;
    var maxXE = -Infinity;

    for (i = 0; i < roomsIn.length; i++) {
      r = roomsIn[i];
      var rect = lay.items[r.id];
      var cx = rect.x + rect.w / 2;
      var cz = rect.z + rect.d / 2;
      var g = {
        x: rect.x,
        z: rect.z,
        w: rect.w,
        d: rect.d,
        cx: cx,
        cz: cz,
        minSide: Math.min(rect.w, rect.d)
      };
      g.zT = Math.max(cz, 0.35);
      g.plate = clamp(g.minSide * 0.36, 0.42, 0.92);
      g.xS = null;
      g.xE = null;
      g.rBranchS = 0;
      g.rBranchE = 0;
      if (r.flowSupply > 0) {
        var off = r.flowExhaust > 0 ? Math.min(rect.w * 0.2, 0.8) : 0;
        g.xS = cx - off;
        g.ductS = roundDuctMm(r.flowSupply, branchV);
        g.rBranchS = visualRadius(g.ductS, false);
        if (g.xS > maxXS) maxXS = g.xS;
      }
      if (r.flowExhaust > 0) {
        var offE = r.flowSupply > 0 ? Math.min(rect.w * 0.2, 0.8) : 0;
        g.xE = cx + offE;
        g.ductE = roundDuctMm(r.flowExhaust, branchV);
        g.rBranchE = visualRadius(g.ductE, false);
        if (g.xE > maxXE) maxXE = g.xE;
      }
      roomGeom[r.id] = g;
    }

    return {
      rooms: roomsIn,
      W: W,
      D: D,
      height: height,
      hasSupply: hasSupply,
      hasExhaust: hasExhaust,
      sumS: sumS,
      sumE: sumE,
      dS: dS,
      dE: dE,
      rS: rS,
      rE: rE,
      mainV: mainV,
      branchV: branchV,
      xAhu: xAhu,
      unitLen: unitLen,
      unitDepth: unitDepth,
      unitH: unitH,
      zU: zU,
      zS: zS,
      zE: zE,
      yDuct: yDuct,
      xS0: xS0,
      xE0: xE0,
      xEndS: hasSupply ? Math.max(maxXS, xS0) + 0.34 : 0,
      xEndE: hasExhaust ? Math.max(maxXE, xE0 + 0.5) + 0.34 : 0,
      roomGeom: roomGeom
    };
  };

  Vent3D.prototype._finalizeScene = function () {
    var L = this._layout;
    var box = new THREE.Box3().setFromObject(this.world);
    // исключаем землю и сетку из габаритов
    var center = box.getCenter(new THREE.Vector3());
    var size = box.getSize(new THREE.Vector3());
    var radius = 0.5 * Math.sqrt(size.x * size.x + size.y * size.y + size.z * size.z);

    this._fit.box = box;
    this._fit.center.copy(center);
    this._fit.radius = radius;

    var span = Math.max(size.x, size.z);
    var groundSize = Math.max(60, span * 3.2);
    this.ground.scale.set(groundSize, groundSize, 1);
    this.ground.position.set(center.x, -0.21, center.z);

    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      this.grid.material.dispose();
    }
    var divisions = Math.round(clamp(groundSize / 1.15, 24, 96));
    var grid = new THREE.GridHelper(groundSize, divisions, 0x2c4d80, 0x193156);
    grid.position.set(Math.round(center.x), -0.215, Math.round(center.z));
    grid.material.transparent = true;
    grid.material.opacity = 0.3;
    grid.material.depthWrite = false;
    this.grid = grid;
    this.scene.add(grid);

    // свет и тени
    var S = Math.max(size.x, size.z) * 0.62 + 6;
    this.sun.target.position.set(center.x, 0, center.z);
    this.sun.position.set(center.x + 9, 19, center.z + 13);
    var cam = this.sun.shadow.camera;
    cam.left = -S;
    cam.right = S;
    cam.top = S;
    cam.bottom = -S;
    cam.far = 90;
    cam.updateProjectionMatrix();
    this.sun.shadow.needsUpdate = true;
    this.rim.position.set(center.x - 12, 8, center.z - 10);
    this.rim.target.position.set(center.x, 0, center.z);
    this.rim.target.updateMatrixWorld();

    // туман под размер сцены
    var dist = Math.max(20, radius * 3);
    this.scene.fog.near = dist * 0.95;
    this.scene.fog.far = dist * 2.6;
  };

  /* ---------- Камера: вписать сцену в кадр ---------- */
  Vent3D.prototype._fitRadiusFor = function (theta, phi) {
    var box = this._fit.box;
    if (!box) return 20;
    var center = this._fit.center;
    var w = Math.max(1, this._width);
    var h = Math.max(1, this._height);
    var vfov = (this.camera.fov * Math.PI) / 180;
    var hfov = 2 * Math.atan(Math.tan(vfov / 2) * (w / h));
    var dir = V3(Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta));
    var right = V3().crossVectors(UP, dir);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    var up = V3().crossVectors(dir, right).normalize();
    var xs = [box.min.x, box.max.x];
    var ys = [box.min.y, box.max.y];
    var zs = [box.min.z, box.max.z];
    var need = 0;
    var v = V3();
    for (var i = 0; i < 2; i++)
      for (var j = 0; j < 2; j++)
        for (var k = 0; k < 2; k++) {
          v.set(xs[i], ys[j], zs[k]).sub(center);
          var x = Math.abs(v.dot(right));
          var y = Math.abs(v.dot(up));
          var z = v.dot(dir);
          need = Math.max(need, z + x / Math.tan(hfov / 2), z + y / Math.tan(vfov / 2));
        }
    var margin = this.opts.fitMargin || 1.04;
    if (this._height < 340) margin *= 1.06;
    return need * margin;
  };

  var VIEW_PRESETS = {
    iso: { theta: -0.62, phi: 0.66 },
    isoRight: { theta: 0.55, phi: 0.66 },
    top: { theta: 0, phi: 1.47 },
    front: { theta: 0, phi: 0.26 },
    low: { theta: -0.35, phi: 0.34 }
  };

  Vent3D.prototype._nearestAngle = function (target) {
    var cur = this._orbit.goal.theta;
    var d = target - cur;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return cur + d;
  };

  Vent3D.prototype.setView = function (name, instant) {
    var p = VIEW_PRESETS[name] || VIEW_PRESETS.iso;
    this._view = name;
    var o = this._orbit;
    var theta = this._nearestAngle(p.theta);
    var phi = p.phi;
    var radius = this._fitRadiusFor(theta, phi);
    if (!this._fit.box) radius = 20;
    o.goal.theta = theta;
    o.goal.phi = phi;
    o.goal.radius = radius;
    if (this._fit.box) o.goal.target.copy(this._fit.center);
    if (instant) {
      o.cur.theta = theta;
      o.cur.phi = phi;
      o.cur.radius = radius;
      if (this._fit.box) o.cur.target.copy(this._fit.center);
      this._applyCamera();
    }
  };

  Vent3D.prototype.resetView = function () {
    this.setView(this._view || 'iso');
  };

  Vent3D.prototype._applyCamera = function () {
    var o = this._orbit.cur;
    var c = this.camera;
    var cp = Math.cos(o.phi);
    c.position.set(o.target.x + o.radius * cp * Math.sin(o.theta), o.target.y + o.radius * Math.sin(o.phi), o.target.z + o.radius * cp * Math.cos(o.theta));
    c.lookAt(o.target);
    c.updateMatrixWorld();
  };


  /* ---------- Планировка: плита, полы, стены ---------- */
  Vent3D.prototype._buildPlan = function () {
    var L = this._layout;
    var G = this.GEO;
    var world = this.world;
    var self = this;

    var slabMat = this._mat({ color: 0x0d1729, roughness: 0.82, metalness: 0.28 });
    var slab = new THREE.Mesh(G.box, slabMat);
    slab.scale.set(L.W + 0.36, 0.12, L.D + 0.36);
    slab.position.set(L.W / 2, -0.13, L.D / 2);
    slab.receiveShadow = true;
    world.add(slab);

    // тонкая светящаяся кромка плиты
    var trimMat = new THREE.MeshBasicMaterial({ color: 0x2e8bff, transparent: true, opacity: 0.5 });
    var trim = new THREE.Mesh(G.box, trimMat);
    trim.scale.set(L.W + 0.37, 0.018, L.D + 0.37);
    trim.position.set(L.W / 2, -0.072, L.D / 2);
    world.add(trim);

    this._wallsGroup = new THREE.Group();
    world.add(this._wallsGroup);

    var wallMat = new THREE.MeshStandardMaterial({
      color: 0x9cc4ff,
      transparent: true,
      opacity: 0.075,
      roughness: 0.12,
      metalness: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    var wallOuterMat = wallMat.clone();
    wallOuterMat.opacity = 0.13;
    var edgeMat = new THREE.LineBasicMaterial({ color: 0x8dbaff, transparent: true, opacity: 0.6 });

    function addWall(cx, cz, lenX, lenZ, mat) {
      var wall = new THREE.Mesh(G.box, mat);
      wall.scale.set(lenX, L.height, lenZ);
      wall.position.set(cx, L.height / 2, cz);
      wall.renderOrder = 2;
      var edges = new THREE.LineSegments(G.boxEdges, edgeMat);
      wall.add(edges);
      self._wallsGroup.add(wall);
    }

    // наружные стены
    addWall(L.W / 2, -0.045, L.W + 0.18, 0.09, wallOuterMat);
    addWall(L.W / 2, L.D + 0.045, L.W + 0.18, 0.09, wallOuterMat);
    addWall(-0.045, L.D / 2, 0.09, L.D, wallOuterMat);
    addWall(L.W + 0.045, L.D / 2, 0.09, L.D, wallOuterMat);

    var palette = {
      supply: { color: 0x143459, emissive: 0x1f63b4, intensity: 0.34 },
      exhaust: { color: 0x3a2517, emissive: 0xb85a1c, intensity: 0.34 },
      both: { color: 0x1f2757, emissive: 0x5058d8, intensity: 0.32 },
      none: { color: 0x182234, emissive: 0x223250, intensity: 0.14 }
    };

    this._floorMeshes = [];
    for (var i = 0; i < L.rooms.length; i++) {
      var room = L.rooms[i];
      var g = L.roomGeom[room.id];
      var pal = palette[room.role] || palette.none;
      var floorMat = this._mat({
        color: pal.color,
        emissive: pal.emissive,
        emissiveIntensity: pal.intensity,
        roughness: 0.72,
        metalness: 0.22
      });
      var floor = new THREE.Mesh(G.box, floorMat);
      floor.scale.set(Math.max(0.1, g.w - 0.1), 0.09, Math.max(0.1, g.d - 0.1));
      floor.position.set(g.cx, -0.035, g.cz);
      floor.receiveShadow = true;
      floor.userData.roomId = room.id;
      world.add(floor);
      this._floorMeshes.push(floor);
      this._roomViews[room.id] = {
        floorMat: floorMat,
        baseEmissive: pal.emissive,
        baseIntensity: pal.intensity
      };

      // внутренние стены: правая и нижняя границы помещения
      var rightX = g.x + g.w;
      var bottomZ = g.z + g.d;
      if (rightX < L.W - 0.03) {
        addWall(rightX, g.cz, 0.09, g.d, wallMat);
      }
      if (bottomZ < L.D - 0.03) {
        addWall(g.cx, bottomZ, g.w, 0.09, wallMat);
      }
    }
  };

  /* ---------- Вентустановка ---------- */
  Vent3D.prototype._buildUnit = function () {
    var L = this._layout;
    var G = this.GEO;
    var model = this._model;
    var group = new THREE.Group();
    this.world.add(group);

    var halfLen = L.unitLen / 2;
    var halfDep = L.unitDepth / 2;
    var baseY = 0.14;
    var topY = baseY + L.unitH;
    L.unitTop = topY;
    L.xIn = L.xAhu - halfLen - 0.66;
    L.yIn = 0.98;
    L.yOut = 0.54;

    var casingMat = this._mat({ color: 0xbfcbdb, metalness: 0.7, roughness: 0.3 });
    var skidMat = this._mat({ color: 0x131c2c, metalness: 0.5, roughness: 0.55 });
    var darkMat = this._mat({ color: 0x1a2537, metalness: 0.55, roughness: 0.45 });

    // рама-подставка
    var skid = new THREE.Mesh(G.box, skidMat);
    skid.scale.set(L.unitLen + 0.12, baseY, L.unitDepth + 0.12);
    skid.position.set(L.xAhu, baseY / 2, L.zU);
    skid.castShadow = true;
    skid.receiveShadow = true;
    group.add(skid);

    // корпус
    var casing = new THREE.Mesh(G.box, casingMat);
    casing.scale.set(L.unitLen, L.unitH, L.unitDepth);
    casing.position.set(L.xAhu, baseY + L.unitH / 2, L.zU);
    casing.castShadow = true;
    casing.receiveShadow = true;
    group.add(casing);

    // верхняя крышка с небольшим свесом
    var lid = new THREE.Mesh(G.box, casingMat);
    lid.scale.set(L.unitLen + 0.06, 0.06, L.unitDepth + 0.06);
    lid.position.set(L.xAhu, topY - 0.01, L.zU);
    lid.castShadow = true;
    group.add(lid);

    // передняя панель с отрисованной текстурой
    var canvas = document.createElement('canvas');
    canvas.width = 1150;
    canvas.height = 680;
    var unit = model.unit || {};
    this._unitFaceInfo = {
      name: unit.name || 'ПВУ',
      flow: formatNumber(model.totals && model.totals.unitQ ? model.totals.unitQ : L.sumS + L.sumE),
      recovery: unit.recovery || 0
    };
    drawUnitFace(canvas, this._unitFaceInfo);
    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    tex.__procedural = true;
    this._unitTex = tex;
    this._unitCanvas = canvas;
    var faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.22 });
    var face = new THREE.Mesh(G.plane, faceMat);
    face.scale.set(L.unitLen - 0.14, L.unitH - 0.12, 1);
    face.position.set(L.xAhu, baseY + L.unitH / 2, L.zU + halfDep + 0.006);
    group.add(face);

    // внешние решётки забора и выброса
    function louvre(y, tint, hot) {
      var x0 = L.xAhu - halfLen;
      var r = 0.16;
      var stub = new THREE.Mesh(G.cyl, casingMat);
      stub.rotation.z = Math.PI / 2;
      stub.scale.set(r, 0.62, r);
      stub.position.set(x0 - 0.31, y, L.zU);
      stub.castShadow = true;
      group.add(stub);

      var plate = new THREE.Mesh(G.box, darkMat);
      plate.scale.set(0.07, 0.56, 0.6);
      plate.position.set(x0 - 0.64, y, L.zU);
      plate.castShadow = true;
      group.add(plate);

      for (var i = 0; i < 5; i++) {
        var slat = new THREE.Mesh(G.box, new THREE.MeshStandardMaterial({ color: tint, metalness: 0.8, roughness: 0.3 }));
        slat.scale.set(0.03, 0.045, 0.5);
        slat.position.set(x0 - 0.685, y - 0.2 + i * 0.1, L.zU);
        slat.rotation.z = hot ? -0.35 : 0.35;
        group.add(slat);
      }

      var ring = new THREE.Mesh(G.torus, new THREE.MeshBasicMaterial({ color: tint }));
      ring.rotation.y = Math.PI / 2;
      ring.scale.set(0.3, 0.3, 0.3);
      ring.position.set(x0 - 0.655, y, L.zU);
      group.add(ring);
    }
    louvre(L.yIn, SUPPLY_GLOW, false);
    louvre(L.yOut, EXHAUST_GLOW, true);

    // светодиодный статус на крыше
    var led = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: 0x4fe0b6 }));
    led.scale.set(0.22, 0.02, 0.05);
    led.position.set(L.xAhu + halfLen - 0.32, topY + 0.032, L.zU + halfDep - 0.2);
    group.add(led);
  };

  /* ---------- Воздуховоды, тройники, диффузоры ---------- */
  Vent3D.prototype._buildDucts = function () {
    var L = this._layout;
    var G = this.GEO;
    var self = this;
    var group = new THREE.Group();
    this.world.add(group);
    this._ductGroup = group;

    var ductMat = this._mat({ color: 0xc8d4e4, metalness: 0.92, roughness: 0.23 });
    ductMat.envMapIntensity = 1.25;
    var flangeMat = new THREE.MeshStandardMaterial({
      color: 0xe6eef9,
      metalness: 0.95,
      roughness: 0.26,
      side: THREE.DoubleSide,
      envMapIntensity: 1.25
    });
    var plateMat = this._mat({ color: 0xe3eaf3, metalness: 0.7, roughness: 0.32 });
    var slotMat = this._mat({ color: 0x0d1626, metalness: 0.4, roughness: 0.7 });
    var sleeveS = new THREE.MeshBasicMaterial({ color: SUPPLY });
    var sleeveE = new THREE.MeshBasicMaterial({ color: EXHAUST });
    var ringS = new THREE.MeshBasicMaterial({ color: SUPPLY_GLOW });
    var ringE = new THREE.MeshBasicMaterial({ color: EXHAUST_GLOW });
    var glowS = new THREE.MeshBasicMaterial({ color: SUPPLY, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
    var glowE = new THREE.MeshBasicMaterial({ color: EXHAUST, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
    this._accentMats = { sleeveS: sleeveS, sleeveE: sleeveE, ringS: ringS, ringE: ringE, glowS: glowS, glowE: glowE };

    var q = new THREE.Quaternion();
    var dir = new THREE.Vector3();
    var mid = new THREE.Vector3();

    function pipe(points, radius, opts) {
      opts = opts || {};
      for (var i = 0; i < points.length - 1; i++) {
        var a = points[i];
        var b = points[i + 1];
        dir.subVectors(b, a);
        var len = dir.length();
        if (len < 0.02) continue;
        dir.normalize();
        q.setFromUnitVectors(UP, dir);
        mid.addVectors(a, b).multiplyScalar(0.5);

        var seg = new THREE.Mesh(G.cyl, ductMat);
        seg.position.copy(mid);
        seg.quaternion.copy(q);
        seg.scale.set(radius, len, radius);
        seg.castShadow = true;
        seg.receiveShadow = false;
        group.add(seg);

        if (opts.flanges && len > 0.9) {
          var n = Math.max(1, Math.floor(len / 1.3));
          for (var f = 1; f <= n; f++) {
            var t = f / (n + 1);
            var fl = new THREE.Mesh(G.cylOpen, flangeMat);
            fl.position.copy(a).lerp(b, t);
            fl.quaternion.copy(q);
            fl.scale.set(radius * 1.085, 0.05, radius * 1.085);
            fl.castShadow = true;
            group.add(fl);
          }
        }
      }
      for (var j = 1; j < points.length - 1; j++) {
        var joint = new THREE.Mesh(G.sphere, ductMat);
        joint.position.copy(points[j]);
        joint.scale.setScalar(radius * 1.04);
        joint.castShadow = true;
        group.add(joint);
      }
      if (opts.capEnd) {
        var cap = new THREE.Mesh(G.sphere, ductMat);
        cap.position.copy(points[points.length - 1]);
        cap.scale.set(radius * 1.06, radius * 1.06, radius * 0.5);
        cap.castShadow = true;
        // ориентируем «приплюснутый» торец по последнему сегменту
        var last = points[points.length - 1];
        var prev = points[points.length - 2];
        dir.subVectors(last, prev).normalize();
        cap.quaternion.setFromUnitVectors(UP, dir);
        group.add(cap);
      }
    }

    function diffuser(x, z, plate, r, kind) {
      var yTop = L.height;
      var isEx = kind === 'exhaust';
      var accent = isEx ? ringE : ringS;
      var glow = isEx ? glowE : glowS;
      var sleeve = isEx ? sleeveE : sleeveS;

      // цветная муфта на опуске
      var band = new THREE.Mesh(G.cyl, sleeve);
      band.position.set(x, yTop + 0.32, z);
      band.scale.set(r * 1.14, 0.06, r * 1.14);
      group.add(band);

      // горловина
      var neck = new THREE.Mesh(G.cyl, ductMat);
      neck.position.set(x, yTop + 0.015, z);
      neck.scale.set(r * 1.25, 0.11, r * 1.25);
      neck.castShadow = true;
      group.add(neck);

      // потолочный диффузор
      var plateMesh = new THREE.Mesh(G.box, plateMat);
      plateMesh.scale.set(plate.size, 0.05, plate.size);
      plateMesh.position.set(x, yTop - 0.085, z);
      plateMesh.castShadow = true;
      group.add(plateMesh);

      var slot = new THREE.Mesh(G.box, slotMat);
      slot.scale.set(plate.size * 0.68, 0.02, plate.size * 0.68);
      slot.position.set(x, yTop - 0.113, z);
      group.add(slot);

      var ring = new THREE.Mesh(G.torus, accent);
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(plate.size * 0.35);
      ring.position.set(x, yTop - 0.125, z);
      group.add(ring);

      var disc = new THREE.Mesh(G.disc, glow);
      disc.rotation.x = -Math.PI / 2;
      disc.scale.setScalar(plate.size * 0.33);
      disc.position.set(x, yTop - 0.128, z);
      group.add(disc);

      if (isEx) {
        for (var i = -1; i <= 1; i++) {
          var slat = new THREE.Mesh(G.box, plateMat);
          slat.scale.set(plate.size * 0.5, 0.012, 0.035);
          slat.position.set(x, yTop - 0.132, z + i * plate.size * 0.13);
          group.add(slat);
        }
      }
    }

    // магистраль притока (сзади) и вытяжки (спереди)
    if (L.hasSupply) {
      pipe(
        [V3(L.xS0, L.unitTop, L.zU), V3(L.xS0, L.yDuct, L.zU), V3(L.xEndS, L.yDuct, L.zU)],
        L.rS,
        { flanges: true, capEnd: true }
      );
      var collarS = new THREE.Mesh(G.cyl, casingMatFor(this));
      collarS.position.set(L.xS0, L.unitTop + 0.04, L.zU);
      collarS.scale.set(L.rS * 1.22, 0.08, L.rS * 1.22);
      group.add(collarS);
    }
    if (L.hasExhaust) {
      pipe(
        [V3(L.xE0, L.unitTop, L.zU), V3(L.xE0, L.yDuct, L.zU), V3(L.xE0, L.yDuct, L.zE), V3(L.xEndE, L.yDuct, L.zE)],
        L.rE,
        { flanges: true, capEnd: true }
      );
      var collarE = new THREE.Mesh(G.cyl, casingMatFor(this));
      collarE.position.set(L.xE0, L.unitTop + 0.04, L.zU);
      collarE.scale.set(L.rE * 1.22, 0.08, L.rE * 1.22);
      group.add(collarE);
    }

    // ответвления и диффузоры
    for (var i = 0; i < L.rooms.length; i++) {
      var room = L.rooms[i];
      var g = L.roomGeom[room.id];
      var plate = { size: g.plate };
      if (room.flowSupply > 0 && L.hasSupply) {
        pipe(
          [V3(g.xS, L.yDuct, L.zU), V3(g.xS, L.yDuct, g.zT), V3(g.xS, L.height + 0.07, g.zT)],
          g.rBranchS,
          { flanges: false }
        );
        diffuser(g.xS, g.zT, plate, g.rBranchS, 'supply');
      }
      if (room.flowExhaust > 0 && L.hasExhaust) {
        pipe(
          [V3(g.xE, L.yDuct, L.zE), V3(g.xE, L.yDuct, g.zT), V3(g.xE, L.height + 0.07, g.zT)],
          g.rBranchE,
          { flanges: false }
        );
        diffuser(g.xE, g.zT, plate, g.rBranchE, 'exhaust');
      }
    }
  };

  function casingMatFor(engine) {
    if (!engine._collarMat) engine._collarMat = engine._mat({ color: 0xbfcbdb, metalness: 0.7, roughness: 0.3 });
    return engine._collarMat;
  }


  /* ---------- Частицы воздуха ---------- */
  Vent3D.prototype._buildParticles = function () {
    var L = this._layout;
    var G = this.GEO;
    var self = this;
    var group = new THREE.Group();
    this.world.add(group);
    this._particleGroup = group;

    var tex = makeSpriteTexture();
    tex.__procedural = true;
    var data = { supply: [], exhaust: [] };
    var paths = [];

    function addPath(points, kind, flow) {
      var cum = [0];
      var total = 0;
      for (var i = 0; i < points.length - 1; i++) {
        total += points[i].distanceTo(points[i + 1]);
        cum.push(total);
      }
      if (total < 0.6) return;
      var idx = paths.length;
      paths.push({ points: points, cum: cum, len: total, kind: kind });
      var count = clamp(Math.round(total * 0.78 * (0.65 + Math.min(1, flow / 700) * 0.55)), 5, 78);
      var baseSpeed = kind === 'supply' ? 2.5 : 2.15;
      for (var n = 0; n < count; n++) {
        data[kind].push({
          path: idx,
          t: (n + Math.random() * 0.7) / count,
          speed: baseSpeed * (0.82 + Math.random() * 0.36),
          jx: (Math.random() - 0.5),
          jy: (Math.random() - 0.5),
          jz: (Math.random() - 0.5),
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    for (var i = 0; i < L.rooms.length; i++) {
      var room = L.rooms[i];
      var g = L.roomGeom[room.id];
      if (room.flowSupply > 0 && L.hasSupply) {
        addPath(
          [
            V3(L.xIn - 0.05, L.yIn, L.zU),
            V3(L.xS0, L.yIn, L.zU),
            V3(L.xS0, L.yDuct, L.zU),
            V3(g.xS, L.yDuct, L.zU),
            V3(g.xS, L.yDuct, g.zT),
            V3(g.xS, L.height - 0.02, g.zT)
          ],
          'supply',
          room.flowSupply
        );
      }
      if (room.flowExhaust > 0 && L.hasExhaust) {
        addPath(
          [
            V3(g.xE, L.height - 0.02, g.zT),
            V3(g.xE, L.yDuct, g.zT),
            V3(g.xE, L.yDuct, L.zE),
            V3(L.xE0, L.yDuct, L.zE),
            V3(L.xE0, L.yDuct, L.zU),
            V3(L.xE0, L.yOut, L.zU),
            V3(L.xIn - 0.05, L.yOut, L.zU)
          ],
          'exhaust',
          room.flowExhaust
        );
      }
    }

    // радиус «разброса» частиц внутри трубы (трубы на схеме чуть шире расчётных)
    for (var p = 0; p < paths.length; p++) {
      paths[p].scatter = 0.11;
    }

    var colors = {
      supply: [0.34, 0.72, 1.0],
      exhaust: [1.0, 0.56, 0.26]
    };

    this._points = [];
    ['supply', 'exhaust'].forEach(function (kind) {
      var list = data[kind];
      if (!list.length) return;
      var positions = new Float32Array(list.length * 3);
      var cols = new Float32Array(list.length * 3);
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      var mat = new THREE.PointsMaterial({
        size: self.opts.particleSize * (kind === 'supply' ? 1.0 : 0.92),
        map: tex,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false
      });
      var pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 5;
      group.add(pts);
      self._points.push({ kind: kind, geo: geo, mat: mat, list: list, pos: positions, col: cols, base: colors[kind] });
    });

    this._paths = paths;
    this._updateParticles(0, true);
  };

  Vent3D.prototype._samplePath = function (path, t, out) {
    var cum = path.cum;
    var d = clamp(t, 0, 1) * path.len;
    var i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    var segLen = cum[i] - cum[i - 1] || 1;
    var f = clamp((d - cum[i - 1]) / segLen, 0, 1);
    out.lerpVectors(path.points[i - 1], path.points[i], f);
    return out;
  };

  Vent3D.prototype._updateParticles = function (dt, force) {
    if (!this._points.length) return;
    var v = this._tmpV;
    var paths = this._paths;
    var advance = !this._reduceMotion;

    for (var p = 0; p < this._points.length; p++) {
      var sys = this._points[p];
      var list = sys.list;
      var pos = sys.pos;
      var col = sys.col;
      var base = sys.base;
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var path = paths[it.path];
        if (advance && dt > 0) {
          it.t += (it.speed * dt) / path.len;
          if (it.t >= 1) it.t -= Math.floor(it.t);
        }
        this._samplePath(path, it.t, v);
        var jit = path.scatter || 0.1;
        pos[i * 3] = v.x + it.jx * jit;
        pos[i * 3 + 1] = v.y + it.jy * jit * 0.8;
        pos[i * 3 + 2] = v.z + it.jz * jit;

        var fade = smoothstep(0.0, 0.05, it.t) * (1 - smoothstep(0.93, 1.0, it.t));
        var shimmer = 0.72 + 0.28 * Math.sin(this._time * 5.5 + it.phase);
        var k = fade * shimmer * 1.15;
        col[i * 3] = base[0] * k;
        col[i * 3 + 1] = base[1] * k;
        col[i * 3 + 2] = base[2] * k;
      }
      sys.geo.attributes.position.needsUpdate = true;
      sys.geo.attributes.color.needsUpdate = true;
    }
  };

  /* ---------- HTML-подписи поверх 3D ---------- */
  Vent3D.prototype._buildLabels = function () {
    var L = this._layout;
    var self = this;

    function addLabel(kind, roomId, title, subtitle, pos) {
      var el = document.createElement('div');
      el.className = 'v3d-label v3d-label--' + kind;
      var dot = document.createElement('span');
      dot.className = 'v3d-label__dot';
      var body = document.createElement('span');
      body.className = 'v3d-label__body';
      var b = document.createElement('b');
      b.textContent = title;
      var it = document.createElement('i');
      it.textContent = subtitle;
      body.appendChild(b);
      body.appendChild(it);
      el.appendChild(dot);
      el.appendChild(body);
      self.labelsRoot.appendChild(el);
      self._labelItems.push({ el: el, pos: pos, roomId: roomId, kind: kind, visible: true });
    }

    for (var i = 0; i < L.rooms.length; i++) {
      var room = L.rooms[i];
      var g = L.roomGeom[room.id];
      var parts = [];
      if (room.flowSupply > 0) parts.push('приток ' + formatNumber(room.flowSupply));
      if (room.flowExhaust > 0) parts.push('вытяжка ' + formatNumber(room.flowExhaust));
      var subtitle = Math.round(room.area * 10) / 10 + ' м²' + (parts.length ? ' · ' + parts.join(' / ') + ' м³/ч' : ' · переток');
      addLabel(room.role, room.id, room.name, subtitle, V3(g.cx, L.height + 0.16, g.cz));
    }

    var unit = this._model.unit || {};
    var sub;
    if (this._model.system === 'supply') sub = 'приточная установка';
    else if (this._model.system === 'exhaust') sub = 'вытяжная установка';
    else if (unit.recovery) sub = 'приточно-вытяжная · рекуперация ' + unit.recovery + '%';
    else sub = 'приточно-вытяжная установка';
    addLabel('unit', null, unit.name || 'Вентустановка', sub, V3(L.xAhu, L.unitTop + 0.72, L.zU + 0.4));
  };

  Vent3D.prototype._updateLabels = function () {
    if (!this._labelsOn) return;
    var w = this._width;
    var h = this._height;
    if (!w || !h) return;
    var cam = this.camera;
    var v = this._tmpV2;
    var items = this._labelItems;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      v.copy(it.pos).project(cam);
      var behind = v.z > 1 || v.z < -1;
      var x = (v.x * 0.5 + 0.5) * w;
      var y = (-v.y * 0.5 + 0.5) * h;
      var off = behind || x < -30 || x > w + 30 || y < 10 || y > h - 6;
      if (off) {
        if (it.visible) {
          it.el.style.display = 'none';
          it.visible = false;
        }
        continue;
      }
      if (!it.visible) {
        it.el.style.display = '';
        it.visible = true;
      }
      /* не даём подписи уходить за края сцены (особенно на узких экранах) */
      if (!it.hw) {
        var half = it.el.offsetWidth / 2;
        if (half > 0) it.hw = Math.min(half, Math.max(20, w / 2 - 8));
      }
      var hw = it.hw || 60;
      var lx = x < hw + 6 ? hw + 6 : x > w - hw - 6 ? w - hw - 6 : x;
      it.el.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
  };

  /* ---------- Видимость слоёв, выделение ---------- */
  Vent3D.prototype._applyVisibility = function () {
    if (this._wallsGroup) this._wallsGroup.visible = this._wallsOn;
    if (this._particleGroup) this._particleGroup.visible = this._particlesOn;
    if (this.labelsRoot) this.labelsRoot.style.display = this._labelsOn ? '' : 'none';
  };

  Vent3D.prototype.setOptions = function (partial) {
    if (!partial) return;
    if ('particles' in partial) {
      this._particlesOn = !!partial.particles;
      this.opts.particles = this._particlesOn;
    }
    if ('walls' in partial) {
      this._wallsOn = !!partial.walls;
      this.opts.walls = this._wallsOn;
    }
    if ('labels' in partial) {
      this._labelsOn = !!partial.labels;
      this.opts.labels = this._labelsOn;
    }
    if ('autoRotate' in partial) this.opts.autoRotate = !!partial.autoRotate;
    this._applyVisibility();
    this._renderOnce();
  };

  Vent3D.prototype.getOptions = function () {
    return {
      particles: this._particlesOn,
      walls: this._wallsOn,
      labels: this._labelsOn,
      autoRotate: !!this.opts.autoRotate,
      view: this._view
    };
  };

  Vent3D.prototype._applyRoomVisual = function (id) {
    var view = this._roomViews[id];
    if (!view) return;
    var selected = this._selectedId === id;
    var hovered = this._hoverId === id;
    if (selected) {
      view.floorMat.emissive.setHex(0x2e8bff);
      view.floorMat.emissiveIntensity = 0.95;
      view.floorMat.color.setHex(0x1b4677);
    } else {
      view.floorMat.emissive.setHex(view.baseEmissive);
      view.floorMat.emissiveIntensity = hovered ? view.baseIntensity * 2.8 + 0.2 : view.baseIntensity;
    }
  };

  Vent3D.prototype.selectRoom = function (id) {
    var prev = this._selectedId;
    this._selectedId = id == null ? null : id;
    if (prev != null) this._applyRoomVisual(prev);
    if (this._selectedId != null) this._applyRoomVisual(this._selectedId);
    this._renderOnce();
  };

  Vent3D.prototype.highlightRoom = function (id) {
    var prev = this._hoverId;
    this._hoverId = id == null ? null : id;
    if (prev != null && prev !== this._selectedId) this._applyRoomVisual(prev);
    if (this._hoverId != null && this._hoverId !== this._selectedId) this._applyRoomVisual(this._hoverId);
    this._renderOnce();
  };

  /* ---------- Взаимодействие: орбита, зум, панорама, выбор ---------- */
  Vent3D.prototype._bindEvents = function () {
    var self = this;
    var canvas = this.renderer.domElement;
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this._handlers = {
      down: function (e) {
        self._onPointerDown(e);
      },
      move: function (e) {
        self._onPointerMove(e);
      },
      up: function (e) {
        self._onPointerUp(e, false);
      },
      cancel: function (e) {
        self._onPointerUp(e, true);
      },
      wheel: function (e) {
        self._onWheel(e);
      },
      ctx: function (e) {
        if (self.opts.pan) e.preventDefault();
      },
      leave: function () {
        if (self._pointerCount === 0) self._hoverUpdate(null, 0, 0);
      },
      vis: function () {
        self._lastTime = 0;
      }
    };
    canvas.addEventListener('pointerdown', this._handlers.down);
    canvas.addEventListener('pointermove', this._handlers.move);
    canvas.addEventListener('pointerleave', this._handlers.leave);
    window.addEventListener('pointerup', this._handlers.up);
    window.addEventListener('pointercancel', this._handlers.cancel);
    canvas.addEventListener('wheel', this._handlers.wheel, { passive: false });
    canvas.addEventListener('contextmenu', this._handlers.ctx);
    document.addEventListener('visibilitychange', this._handlers.vis);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (self._disposed || !self._unitCanvas) return;
        drawUnitFace(self._unitCanvas, self._unitFaceInfo);
        if (self._unitTex) self._unitTex.needsUpdate = true;
        self._renderOnce();
      });
    }
  };

  Vent3D.prototype._onPointerDown = function (e) {
    if (e.pointerType === 'mouse' && e.button === 1) return;
    if (e.button === 2 && !this.opts.pan) return;
    var canvas = this.renderer.domElement;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    this._pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    this._pointerCount++;
    this._dragging = true;

    if (this._pointerCount === 1) {
      var mode = e.button === 2 || e.shiftKey ? 'pan' : 'rotate';
      this._downInfo = {
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        time: performance.now(),
        button: e.button,
        mode: mode,
        moved: false
      };
      this.container.classList.add(mode === 'pan' ? 'is-panning' : 'is-dragging');
    } else if (this._pointerCount === 2) {
      var ids = Object.keys(this._pointers);
      var a = this._pointers[ids[0]];
      var b = this._pointers[ids[1]];
      this._pinch = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2
      };
      if (this._downInfo) this._downInfo.moved = true;
    }
    if (e.cancelable) e.preventDefault();
  };

  Vent3D.prototype._onPointerMove = function (e) {
    var p = this._pointers[e.pointerId];
    if (!p) {
      // наведение без нажатия
      if (this.opts.select && !this._dragging) this._hoverUpdate(e.clientX, e.clientY);
      return;
    }
    var dx = e.clientX - p.x;
    var dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    var o = this._orbit;
    var info = this._downInfo;

    if (this._pointerCount === 1 && info) {
      if (Math.hypot(e.clientX - info.x, e.clientY - info.y) > 5) info.moved = true;
      if (info.mode === 'rotate' && this.opts.rotate) {
        o.goal.theta -= dx * 0.0062;
        o.goal.phi = clamp(o.goal.phi + dy * 0.005, 0.1, 1.5);
        this._userMoved = info.moved;
      } else if (info.mode === 'pan' && this.opts.pan) {
        this._pan(dx, dy);
        this._userMoved = info.moved;
      }
    } else if (this._pointerCount === 2 && this._pinch) {
      var ids = Object.keys(this._pointers);
      if (ids.length >= 2) {
        var a = this._pointers[ids[0]];
        var b = this._pointers[ids[1]];
        var dist = Math.hypot(a.x - b.x, a.y - b.y);
        var mx = (a.x + b.x) / 2;
        var my = (a.y + b.y) / 2;
        if (this.opts.zoom && this._pinch.dist > 0 && dist > 0) {
          o.goal.radius = clamp(o.goal.radius * (this._pinch.dist / dist), this._minRadius(), this._maxRadius());
        }
        if (this.opts.pan) this._pan(mx - this._pinch.mx, my - this._pinch.my);
        this._pinch.dist = dist;
        this._pinch.mx = mx;
        this._pinch.my = my;
        this._userMoved = true;
      }
    }
  };

  Vent3D.prototype._onPointerUp = function (e, cancelled) {
    if (!this._pointers[e.pointerId]) return;
    delete this._pointers[e.pointerId];
    this._pointerCount = Math.max(0, this._pointerCount - 1);
    var info = this._downInfo;
    if (this._pointerCount === 0) {
      this._dragging = false;
      this.container.classList.remove('is-dragging', 'is-panning');
      if (info && !info.moved && !cancelled && info.button === 0 && this.opts.select) {
        var id = this._pickRoom(e.clientX, e.clientY);
        this.selectRoom(id);
        if (typeof this.opts.onSelectRoom === 'function') this.opts.onSelectRoom(id);
      }
      this._downInfo = null;
      this._pinch = null;
    } else if (this._pointerCount === 1) {
      // после «щипка» остаётся один палец — продолжаем вращение
      var id2 = Object.keys(this._pointers)[0];
      var pt = this._pointers[id2];
      this._downInfo = {
        x: pt.x,
        y: pt.y,
        time: performance.now(),
        button: 0,
        mode: 'rotate',
        moved: true
      };
      this._pinch = null;
    }
  };

  Vent3D.prototype._pan = function (dx, dy) {
    var o = this._orbit;
    var cam = this.camera;
    var right = this._tmpV.setFromMatrixColumn(cam.matrixWorld, 0);
    var up = this._tmpV2.setFromMatrixColumn(cam.matrixWorld, 1);
    var vfov = (cam.fov * Math.PI) / 180;
    var mpp = (2 * Math.tan(vfov / 2) * o.goal.radius) / Math.max(1, this._height);
    o.goal.target.addScaledVector(right, -dx * mpp).addScaledVector(up, dy * mpp);
    // мягко ограничиваем панораму габаритами сцены
    if (this._fit.box) {
      var b = this._fit.box;
      var c = this._fit.center;
      var sx = Math.max(6, (b.max.x - b.min.x) * 0.6);
      var sz = Math.max(6, (b.max.z - b.min.z) * 0.6);
      o.goal.target.x = clamp(o.goal.target.x, c.x - sx, c.x + sx);
      o.goal.target.z = clamp(o.goal.target.z, c.z - sz, c.z + sz);
      o.goal.target.y = clamp(o.goal.target.y, 0, this._layout ? this._layout.height + 2 : 6);
    }
  };

  Vent3D.prototype._minRadius = function () {
    return Math.max(4, this._fitRadiusFor(this._orbit.goal.theta, this._orbit.goal.phi) * 0.38);
  };
  Vent3D.prototype._maxRadius = function () {
    return this._fitRadiusFor(this._orbit.goal.theta, this._orbit.goal.phi) * 2.5;
  };

  Vent3D.prototype._onWheel = function (e) {
    if (!this.opts.zoom) return;
    e.preventDefault();
    var delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    delta = clamp(delta, -150, 150);
    var o = this._orbit;
    o.goal.radius = clamp(o.goal.radius * Math.exp(delta * 0.0015), this._minRadius(), this._maxRadius());
    this._userMoved = true;
  };

  Vent3D.prototype._pickRoom = function (clientX, clientY) {
    if (!this._floorMeshes || !this._floorMeshes.length) return null;
    var rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    var hits = this._raycaster.intersectObjects(this._floorMeshes, false);
    if (hits.length) return hits[0].object.userData.roomId;
    return null;
  };

  Vent3D.prototype._hoverUpdate = function (clientX, clientY) {
    var id = clientX == null ? null : this._pickRoom(clientX, clientY);
    if (id !== this._hoverId) {
      this.highlightRoom(id);
    }
    if (typeof this.opts.onHoverRoom === 'function') this.opts.onHoverRoom(id, clientX, clientY);
  };

  /* ---------- Размеры, наблюдатели, цикл отрисовки ---------- */
  Vent3D.prototype._observe = function () {
    var self = this;
    this._width = 0;
    this._height = 0;
    this._resize();

    if ('ResizeObserver' in window) {
      this._ro = new ResizeObserver(function () {
        self._resize();
      });
      this._ro.observe(this.container);
    } else {
      this._onWinResize = function () {
        self._resize();
      };
      window.addEventListener('resize', this._onWinResize);
    }

    if ('IntersectionObserver' in window) {
      this._io = new IntersectionObserver(
        function (entries) {
          self._visible = entries[0].isIntersecting;
          self._lastTime = 0;
        },
        { threshold: 0.01 }
      );
      this._io.observe(this.container);
    }

    this._lastTime = 0;
    this._raf = requestAnimationFrame(function (t) {
      self._loop(t);
    });
  };

  Vent3D.prototype._resize = function () {
    var w = this.container.clientWidth;
    var h = this.container.clientHeight;
    if (!w || !h) return;
    var first = !this._width;
    var changed = Math.abs(w - this._width) > 1 || Math.abs(h - this._height) > 1;
    if (!first && !changed) return;
    this._width = w;
    this._height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.opts.pixelRatio || 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this._fit.box) {
      if (!this._userMoved) {
        this.setView(this._view, true);
      } else {
        var fit = this._fitRadiusFor(this._orbit.goal.theta, this._orbit.goal.phi);
        this._orbit.goal.radius = clamp(this._orbit.goal.radius, fit * 0.38, fit * 2.5);
      }
    }
  };

  Vent3D.prototype.resize = function () {
    this._width = 0;
    this._resize();
  };

  Vent3D.prototype._loop = function (now) {
    if (this._disposed) return;
    var self = this;
    this._raf = requestAnimationFrame(function (t) {
      self._loop(t);
    });
    if (!this._visible || document.hidden) {
      this._lastTime = now;
      return;
    }
    if (!this._lastTime) this._lastTime = now;
    var dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;
    this._time += dt;
    this._update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  Vent3D.prototype._update = function (dt) {
    var o = this._orbit;
    if (this.opts.autoRotate && !this._dragging && !this._reduceMotion) {
      o.goal.theta += dt * (this.opts.rotateSpeed || 0.2);
    }
    var k = 1 - Math.exp(-dt * 10);
    o.cur.theta = lerp(o.cur.theta, o.goal.theta, k);
    o.cur.phi = lerp(o.cur.phi, o.goal.phi, k);
    o.cur.radius = lerp(o.cur.radius, o.goal.radius, k);
    o.cur.target.lerp(o.goal.target, k);
    this._applyCamera();
    if (this._particlesOn) this._updateParticles(dt, false);
    this._updateLabels();
  };

  Vent3D.prototype._renderOnce = function () {
    if (this._disposed || !this._width) return;
    this._applyCamera();
    this._updateLabels();
    this.renderer.render(this.scene, this.camera);
  };

  Vent3D.prototype.dispose = function () {
    if (this._disposed) return;
    this._disposed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    if (this._onWinResize) window.removeEventListener('resize', this._onWinResize);
    var canvas = this.renderer.domElement;
    var h = this._handlers;
    if (h) {
      canvas.removeEventListener('pointerdown', h.down);
      canvas.removeEventListener('pointermove', h.move);
      canvas.removeEventListener('pointerleave', h.leave);
      window.removeEventListener('pointerup', h.up);
      window.removeEventListener('pointercancel', h.cancel);
      canvas.removeEventListener('wheel', h.wheel);
      canvas.removeEventListener('contextmenu', h.ctx);
      document.removeEventListener('visibilitychange', h.vis);
    }
    this._disposeWorld();
    for (var key in this.GEO) {
      if (this.GEO[key] && this.GEO[key].dispose) this.GEO[key].dispose();
    }
    if (this.envRT) this.envRT.dispose();
    if (this.ground) {
      this.ground.geometry.dispose();
      this.ground.material.dispose();
    }
    if (this.grid) {
      this.grid.geometry.dispose();
      this.grid.material.dispose();
    }
    this.renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    if (this.labelsRoot && this.labelsRoot.parentNode) this.labelsRoot.parentNode.removeChild(this.labelsRoot);
  };

  Vent3D.helpers = {
    layoutRooms: layoutRooms,
    roundDuctMm: roundDuctMm,
    formatNumber: formatNumber
  };
  window.Vent3D = Vent3D;

})();
