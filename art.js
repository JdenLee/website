/*
 * Background — wireframe scenes (approved SVG artwork).
 *
 * Each page shows one SVG from assets/scenes/, used exactly as supplied
 * (colours, proportions, composition). The source pack, with its manifest,
 * preview and extraction report, is kept in work/wireframe-assets/.
 *
 *   home         home-alpine-peaks.svg
 *   experiences  experiences-canal-city.svg
 *   projects     projects-crater-lake.svg
 *   contact      contact-matterhorn-village.svg
 *
 * Behaviour:
 *   - Fitting: the SVG covers the viewport (object-fit: cover). Each scene
 *     has a focus x so its main subject stays in frame on narrow screens.
 *   - Crossfade: switching pages fades directly from the current scene to
 *     the selected one. The incoming image is loaded and decoded first, and
 *     the outgoing scene stays visible until it's ready, so there's no blank
 *     flash. During rapid switching only the latest choice is shown.
 *   - Ambient: a slow drift and a gentle opacity variation (CSS, styles.css).
 *   - prefers-reduced-motion: static artwork and immediate switches (CSS).
 *
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var SCENES = {
    home: { src: 'assets/scenes/home-alpine-peaks.svg', fx: '88%' },
    experiences: { src: 'assets/scenes/experiences-canal-city.svg', fx: '62%' },
    projects: { src: 'assets/scenes/projects-crater-lake.svg', fx: '60%' },
    contact: { src: 'assets/scenes/contact-matterhorn-village.svg', fx: '72%' }
  };

  var layer = document.getElementById('art');
  if (!layer) { window.Art = { show: function () {} }; return; }

  var nodes = {}, ready = {}, wanted = null, active = null, preloaded = false;

  // Create a scene layer and start loading its SVG. ready[id] resolves once
  // the image is decoded (or failed — then the switch still happens).
  function node(id) {
    if (nodes[id]) return nodes[id];
    var wrap = document.createElement('div');
    wrap.className = 'art-scene';
    wrap.setAttribute('data-scene', id);
    wrap.style.setProperty('--fx', SCENES[id].fx);
    var img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    ready[id] = new Promise(function (resolve) {
      img.onload = function () {
        if (img.decode) img.decode().then(resolve, resolve); else resolve();
      };
      img.onerror = resolve;
    });
    img.src = SCENES[id].src;
    wrap.appendChild(img);
    layer.appendChild(wrap);
    nodes[id] = wrap;
    return wrap;
  }

  function activate(id) {
    if (active === id) return;
    Object.keys(nodes).forEach(function (k) { nodes[k].classList.toggle('is-active', k === id); });
    active = id;
  }

  function show(id) {
    if (!SCENES[id]) return;
    wanted = id;
    node(id);
    ready[id].then(function () {
      if (wanted === id) activate(id);
      // After the first scene is up, quietly load the rest for instant switches.
      if (!preloaded) {
        preloaded = true;
        setTimeout(function () { Object.keys(SCENES).forEach(node); }, 400);
      }
    });
  }

  window.Art = { show: show };
})();
