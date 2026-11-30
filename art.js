/*
 * Background — wireframe scenes v3 (morphing canvas).
 *
 * Source pack: wireframes-v3/ (manifest, preview, renderer, README).
 * Each section has a traced wireframe graph (assets/scenes/<key>.json) drawn
 * by wireframe-renderer.js on one persistent canvas:
 *
 *   home         home-alpine-peaks
 *   experiences  experiences-canal-city
 *   projects     projects-crater-lake
 *   contact      contact-matterhorn-village
 *
 * - Transition: on navigation the renderer pairs nearby segments of the two
 *   scenes; matched lines travel to their destination, extras shrink to or
 *   grow from a point (~1.1s, sweeping left → right). An interrupted morph
 *   continues from the last frame on screen.
 * - Loading: the current scene stays visible until the selected graph has
 *   loaded; a response is applied only if that section is still the one
 *   selected (rapid switching ends on the latest choice).
 * - Ambient: the renderer's subtle in-scene loop (setAmbient(true)).
 * - Fit: cover the viewport, with a per-scene focus so each subject stays in
 *   frame on narrow screens.
 * - prefers-reduced-motion: the renderer switches immediately, static wires.
 * - Fallback: if the canvas or a graph can't load (e.g. opened via file://),
 *   the matching static SVG (assets/scenes/<key>.svg) is shown instead.
 *
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var W = 1672, H = 941;
  var SCENES = {
    home: { key: 'home-alpine-peaks', fx: 0.88 },
    experiences: { key: 'experiences-canal-city', fx: 0.62 },
    projects: { key: 'projects-crater-lake', fx: 0.6 },
    contact: { key: 'contact-matterhorn-village', fx: 0.72 }
  };
  var FY = 0.7;
  var BY_KEY = {};
  Object.keys(SCENES).forEach(function (id) { BY_KEY[SCENES[id].key] = SCENES[id]; });

  var layer = document.getElementById('art');
  if (!layer) { window.Art = { show: function () {} }; return; }

  // One wrapper carries the theme's opacity + filter for canvas and fallback alike.
  var ink = document.createElement('div');
  ink.className = 'art-ink';
  layer.appendChild(ink);
  var canvas = document.createElement('canvas');
  ink.appendChild(canvas);
  var fallback = document.createElement('img');
  fallback.alt = '';
  fallback.className = 'art-fallback';
  ink.appendChild(fallback);

  // Cover the viewport; keep the subject (focus x / y) in frame.
  function fit(width, height, key) {
    var f = BY_KEY[key] || { fx: 0.5 };
    var scale = Math.max(width / W, height / H);
    return { scale: scale, offsetX: (width - W * scale) * f.fx, offsetY: (height - H * scale) * FY };
  }

  var renderer = null;
  try {
    if (window.WireframeRenderer && canvas.getContext('2d')) {
      renderer = window.WireframeRenderer.mount(canvas, { fit: fit });
      renderer.setAmbient(true);
    }
  } catch (e) { renderer = null; }

  var graphs = {}, wanted = null, usingFallback = !renderer;

  function load(key) {
    if (!graphs[key]) {
      graphs[key] = fetch('assets/scenes/' + key + '.json').then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
      graphs[key].catch(function () {});
    }
    return graphs[key];
  }

  function showFallback(id) {
    usingFallback = true;
    layer.classList.add('is-static');
    fallback.style.objectPosition = (SCENES[id].fx * 100) + '% ' + (FY * 100) + '%';
    fallback.src = 'assets/scenes/' + SCENES[id].key + '.svg';
  }

  function show(id) {
    if (!SCENES[id]) return;
    wanted = id;
    if (usingFallback) { showFallback(id); return; }
    load(SCENES[id].key).then(function (graph) {
      if (wanted !== id) return;              // superseded by a newer choice
      renderer.setScene(SCENES[id].key, graph);
      warm();
    }, function () {
      if (wanted === id) showFallback(id);
    });
  }

  // After the first scene is up, fetch the others so switches start at once.
  var warmed = false;
  function warm() {
    if (warmed) return;
    warmed = true;
    setTimeout(function () { Object.keys(SCENES).forEach(function (id) { load(SCENES[id].key); }); }, 600);
  }

  window.Art = { show: show };
})();
