/* ==========================================================================
   Мини-3D-сцена на первом экране главной страницы (офис, ПВУ с рекуперацией)
   ========================================================================== */
(function () {
  'use strict';

  function init() {
    var host = document.getElementById('hero3d');
    if (!host) return;
    var fallback = document.querySelector('[data-hero-fallback]');

    function fail() {
      host.classList.add('is-failed');
      if (fallback) fallback.hidden = false;
    }

    if (!window.THREE || !window.Vent3D) {
      fail();
      return;
    }

    // Пример расчёта: офис 188 м², высота 3,2 м, ПВУ с рекуперацией 80 %
    var model = {
      height: 3.2,
      system: 'both',
      mainVelocity: 4.5,
      aspect: 1.5,
      totals: { unitQ: 2000 },
      unit: { name: 'ПВУ-2000', recovery: 80 },
      rooms: [
        { id: 'open', name: 'Open space', area: 96, flowSupply: 1014, flowExhaust: 1014 },
        { id: 'meet', name: 'Переговорная', area: 26, flowSupply: 275, flowExhaust: 275 },
        { id: 'cab', name: 'Кабинет', area: 18, flowSupply: 190, flowExhaust: 190 },
        { id: 'hall', name: 'Холл', area: 28, flowSupply: 197, flowExhaust: 0 },
        { id: 'coffee', name: 'Кофепоинт', area: 12, flowSupply: 0, flowExhaust: 127 },
        { id: 'wc', name: 'Санузел', area: 8, flowSupply: 0, flowExhaust: 225 }
      ]
    };

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      host.classList.add('v3d-embed');
      var scene = new window.Vent3D(host, {
        view: 'iso',
        labels: true,
        particles: true,
        walls: true,
        select: false,
        zoom: false,
        pan: false,
        rotate: true,
        autoRotate: !reduce,
        rotateSpeed: 0.16,
        fitMargin: 1.12,
        particleSize: 0.14,
        pixelRatio: 1.75,
        onReady: function () {
          if (fallback) fallback.hidden = true;
        }
      });
      scene.setProject(model);
      if (fallback) fallback.hidden = true;
      window.__heroScene = scene;
    } catch (err) {
      fail();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
