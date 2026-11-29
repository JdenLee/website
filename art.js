/*
 * Background — continuous wireframe environments.
 *
 * Four low-poly wireframe places (built in scenes.js) live in ONE persistent
 * Three.js scene seen through ONE fixed camera:
 *
 *   home  Swiss Alpine valley · experiences  Bruges · projects  Crater Lake
 *   contact  Matterhorn and Zermatt
 *
 * Shared representation. Each environment is converted into its own
 * camera's view space (with the field of view normalised to a common FOV),
 * so every scene is expressed in the same coordinates. Its wires become a
 * pool of line segments and its hidden-line occluders a pool of triangles.
 * Pools are padded to a common size (padding = zero-length, background-coloured wires at a real wire's midpoint, so they hide nothing and grow out of / collapse into points during a morph) and sorted
 * by screen x, so element i of any scene corresponds to element i of every
 * other: any page can morph directly into any other.
 *
 * Transition. Every wire travels from its current position to its
 * destination after a delay that sweeps across the screen (left → right when
 * moving forward in the nav, right → left when moving back) and by depth.
 * Its two endpoints are staggered, so wires stretch and redirect. In flight
 * each vertex is carried by a smooth flow field (the "swoosh"), while the
 * occluder triangles collapse toward their centroids, so the mesh loosens
 * into an open wireframe and closes again as the destination resolves.
 * Colours interpolate per wire. Navigating mid-transition snapshots the
 * current in-between state and continues from there (no snapping).
 *
 * Ambient. Settled scenes animate the geometry itself: a slow wave through
 * meadow/foreground vertices (amplitude authored per scene), rippling water
 * reflections, a drifting boat, and slow changes in wire intensity. The
 * motion is temporally coherent (sums of slow sines) and doesn't loop visibly.
 *
 * Wires only: occluders are drawn in the page background colour.
 * ~30fps, paused with the tab; prefers-reduced-motion → still scenes and
 * instant page switches; no WebGL → plain background, site still works.
 *
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var ORDER = ['home', 'experiences', 'projects', 'contact'];
  var FOV = 45;          // common field of view all scenes are normalised to
  var DUR = 1.45;        // seconds for one element's journey
  var SPREAD = 0.75;     // seconds of sweep delay across the screen
  var STAG = 0.14;       // endpoint stagger (wires stretch in flight)
  var TOTAL = DUR + SPREAD + 0.3 + STAG + 0.1;
  var LIGHT_GAIN = 1.4;  // light theme: wires a little stronger on paper

  var layer = document.getElementById('art');
  function disabled() { window.Art = { show: function () {} }; }
  if (!layer || !window.THREE || !window.Wire || !window.Delaunator) return disabled();

  var canvas = document.createElement('canvas');
  layer.appendChild(canvas);
  var renderer;
  // Colours are given in display (sRGB) values and must match the page exactly.
  if (THREE.ColorManagement) THREE.ColorManagement.enabled = false;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; }
  catch (e) { layer.removeChild(canvas); return disabled(); }

  // ---------------------------------------------------------------------------
  // Helpers
  function hash(n, s) { var x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

  var BG = { dark: hexRgb(Wire.PALETTE.dark.bg), light: hexRgb(Wire.PALETTE.light.bg) };

  // ---------------------------------------------------------------------------
  // Build pools: environment → view space → padded, sorted arrays

  function toPool(id) {
    var env = Wire.build(id), cam = env.cam;
    var f = norm(sub(cam.target, cam.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    var k = Math.tan(FOV * Math.PI / 360) / Math.tan(cam.fov * Math.PI / 360);
    function V(x, y, z) { var d = [x - cam.pos[0], y - cam.pos[1], z - cam.pos[2]]; return [dot(d, r) * k, dot(d, u) * k, -dot(d, f)]; }
    function mix(theme, key, I) {
      var c = hexRgb(Wire.PALETTE[theme][key]), bg = BG[theme], w = clamp(I * (theme === 'light' ? LIGHT_GAIN : 1), 0, 1);
      return [bg[0] + (c[0] - bg[0]) * w, bg[1] + (c[1] - bg[1]) * w, bg[2] + (c[2] - bg[2]) * w];
    }
    var lines = env.lines.concat(env.refl).map(function (l, i) {
      var a = V(l[0], l[1], l[2]), b = V(l[3], l[4], l[5]);
      return { p: a.concat(b), amp: [env.amp(l[0], l[1], l[2]), env.amp(l[3], l[4], l[5])], tag: l[8] || 0,
        cd: mix('dark', l[6], l[7]), cl: mix('light', l[6], l[7]), ph: hash(i, 3) * 6.283 };
    });
    var tris = [];
    for (var t = 0; t < env.occ.length; t += 9) {
      var o = env.occ, p = [];
      for (var j = 0; j < 9; j += 3) p = p.concat(V(o[t + j], o[t + j + 1], o[t + j + 2]));
      tris.push({ p: p, amp: [env.amp(o[t], o[t + 1], o[t + 2]), env.amp(o[t + 3], o[t + 4], o[t + 5]), env.amp(o[t + 6], o[t + 7], o[t + 8])], tag: env.occTag[t / 9] || 0 });
    }
    return { lines: lines, tris: tris, fog: env.fog };
  }

  function sxLine(p) { var z = Math.max(1, -(p[2] + p[5]) / 2); return (p[0] + p[3]) / 2 / z; }
  function sxTri(p) { var z = Math.max(1, -(p[2] + p[5] + p[8]) / 3); return (p[0] + p[3] + p[6]) / 3 / z; }

  var raw = {};
  ORDER.forEach(function (id) { raw[id] = toPool(id); });
  var NL = 0, NT = 0;
  ORDER.forEach(function (id) { NL = Math.max(NL, raw[id].lines.length); NT = Math.max(NT, raw[id].tris.length); });

  // Flat typed-array pool.
  function Pool() {
    this.lp = new Float32Array(NL * 6); this.la = new Float32Array(NL * 2); this.lt = new Uint8Array(NL); this.lph = new Float32Array(NL);
    this.cd = new Float32Array(NL * 3); this.cl = new Float32Array(NL * 3); this.lsx = new Float32Array(NL); this.ldz = new Float32Array(NL);
    this.tp = new Float32Array(NT * 9); this.ta = new Float32Array(NT * 3); this.tt = new Uint8Array(NT); this.tsx = new Float32Array(NT);
    this.fog = [30, 300];
  }
  function pack(id) {
    var R = raw[id], P = new Pool(), i, k, L = R.lines.slice(), T = R.tris.slice();
    while (L.length < NL) {                       // invisible clones
      var c = L[Math.floor(hash(L.length, 7) * R.lines.length)];
      var m = [(c.p[0] + c.p[3]) / 2, (c.p[1] + c.p[4]) / 2, (c.p[2] + c.p[5]) / 2];
      L.push({ p: m.concat(m), amp: c.amp, tag: c.tag, cd: BG.dark, cl: BG.light, ph: c.ph });
    }
    while (T.length < NT) {                       // degenerate triangles
      var ct = T[Math.floor(hash(T.length, 9) * R.tris.length)] || { p: [0, -50, -100, 0, -50, -100, 0, -50, -100], amp: [0, 0, 0], tag: 0 };
      var q = ct.p.slice(0, 3);
      T.push({ p: q.concat(q, q), amp: [0, 0, 0], tag: 0 });
    }
    L.sort(function (a, b) { return sxLine(a.p) - sxLine(b.p); });
    T.sort(function (a, b) { return sxTri(a.p) - sxTri(b.p); });
    for (i = 0; i < NL; i++) {
      var l = L[i];
      for (k = 0; k < 6; k++) P.lp[i * 6 + k] = l.p[k];
      P.la[i * 2] = l.amp[0]; P.la[i * 2 + 1] = l.amp[1]; P.lt[i] = l.tag; P.lph[i] = l.ph;
      for (k = 0; k < 3; k++) { P.cd[i * 3 + k] = l.cd[k]; P.cl[i * 3 + k] = l.cl[k]; }
      P.lsx[i] = sxLine(l.p); P.ldz[i] = -(l.p[2] + l.p[5]) / 2;
    }
    for (i = 0; i < NT; i++) {
      var t = T[i];
      for (k = 0; k < 9; k++) P.tp[i * 9 + k] = t.p[k];
      for (k = 0; k < 3; k++) P.ta[i * 3 + k] = t.amp[k];
      P.tt[i] = t.tag; P.tsx[i] = sxTri(t.p);
    }
    P.fog = R.fog.slice();
    return P;
  }
  var pools = {};
  ORDER.forEach(function (id) { pools[id] = pack(id); });
  raw = null;

  // ---------------------------------------------------------------------------
  // Three.js objects (one persistent scene)

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 3000);
  scene.fog = new THREE.Fog(0x161616, 30, 300);
  var occGeo = new THREE.BufferGeometry();
  var occPos = new THREE.BufferAttribute(new Float32Array(NT * 9), 3);
  occPos.setUsage(THREE.DynamicDrawUsage);
  occGeo.setAttribute('position', occPos);
  var occMat = new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, fog: false });
  var occMesh = new THREE.Mesh(occGeo, occMat);
  occMesh.frustumCulled = false;
  scene.add(occMesh);
  var lineGeo = new THREE.BufferGeometry();
  var linePos = new THREE.BufferAttribute(new Float32Array(NL * 6), 3), lineCol = new THREE.BufferAttribute(new Float32Array(NL * 6), 3);
  linePos.setUsage(THREE.DynamicDrawUsage); lineCol.setUsage(THREE.DynamicDrawUsage);
  lineGeo.setAttribute('position', linePos); lineGeo.setAttribute('color', lineCol);
  var lineMesh = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, fog: true }));
  lineMesh.frustumCulled = false;
  scene.add(lineMesh);

  // ---------------------------------------------------------------------------
  // State

  var src = null, dst = null, current = null, moving = false, tStart = 0, dir = 1;
  var dl = new Float32Array(NL), dt = new Float32Array(NT);
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var dark = true;
  var T0 = 50 + Math.random() * 500;

  function computeDelays() {
    var i;
    for (i = 0; i < NL; i++) {
      var s = clamp(((src.lsx[i] + dst.lsx[i]) / 2 / 1.25 + 1) / 2, 0, 1);
      dl[i] = SPREAD * (dir > 0 ? s : 1 - s) + 0.25 * clamp((src.ldz[i] + dst.ldz[i]) / 2 / 300, 0, 1) + 0.06 * hash(i, 5);
    }
    for (i = 0; i < NT; i++) {
      var s2 = clamp(((src.tsx[i] + dst.tsx[i]) / 2 / 1.25 + 1) / 2, 0, 1);
      dt[i] = SPREAD * (dir > 0 ? s2 : 1 - s2) + 0.06 * hash(i, 6);
    }
  }

  // Flow field carrying vertices in flight (view space, depth-scaled).
  var FL = [0, 0, 0];
  function flow(x, y, z, tau, i) {
    var d = Math.max(4, -z), sx = x / d, sy = y / d;
    FL[0] = d * (0.11 * dir + 0.05 * Math.sin(sy * 7 + tau * 2.2 + i * 0.001));
    FL[1] = d * 0.07 * Math.sin(sx * 5.5 - tau * 1.8 * dir + 1.3);
    FL[2] = -d * 0.04 * Math.sin(sx * 3 + tau);
  }

  // Ambient displacement (view space). amp: authored per vertex; tag: 2 water, 3 boat.
  var AM = [0, 0];
  function ambient(x, z, amp, tag, t, ph) {
    AM[0] = 0; AM[1] = 0;
    if (tag === 3) { AM[0] = 0.35 * Math.sin(t * 0.11); AM[1] = 0.06 * Math.sin(t * 0.8); return; }
    if (tag === 2) { AM[0] = 0.09 * Math.sin(z * 0.7 + t * 1.1 + ph); AM[1] = 0.03 * Math.sin(x * 2 + t * 0.9); return; }
    if (amp) AM[1] = amp * (0.6 * Math.sin(x * 0.35 + z * 0.25 + t * 0.55) + 0.4 * Math.sin(x * 0.13 - z * 0.4 - t * 0.37));
  }

  // Write the current geometry into the GPU buffers.
  function update(tau, t, ambientOn) {
    var lp = linePos.array, lc = lineCol.array, tp = occPos.array, i, e, k;
    var bg = dark ? BG.dark : BG.light;
    for (i = 0; i < NL; i++) {
      var o6 = i * 6;
      var um = moving ? clamp((tau - dl[i] - STAG * 0.5) / DUR, 0, 1) : 1;
      for (e = 0; e < 2; e++) {
        var u = moving ? clamp((tau - dl[i] - e * STAG * hash(i, 11)) / DUR, 0, 1) : 1, w = ease(u), s = Math.sin(Math.PI * u);
        var j = o6 + e * 3;
        var x = src.lp[j] + (dst.lp[j] - src.lp[j]) * w, y = src.lp[j + 1] + (dst.lp[j + 1] - src.lp[j + 1]) * w, z = src.lp[j + 2] + (dst.lp[j + 2] - src.lp[j + 2]) * w;
        if (s > 0.001) { flow(x, y, z, tau, i); x += FL[0] * s; y += FL[1] * s; z += FL[2] * s; }
        if (ambientOn) {
          var a = u < 0.5 ? src.la[i * 2 + e] : dst.la[i * 2 + e], tg = u < 0.5 ? src.lt[i] : dst.lt[i];
          ambient(x, z, a, tg, t, src.lph[i]);
          x += AM[0] * (1 - s); y += AM[1] * (1 - s);
        }
        lp[j] = x; lp[j + 1] = y; lp[j + 2] = z;
      }
      // colour: interpolate, plus a slow change in wire intensity
      var A = dark ? src.cd : src.cl, Bc = dark ? dst.cd : dst.cl, wc = ease(um), fl = ambientOn ? 1 + 0.12 * Math.sin(t * 0.23 + src.lph[i] * 3) : 1;
      for (k = 0; k < 3; k++) {
        var c = A[i * 3 + k] + (Bc[i * 3 + k] - A[i * 3 + k]) * wc;
        c = bg[k] + (c - bg[k]) * fl;
        lc[o6 + k] = c; lc[o6 + 3 + k] = c;
      }
    }
    for (i = 0; i < NT; i++) {
      var ut = moving ? clamp((tau - dt[i]) / DUR, 0, 1) : 1, wt = ease(ut), st = Math.sin(Math.PI * ut);
      var shrink = moving ? Math.pow(Math.abs(1 - 2 * ut), 0.6) : 1;
      var o9 = i * 9, cx = 0, cy = 0, cz = 0, P = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (e = 0; e < 3; e++) {
        var q = o9 + e * 3;
        P[e * 3] = src.tp[q] + (dst.tp[q] - src.tp[q]) * wt;
        P[e * 3 + 1] = src.tp[q + 1] + (dst.tp[q + 1] - src.tp[q + 1]) * wt;
        P[e * 3 + 2] = src.tp[q + 2] + (dst.tp[q + 2] - src.tp[q + 2]) * wt;
        cx += P[e * 3] / 3; cy += P[e * 3 + 1] / 3; cz += P[e * 3 + 2] / 3;
      }
      for (e = 0; e < 3; e++) {
        var px = cx + (P[e * 3] - cx) * shrink, py = cy + (P[e * 3 + 1] - cy) * shrink, pz = cz + (P[e * 3 + 2] - cz) * shrink;
        if (st > 0.001) { flow(px, py, pz, tau, i); px += FL[0] * st; py += FL[1] * st; pz += FL[2] * st; }
        if (ambientOn) {
          var at = ut < 0.5 ? src.ta[i * 3 + e] : dst.ta[i * 3 + e], tt = ut < 0.5 ? src.tt[i] : dst.tt[i];
          ambient(px, pz, at, tt, t, 0);
          px += AM[0] * (1 - st); py += AM[1] * (1 - st);
        }
        tp[o9 + e * 3] = px; tp[o9 + e * 3 + 1] = py; tp[o9 + e * 3 + 2] = pz;
      }
    }
    linePos.needsUpdate = true; lineCol.needsUpdate = true; occPos.needsUpdate = true;
    var g = moving ? ease(tau / TOTAL) : 1, gain = dark ? 1 : 1.35;
    scene.fog.near = src.fog[0] + (dst.fog[0] - src.fog[0]) * g;
    scene.fog.far = (src.fog[1] + (dst.fog[1] - src.fog[1]) * g) * gain;
  }

  // Freeze the current in-between state (without ambient) as a new pool.
  function snapshot(tau) {
    var P = new Pool(), i, k, wasDark = dark;
    update(tau, 0, false);
    P.lp.set(linePos.array); P.tp.set(occPos.array);
    for (i = 0; i < NL; i++) {
      var u = clamp((tau - dl[i]) / DUR, 0, 1), w = ease(u);
      for (k = 0; k < 3; k++) {
        P.cd[i * 3 + k] = src.cd[i * 3 + k] + (dst.cd[i * 3 + k] - src.cd[i * 3 + k]) * w;
        P.cl[i * 3 + k] = src.cl[i * 3 + k] + (dst.cl[i * 3 + k] - src.cl[i * 3 + k]) * w;
      }
      var pick = u < 0.5 ? src : dst;
      P.la[i * 2] = pick.la[i * 2]; P.la[i * 2 + 1] = pick.la[i * 2 + 1]; P.lt[i] = pick.lt[i]; P.lph[i] = src.lph[i];
      P.lsx[i] = sxLine(Array.prototype.slice.call(P.lp, i * 6, i * 6 + 6)); P.ldz[i] = -(P.lp[i * 6 + 2] + P.lp[i * 6 + 5]) / 2;
    }
    for (i = 0; i < NT; i++) {
      var ut = clamp((tau - dt[i]) / DUR, 0, 1), pk = ut < 0.5 ? src : dst;
      for (k = 0; k < 3; k++) P.ta[i * 3 + k] = pk.ta[i * 3 + k];
      P.tt[i] = pk.tt[i]; P.tsx[i] = sxTri(Array.prototype.slice.call(P.tp, i * 9, i * 9 + 9));
    }
    var g = ease(tau / TOTAL);
    P.fog = [src.fog[0] + (dst.fog[0] - src.fog[0]) * g, src.fog[1] + (dst.fog[1] - src.fog[1]) * g];
    dark = wasDark;
    return P;
  }

  // ---------------------------------------------------------------------------
  // Loop

  var running = false, last = 0;
  function theme() {
    dark = document.documentElement.getAttribute('data-theme') !== 'light';
    var rgb = dark ? BG.dark : BG.light, c = new THREE.Color(rgb[0], rgb[1], rgb[2]);
    scene.background = c; scene.fog.color = c; occMat.color = c;
  }
  function render(now) {
    if (!src) return;
    var tau = moving ? (now - tStart) / 1000 : 0;
    if (moving && tau > TOTAL) { src = dst; moving = false; }
    update(tau, now / 1000 + T0, !reduced.matches);
    renderer.render(scene, camera);
  }
  function loop(now) {
    if (reduced.matches && !moving) { running = false; render(now); return; }
    requestAnimationFrame(loop);
    if (now - last < 32) return;          // ~30fps
    last = now;
    render(now);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(layer.clientWidth, layer.clientHeight, false);
    camera.aspect = layer.clientWidth / Math.max(1, layer.clientHeight);
    // Narrow / portrait screens: widen the view so the scene's subject stays in frame.
    var keep = Math.min(16 / 9, Math.max(camera.aspect, 1.15));
    camera.fov = 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * keep / camera.aspect) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    render(performance.now());
  }

  function show(page) {
    if (!pools[page] || page === current) return;
    var now = performance.now();
    if (!current || reduced.matches) {
      src = dst = pools[page];
      moving = false;
    } else {
      var from = moving ? snapshot((now - tStart) / 1000) : dst;
      dir = ORDER.indexOf(page) >= ORDER.indexOf(current) ? 1 : -1;
      src = from; dst = pools[page];
      tStart = now; moving = true;
      computeDelays();
    }
    current = page;
    render(now);
    start();
  }

  theme();
  resize();
  window.addEventListener('resize', resize);
  new MutationObserver(function () { theme(); render(performance.now()); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  var onMotion = function () { start(); };
  if (reduced.addEventListener) reduced.addEventListener('change', onMotion); else if (reduced.addListener) reduced.addListener(onMotion);

  window.Art = { show: show };
})();
