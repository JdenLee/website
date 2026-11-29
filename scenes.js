/*
 * Wireframe environments — art-directed low-poly 3D, rendered as wires only.
 *
 * Each environment is real 3D geometry (Three.js):
 *   - terrain: hand-placed peaks / calderas / meadows define a height field;
 *     it is sampled sparsely in screen-depth space (with extra points on
 *     authored summits and ridges) and Delaunay-triangulated → low-poly mesh
 *   - architecture: houses, belfry, bridge, boat, chalets authored as simple
 *     3D solids with explicitly chosen edges (no triangulation diagonals)
 *   - wires only: every surface is drawn in the page background colour
 *     purely as an occluder (hidden-line removal); colour lives in the edges
 *   - edge intensity: crease angle between adjacent faces (Blender-like
 *     feature edges) + fog toward the background colour for depth
 *
 * Used by art.js (the site background) and studio/wire.html (standalone viewer).
 *
 * window.Wire = { ENVS, build(id) -> env, PALETTE }
 * env = { cam, fog, lines: [[ax,ay,az,bx,by,bz,colorKey,intensity,tag]], refl: [...], occ: [triangle coords], occTag: [tag per triangle], amp(x,y,z) }
 * tags: 0 static · 2 water reflection (ripples) · 3 boat (drifts). amp(x,y,z) = ambient wave amplitude at a world point.
 */
(function () {
  'use strict';

  var PALETTE = {
    dark: {
      bg: '#161616', snow: '#d8d3c6', ridge: '#aaa69d', rock: '#7486a3', far: '#6d7998', lav: '#8d85ae',
      sage: '#7e967a', olive: '#8e9466', ochre: '#bf9d6b', gold: '#c9ae78', stone: '#9b968c', water: '#6c86ab'
    },
    light: {
      bg: '#f4f2ec', snow: '#857f72', ridge: '#7a756c', rock: '#5a6c8c', far: '#7884a2', lav: '#7568a2',
      sage: '#5d7a56', olive: '#727842', ochre: '#9c7a43', gold: '#9f8140', stone: '#7b766b', water: '#5476a6'
    }
  };

  // ---------------------------------------------------------------------------
  // helpers
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(x, y, s) { var h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
  function noise2(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm2(x, y, s) { return noise2(x, y, s) * 0.6 + noise2(x * 2.1, y * 2.1, s + 7) * 0.3 + noise2(x * 4.3, y * 4.3, s + 13) * 0.1; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  // ---------------------------------------------------------------------------
  // Builder

  function Builder(cam, aspect, seed) {
    this.cam = cam; this.aspect = aspect; this.rand = rng(seed);
    this.lines = []; this.refl = []; this.occ = []; this.occTag = []; this.tag = 0;
    this.tanH = Math.tan(cam.fov * Math.PI / 360);
  }
  var B = Builder.prototype;
  B.r = function (a, b) { return a + (b - a) * this.rand(); };
  // Author in screen space for a level camera: (sx, sy) in 0..1, at a depth.
  B.S = function (sx, sy, depth) {
    var c = this.cam.pos;
    return [c[0] + (sx - 0.5) * 2 * this.tanH * (16 / 9) * depth, c[1] + (0.5 - sy) * 2 * this.tanH * depth, c[2] - depth];
  };
  B.seg = function (a, b, c, i) { this.lines.push([a[0], a[1], a[2], b[0], b[1], b[2], c, i, this.tag]); };
  B.rseg = function (a, b, c, i) { this.refl.push([a[0], a[1], a[2], b[0], b[1], b[2], c, i, this.tag === 3 ? 3 : 2]); };
  B.poly = function (pts, c, i, closed) {
    for (var k = 1; k < pts.length; k++) this.seg(pts[k - 1], pts[k], c, i);
    if (closed) this.seg(pts[pts.length - 1], pts[0], c, i);
  };
  B.tri = function (a, b, c) { this.occ.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.occTag.push(this.tag); };
  B.quad = function (a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); };
  B.fan = function (pts) { for (var k = 1; k < pts.length - 1; k++) this.tri(pts[0], pts[k], pts[k + 1]); };

  // Low-poly terrain from a height field.
  // o: { zNear, zFar, s0, s1, n, h(x,z), imp(x,z,y,depth), color(x,y,z,depth,slope), extra: [[x,z]], skip(tri pts), base, gain }
  B.terrain = function (o) {
    var c = this.cam.pos, pts = [], uv = [], k, x, z, y, depth, s, v;
    var self = this;
    function add(s2, v2) {
      var d2 = o.zNear * Math.pow(o.zFar / o.zNear, v2);
      var X = c[0] + s2 * d2, Z = c[2] - d2;
      pts.push([X, o.h(X, Z), Z]); uv.push(s2, v2 * 1.6);
    }
    // frame of the sampling domain so the mesh covers the view
    for (k = 0; k <= 14; k++) { add(o.s0 + (o.s1 - o.s0) * k / 14, 0); add(o.s0 + (o.s1 - o.s0) * k / 14, 1); }
    for (k = 1; k < 10; k++) { add(o.s0, k / 10); add(o.s1, k / 10); }
    // authored points (summits, ridges, shorelines)
    (o.extra || []).forEach(function (p) {
      var d3 = c[2] - p[1];
      if (d3 <= o.zNear || d3 >= o.zFar) return;
      var s3 = (p[0] - c[0]) / d3, v3 = Math.log(d3 / o.zNear) / Math.log(o.zFar / o.zNear);
      if (s3 < o.s0 || s3 > o.s1) return;
      pts.push([p[0], o.h(p[0], p[1]), p[1]]); uv.push(s3, v3 * 1.6);
    });
    var tries = 0;
    while (pts.length < o.n && tries++ < o.n * 40) {
      v = this.rand(); s = o.s0 + (o.s1 - o.s0) * this.rand();
      depth = o.zNear * Math.pow(o.zFar / o.zNear, v);
      x = c[0] + s * depth; z = c[2] - depth; y = o.h(x, z);
      if (this.rand() > o.imp(x, z, y, depth)) continue;
      pts.push([x, y, z]); uv.push(s, v * 1.6);
    }
    var tris = new Delaunator(Float64Array.from(uv)).triangles;
    var keep = [], normals = [], edges = {};
    for (k = 0; k < tris.length; k += 3) {
      var a = pts[tris[k]], b = pts[tris[k + 1]], d = pts[tris[k + 2]];
      if (o.skip && o.skip(a, b, d)) continue;
      var n = norm(cross(sub(b, a), sub(d, a)));
      if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
      var ti = keep.length;
      keep.push([tris[k], tris[k + 1], tris[k + 2]]); normals.push(n);
      this.tri(a, b, d);
      [[tris[k], tris[k + 1]], [tris[k + 1], tris[k + 2]], [tris[k + 2], tris[k]]].forEach(function (e) {
        var key = e[0] < e[1] ? e[0] + '_' + e[1] : e[1] + '_' + e[0];
        (edges[key] = edges[key] || { a: e[0], b: e[1], t: [] }).t.push(ti);
      });
    }
    Object.keys(edges).forEach(function (key) {
      var e = edges[key], pa = pts[e.a], pb = pts[e.b], crease;
      if (e.t.length === 2) {
        var n1 = normals[e.t[0]], n2 = normals[e.t[1]];
        crease = Math.acos(clamp(n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2], -1, 1));
      } else crease = 0.6;
      var mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2, mz = (pa[2] + pb[2]) / 2;
      var slope = Math.abs(pa[1] - pb[1]) / (Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) || 1);
      var dep = c[2] - mz;
      var col = o.color(mx, my, mz, dep, slope);
      if (!col) return;
      var I = (o.base || 0.3) + (o.gain || 0.7) * smooth(0.05, 0.7, crease);
      if (o.nearD && dep < o.nearD) I *= 0.55 + 0.45 * dep / o.nearD;
      if (e.t.length === 1) I = Math.max(I, o.edgeI || 0.55);
      self.seg(pa, pb, col, clamp(I * (col === 'snow' ? 1.1 : 1), 0, 1));
    });
    return pts;
  };

  // Peak: radial ridged cone. Returns h(x,z) contribution.
  function peakFn(p) {
    return function (x, z) {
      var dx = x - p.x, dz = (z - p.z) * (p.sz || 1), d = Math.hypot(dx, dz) / p.r;
      if (d >= 1) return -Infinity;
      var a = Math.atan2(dz, dx);
      d *= 1 + (p.wob == null ? 0.16 : p.wob) * Math.sin(a * (p.k || 5) + p.ph) + 0.08 * noise2(x * 0.15, z * 0.15, p.ph * 10);
      if (d >= 1) return p.floor == null ? 0 : p.floor;
      return p.h * Math.pow(1 - d, p.e || 1.5);
    };
  }
  function maxOf(fns, base) {
    return function (x, z) { var m = base(x, z); for (var i = 0; i < fns.length; i++) { var v = fns[i](x, z); if (v > m) m = v; } return m; };
  }

  // Explicit-edge architecture --------------------------------------------------
  // House in a local frame: origin = facade bottom-left corner, u = along
  // facade, w = into the building, up = +y. roof: 'step' | 'gable' | 'side'.
  B.house = function (o) {
    var self = this, O = o.origin, U = o.u, Wv = o.w, w = o.width, H = o.height, D = o.depth, R = o.roofH, col = o.color, I = o.I || 0.7;
    function P(u, v, ww) { return [O[0] + U[0] * u + Wv[0] * ww, O[1] + v, O[2] + U[2] * u + Wv[2] * ww]; }
    var front = [], k;
    if (o.roof === 'step') {
      var steps = o.steps || 4;
      front.push(P(0, 0, 0), P(0, H, 0));
      for (k = 0; k < steps; k++) {
        var uu = (w / 2) * k / steps * 0.92, vv = H + R * k / steps;
        front.push(P(uu, vv, 0), P(uu, vv + R / steps, 0));
      }
      front.push(P(w / 2 - w * 0.05, H + R, 0), P(w / 2 + w * 0.05, H + R, 0));
      for (k = steps - 1; k >= 0; k--) {
        var u2 = w - (w / 2) * k / steps * 0.92, v2 = H + R * k / steps;
        front.push(P(u2, v2 + R / steps, 0), P(u2, v2, 0));
      }
      front.push(P(w, H, 0), P(w, 0, 0));
    } else if (o.roof === 'gable') {
      front.push(P(0, 0, 0), P(0, H, 0), P(w / 2, H + R, 0), P(w, H, 0), P(w, 0, 0));
    } else {
      front.push(P(0, 0, 0), P(0, H, 0), P(w, H, 0), P(w, 0, 0));
    }
    this.poly(front, col, I);
    // occluders: walls + gable + roof
    this.quad(P(0, 0, 0), P(w, 0, 0), P(w, H, 0), P(0, H, 0));
    this.quad(P(0, 0, D), P(w, 0, D), P(w, H, D), P(0, H, D));
    this.quad(P(0, 0, 0), P(0, 0, D), P(0, H, D), P(0, H, 0));
    this.quad(P(w, 0, 0), P(w, 0, D), P(w, H, D), P(w, H, 0));
    // visible side (the u=0 or u=w side nearest the camera) — edges
    var sideU = o.sideU == null ? 0 : o.sideU;
    this.seg(P(sideU, H, 0), P(sideU, H, D), col, I * 0.75);
    this.seg(P(sideU, 0, D), P(sideU, H, D), col, I * 0.5);
    if (o.roof === 'side') {
      this.quad(P(0, H, 0), P(w, H, 0), P(w, H + R, D / 2), P(0, H + R, D / 2));
      this.quad(P(0, H, D), P(w, H, D), P(w, H + R, D / 2), P(0, H + R, D / 2));
      this.tri(P(0, H, 0), P(0, H + R, D / 2), P(0, H, D)); this.tri(P(w, H, 0), P(w, H + R, D / 2), P(w, H, D));
      this.seg(P(0, H + R, D / 2), P(w, H + R, D / 2), col, I * 0.8);
      this.seg(P(sideU, H, 0), P(sideU, H + R, D / 2), col, I * 0.7);
      this.seg(P(sideU, H + R, D / 2), P(sideU, H, D), col, I * 0.5);
    } else {
      var ap = P(w / 2, H + R, 0), apB = P(w / 2, H + R, D);
      this.tri(P(0, H, 0), ap, P(w, H, 0)); this.tri(P(0, H, D), apB, P(w, H, D));
      this.quad(P(0, H, 0), ap, apB, P(0, H, D)); this.quad(P(w, H, 0), ap, apB, P(w, H, D));
      this.seg(ap, apB, col, I * 0.75);
      this.seg(P(sideU, H, D), apB, col, I * 0.45);
      // a few roof-plane wires (Blender-like quad edges)
      for (k = 1; k <= 2; k++) { var t = k / 3; this.seg(P(sideU === 0 ? w / 2 * t : w - w / 2 * t, H + R * t, 0), P(sideU === 0 ? w / 2 * t : w - w / 2 * t, H + R * t, D), col, I * 0.25); }
    }
    if (o.chimney) {
      var cu = o.chimney * w, ch = H + R * (o.roof === 'side' ? 0.8 : 0.6);
      this.poly([P(cu, ch, D * 0.5), P(cu, ch + R * 0.7, D * 0.5), P(cu + w * 0.08, ch + R * 0.7, D * 0.5), P(cu + w * 0.08, ch, D * 0.5)], col, I * 0.8);
    }
    // windows: a sparse matrix of rectangles on the facade
    if (o.noWindows) return front;
    var rows = Math.max(1, Math.floor((H - 1.5) / 2.6)), cols = w > 5.5 ? 3 : 2, ww = Math.min(0.9, w / (cols * 2.4)), wh = 1.3;
    for (var r2 = 0; r2 < rows; r2++) {
      var vy = 1.2 + r2 * (H - 1.6) / rows + 0.4;
      for (var c2 = 0; c2 < cols; c2++) {
        if (this.rand() < 0.12) continue;
        var cu2 = w * (c2 + 1) / (cols + 1);
        this.poly([P(cu2 - ww / 2, vy, -0.02), P(cu2 + ww / 2, vy, -0.02), P(cu2 + ww / 2, vy + wh, -0.02), P(cu2 - ww / 2, vy + wh, -0.02)], o.wcol || col, I * 0.45, true);
      }
    }
    if (o.roof !== 'side') { var gv = H + R * 0.35; this.poly([P(w / 2 - 0.35, gv, -0.02), P(w / 2 + 0.35, gv, -0.02), P(w / 2 + 0.35, gv + 0.9, -0.02), P(w / 2 - 0.35, gv + 0.9, -0.02)], o.wcol || col, I * 0.4, true); }
    return front;
  };

  // Conifer: two stacked low-poly cones.
  B.conifer = function (p, h, col, I) {
    var self = this, rad = h * 0.28, n = 5, k, a0 = this.r(0, 6.28);
    [[0, h * 0.55, rad], [h * 0.35, h, rad * 0.7]].forEach(function (tier) {
      var apex = [p[0], p[1] + tier[1], p[2]], ring = [];
      for (k = 0; k < n; k++) { var a = a0 + k / n * Math.PI * 2; ring.push([p[0] + Math.cos(a) * tier[2], p[1] + tier[0], p[2] + Math.sin(a) * tier[2]]); }
      for (k = 0; k < n; k++) { self.seg(apex, ring[k], col, I); self.seg(ring[k], ring[(k + 1) % n], col, I * 0.6); self.tri(apex, ring[k], ring[(k + 1) % n]); }
    });
    this.seg(p, [p[0], p[1] + h * 0.2, p[2]], col, I * 0.6);
  };

  // ===========================================================================
  // ENVIRONMENTS

  // HOME — Swiss Alpine valley -------------------------------------------------
  function home(aspect) {
    var cam = { pos: [0, 4, 0], target: [0, 4.2, -100], fov: 40 };
    var b = new Builder(cam, aspect, 11), S = function (sx, sy, d) { return b.S(sx, sy, d); };
    function pk(sx, sy, d, r, e, ph) { var p = S(sx, sy, d); return { x: p[0], z: p[2], h: p[1], r: r, e: e || 1.4, ph: ph || sx * 9 }; }
    var peaks = [
      // right massif
      pk(0.868, 0.265, 120, 46, 1.25), pk(0.815, 0.305, 118, 30), pk(0.96, 0.3, 124, 32), pk(0.76, 0.37, 112, 28), pk(1.04, 0.33, 130, 30),
      // left peaks
      pk(0.068, 0.375, 105, 34, 1.3), pk(0.02, 0.39, 108, 26), pk(0.15, 0.44, 100, 26), pk(0.2, 0.48, 92, 24),
      // distant centre
      pk(0.36, 0.49, 190, 34), pk(0.43, 0.47, 200, 36), pk(0.5, 0.49, 195, 30), pk(0.6, 0.47, 180, 34), pk(0.66, 0.45, 165, 30),
      // middle ridges stepping down into the valley
      pk(0.27, 0.55, 62, 34, 1.7), pk(0.72, 0.54, 70, 40, 1.7), pk(0.92, 0.5, 64, 36, 1.6), pk(0.05, 0.53, 60, 30, 1.7),
      // foreground meadow knolls
      pk(0.1, 0.64, 24, 26, 2.2), pk(0.87, 0.73, 16, 18, 2.2), pk(0.5, 0.78, 14, 14, 2.4)
    ].map(function (p) { p.floor = -Infinity; return p; });
    var extra = [];
    peaks.forEach(function (p) {
      extra.push([p.x, p.z]);
      for (var k = 0; k < 5; k++) { var a = p.ph + k * 1.26, rr = p.r * (0.25 + 0.2 * (k % 2)); extra.push([p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr]); }
    });
    var h = maxOf(peaks.map(peakFn), function (x, z) { return -2 + 0.6 * fbm2(x * 0.05, z * 0.05, 3); });
    var snowY = S(0.5, 0.36, 115)[1];
    b.terrain({
      zNear: 6, zFar: 320, s0: -1.25, s1: 1.25, n: 950, h: h, extra: extra, base: 0.18, gain: 0.82,
      nearD: 45, imp: function (x, z, y, d) { var hi = clamp((y + 2) / 25, 0, 1); return (d < 45 ? 0.07 : 0.55) * (0.35 + 0.65 * hi); },
      color: function (x, y, z, d, slope) {
        if (y > snowY) return 'snow';
        if (d < 42 && y < 6) return slope < 0.12 ? 'olive' : 'sage';
        if (d > 160) return 'lav';
        return slope > 0.5 ? 'ridge' : 'rock';
      }
    });
    var amp = function (x, y, z) { var d = cam.pos[2] - z; return d < 75 && y < 8 ? 0.06 + 0.4 * (1 - d / 75) : y > snowY ? 0.05 : 0; };
    return { cam: cam, fog: [30, 330], lines: b.lines, refl: b.refl, occ: b.occ, occTag: b.occTag, amp: amp };
  }

  // EXPERIENCES — Bruges canal ---------------------------------------------------
  function bruges(aspect) {
    var cam = { pos: [0, 6, 32], target: [0, 7, -60], fov: 42 };
    var b = new Builder(cam, aspect, 23), k;
    var cols = ['ochre', 'gold', 'lav', 'stone', 'ochre', 'gold'], CW = 7.5;
    // left bank (facade on x = -5.5, building extends to -x), from near to far
    var L = [
      { z: 9, w: 8.5, H: 9, R: 6, roof: 'gable', chim: 0.25 },
      { z: 0.3, w: 7, H: 10, R: 5.5, roof: 'gable' },
      { z: -6.8, w: 6.5, H: 11, R: 6.5, roof: 'step', steps: 6 },
      { z: -13.5, w: 6, H: 9, R: 3.5, roof: 'side', chim: 0.6 },
      { z: -19.6, w: 5.5, H: 9.5, R: 5, roof: 'step', steps: 5 },
      { z: -25.2, w: 4.5, H: 8, R: 4, roof: 'step', steps: 5 },
      { z: -29.8, w: 5, H: 9, R: 3, roof: 'side' },
      { z: -35, w: 4.5, H: 8.5, R: 4.5, roof: 'step', steps: 4 }
    ];
    var Rr = [
      { z: 6, w: 7, H: 10, R: 4, roof: 'side', chim: 0.3 },
      { z: -1.2, w: 6, H: 11, R: 5.5, roof: 'step', steps: 5 },
      { z: -7.4, w: 5.5, H: 9, R: 5, roof: 'gable' },
      { z: -13, w: 6.5, H: 10, R: 4, roof: 'side', chim: 0.7 },
      { z: -19.6, w: 5, H: 9, R: 5, roof: 'step', steps: 5 },
      { z: -24.8, w: 5.5, H: 8.5, R: 3.5, roof: 'side' },
      { z: -30.5, w: 4.5, H: 8, R: 4.5, roof: 'step', steps: 4 }
    ];
    var fronts = [];
    L.forEach(function (o, i) {
      fronts.push(b.house({ origin: [-CW, 0, o.z - 12], u: [0, 0, -1], w: [-1, 0, 0], width: o.w, height: o.H, depth: 9, roofH: o.R, roof: o.roof, steps: o.steps, color: cols[i % cols.length], chimney: o.chim, sideU: 0, I: 0.8 }));
    });
    Rr.forEach(function (o, i) {
      fronts.push(b.house({ origin: [CW, 0, o.z - o.w - 12], u: [0, 0, 1], w: [1, 0, 0], width: o.w, height: o.H, depth: 9, roofH: o.R, roof: o.roof, steps: o.steps, color: cols[(i + 3) % cols.length], chimney: o.chim, sideU: o.w, I: 0.8 }));
    });
    // far end beyond the bridge: smaller houses facing the camera
    for (k = 0; k < 7; k++) {
      var fx = -16 + k * 4.6 + b.r(-0.4, 0.4), fz = -70 - (k % 2) * 2;
      b.house({ origin: [fx, 0, fz], u: [1, 0, 0], w: [0, 0, -1], width: 4.2, height: b.r(6, 8.5), depth: 6, roofH: b.r(3, 4.5), roof: k % 3 === 1 ? 'gable' : 'step', steps: 4, color: cols[k % cols.length], I: 0.55, sideU: 0 });
    }
    // the belfry, right of centre, far behind
    var bx = 12, bz = -105, tw = 3.2;
    function box(x0, y0, z0, s, hgt, col, I) {
      var c = [[x0 - s, z0 - s], [x0 + s, z0 - s], [x0 + s, z0 + s], [x0 - s, z0 + s]], j;
      for (j = 0; j < 4; j++) {
        var a = c[j], d = c[(j + 1) % 4];
        b.seg([a[0], y0, a[1]], [a[0], y0 + hgt, a[1]], col, I * (j === 3 || j === 2 ? 1 : 0.4));
        b.seg([a[0], y0 + hgt, a[1]], [d[0], y0 + hgt, d[1]], col, I * 0.9);
        b.quad([a[0], y0, a[1]], [d[0], y0, d[1]], [d[0], y0 + hgt, d[1]], [a[0], y0 + hgt, a[1]]);
      }
      return c;
    }
    box(bx, 0, bz, tw, 24, 'stone', 0.75);
    for (k = 1; k < 4; k++) b.seg([bx - tw, k * 6, bz + tw], [bx + tw, k * 6, bz + tw], 'stone', 0.35);
    var c2 = box(bx, 24, bz, tw * 0.72, 11, 'stone', 0.8);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      var px = bx + q[0] * tw * 0.92, pz = bz + q[1] * tw * 0.92, base = [px, 24, pz];
      b.seg(base, [px, 27.5, pz], 'stone', 0.7); b.seg([px, 27.5, pz], [px, 30.5, pz], 'stone', 0.5);
    });
    [[-1, 1], [1, 1], [0, 1]].forEach(function (q) { var px = bx + q[0] * tw * 0.6, pz = bz + tw * 0.72; b.seg([px, 35, pz], [px, 37, pz], 'stone', 0.7); });
    for (k = 0; k < 2; k++) b.poly([[bx - 0.9 + k * 1.3, 27, bz + tw * 0.72], [bx - 0.9 + k * 1.3, 31.5, bz + tw * 0.72], [bx - 0.4 + k * 1.3, 32.3, bz + tw * 0.72], [bx + 0.1 + k * 1.3, 31.5, bz + tw * 0.72], [bx + 0.1 + k * 1.3, 27, bz + tw * 0.72]], 'stone', 0.45);
    void c2;
    // the bridge: an arched deck with three arches
    var zb = -52, x0 = -CW - 1, x1 = CW + 1, deckY = function (x) { return 3.4 + 0.8 * Math.cos(x / x1 * Math.PI / 2); }, deck = [], rail = [], under = [];
    for (k = 0; k <= 24; k++) { var xx = x0 + (x1 - x0) * k / 24; deck.push([xx, deckY(xx), zb]); rail.push([xx, deckY(xx) + 0.9, zb]); under.push([xx, deckY(xx) - 0.5, zb]); }
    b.poly(deck, 'stone', 0.85); b.poly(rail, 'stone', 0.55);
    for (k = 0; k < 24; k += 2) b.seg(deck[k], rail[k], 'stone', 0.3);
    for (k = 0; k < 24; k++) b.quad(deck[k], deck[k + 1], [deck[k + 1][0], 0, zb], [deck[k][0], 0, zb]);
    [-5.2, 0, 5.2].forEach(function (cx) {
      var arch = [], rad = 2.1, j;
      for (j = 0; j <= 14; j++) { var th = Math.PI * j / 14; arch.push([cx - Math.cos(th) * rad, Math.sin(th) * 2.2, zb + 0.01]); }
      b.poly(arch, 'stone', 0.85);
      arch.forEach(function (p, i) { if (i < 14) b.rseg([p[0], -p[1], p[2]], [arch[i + 1][0], -arch[i + 1][1], p[2]], 'stone', 0.35); });
    });
    // quays and water
    b.poly([[-CW, 0, 18], [-CW, 0, -60]], 'stone', 0.45); b.poly([[CW, 0, 12], [CW, 0, -60]], 'stone', 0.45);
    b.poly([[-CW, 0, 18], [-CW - 9, 0, 22]], 'stone', 0.3); b.poly([[CW, 0, 12], [CW + 9, 0, 16]], 'stone', 0.3);
    for (k = 0; k < 26; k++) {
      var wz = 20 - Math.pow(b.rand(), 1.2) * 60, wx = b.r(-CW, CW), wl = b.r(0.8, 4);
      b.rseg([wx, 0, wz], [Math.min(CW - 0.2, wx + wl), 0, wz], 'water', 0.28);
    }
    // the boat (tag 3: drifts as a group)
    b.tag = 3;
    var bxp = 3.8, bzp = 4, hull = [], keel = [];
    for (k = 0; k <= 8; k++) {
      var a = Math.PI * 2 * k / 8, rx = 1.1, rz = 3.2;
      hull.push([bxp + Math.cos(a) * rx, 0.55, bzp + Math.sin(a) * rz]);
    }
    hull[0][0] += 0.05;
    b.poly(hull, 'ochre', 0.8);
    var bow = [bxp, 0.75, bzp + 3.5], stern = [bxp, 0.6, bzp - 3.3];
    keel.push([bxp - 0.7, 0, bzp + 2], [bxp + 0.7, 0, bzp + 2], [bxp + 0.7, 0, bzp - 2], [bxp - 0.7, 0, bzp - 2]);
    b.seg(hull[2], bow, 'ochre', 0.8); b.seg(hull[6], stern, 'ochre', 0.6);
    for (k = 0; k < 4; k++) b.seg(keel[k], keel[(k + 1) % 4], 'ochre', 0.4);
    [0, 1, 7, 3, 4, 5].forEach(function (j, i) { b.seg(hull[j], keel[[1, 1, 2, 0, 3, 3][i]], 'ochre', 0.45); });
    b.fan(hull);
    hull.forEach(function (p, i) { if (i < 8) b.rseg([p[0], -p[1] + 0.05, p[2]], [hull[i + 1][0], -hull[i + 1][1] + 0.05, hull[i + 1][2]], 'ochre', 0.25); });
    b.tag = 0;
    // bare tree, left foreground
    (function tree(p, ang, yaw, len, d) {
      var q = [p[0] + Math.cos(yaw) * Math.sin(ang) * len, p[1] + Math.cos(ang) * len, p[2] + Math.sin(yaw) * Math.sin(ang) * len];
      b.seg(p, q, d > 2 ? 'olive' : 'sage', 0.35 + d * 0.08);
      if (d === 0) return;
      for (var j = 0; j < 2 + (d < 3 ? 1 : 0); j++) tree(q, ang * 0.6 + b.r(0.25, 0.7), yaw + b.r(-1.6, 1.6), len * b.r(0.6, 0.78), d - 1);
    })([-CW - 3, 0, 4], 0.02, 0, 4.2, 5);
    // reflections of every facade, as broken vertical-ish wires
    fronts.forEach(function (f) {
      for (var j = 1; j < f.length; j++) {
        var a2 = f[j - 1], d2 = f[j];
        var segs = 3;
        for (var q = 0; q < segs; q++) {
          if (b.rand() < 0.3) continue;
          var t0 = q / segs, t1 = (q + 0.6) / segs;
          var pa = [a2[0] + (d2[0] - a2[0]) * t0, -(a2[1] + (d2[1] - a2[1]) * t0) * 0.85, a2[2] + (d2[2] - a2[2]) * t0];
          var pb = [a2[0] + (d2[0] - a2[0]) * t1, -(a2[1] + (d2[1] - a2[1]) * t1) * 0.85, a2[2] + (d2[2] - a2[2]) * t1];
          if (pa[1] < -10) continue;
          b.rseg(pa, pb, 'ochre', 0.3);
        }
      }
    });
    return { cam: cam, fog: [14, 140], lines: b.lines, refl: b.refl, occ: b.occ, occTag: b.occTag, amp: function () { return 0; } };
  }

  // PROJECTS — Crater Lake ------------------------------------------------------
  function crater(aspect) {
    var cam = { pos: [0, 42, 18], target: [6, 2, -80], fov: 44 };
    var b = new Builder(cam, aspect, 37);
    var C = [8, -78], R = 52, lakeR = R * 0.86;
    function rimH(a) {
      // higher on the left-near side (Llao Rock), a dip on the right
      return 12 + 9 * Math.exp(-Math.pow((a - 2.35) / 0.35, 2)) + 3 * Math.sin(a * 3 + 1) + 2 * Math.sin(a * 7);
    }
    var island = { x: C[0] + 6, z: C[1] + 12, r: 13, h: 9 };
    function h(x, z) {
      var dx = x - C[0], dz = z - C[1], d = Math.hypot(dx, dz), a = Math.atan2(-dz, dx);
      var top = rimH(a), y;
      if (d < lakeR) y = 0;
      else if (d < R) y = top * Math.pow((d - lakeR) / (R - lakeR), 0.6);
      else y = top * Math.exp(-(d - R) / 30) + 2;
      y += 1.2 * fbm2(x * 0.08, z * 0.08, 5) * (d > lakeR ? 1 : 0);
      // Wizard Island
      var di = Math.hypot(x - island.x, (z - island.z) * 1.3);
      if (di < island.r) {
        var cone = island.h * Math.pow(1 - di / island.r, 1.4);
        if (di < island.r * 0.13) cone -= 0.8;
        y = Math.max(y, cone + (di > island.r * 0.6 ? -0.4 : 0));
      }
      return y;
    }
    function inLake(p) { var d = Math.hypot(p[0] - C[0], p[2] - C[1]); return d < lakeR - 0.5 && p[1] < 0.4; }
    var extra = [[island.x, island.z]];
    for (var k = 0; k < 90; k++) { var a = k / 90 * Math.PI * 2; extra.push([C[0] + Math.cos(a) * R, C[1] - Math.sin(a) * R]); extra.push([C[0] + Math.cos(a) * lakeR, C[1] - Math.sin(a) * lakeR]); }
    for (k = 0; k < 7; k++) { var ai = k / 7 * Math.PI * 2; extra.push([island.x + Math.cos(ai) * island.r * 0.45, island.z + Math.sin(ai) * island.r * 0.35]); }
    for (k = 0; k < 14; k++) { var aj = k / 14 * Math.PI * 2; extra.push([island.x + Math.cos(aj) * island.r * 0.97, island.z + Math.sin(aj) * island.r * 0.97 / 1.3]); }
    b.terrain({
      zNear: 20, zFar: 300, s0: -1.3, s1: 1.3, n: 1000, h: h, extra: extra, base: 0.2, gain: 0.8, edgeI: 0.6, nearD: 60,
      imp: function (x, z, y, d) { return inLake([x, y, z]) ? 0.03 : (d < 55 ? 0.15 : 0.75); },
      skip: function (p1, p2, p3) { var lk = inLake(p1) || inLake(p2) || inLake(p3), mx = Math.max(Math.hypot(p1[0] - p2[0], p1[2] - p2[2]), Math.hypot(p2[0] - p3[0], p2[2] - p3[2]), Math.hypot(p3[0] - p1[0], p3[2] - p1[2])); if (lk && mx > island.r * 0.7) return true; var cx = (p1[0] + p2[0] + p3[0]) / 3, cz = (p1[2] + p2[2] + p3[2]) / 3, cyy = (p1[1] + p2[1] + p3[1]) / 3; return Math.hypot(cx - C[0], cz - C[1]) < lakeR - 0.3 && (cyy < 1.2 || Math.hypot(cx - island.x, (cz - island.z) * 1.3) > island.r * 0.95); },
      color: function (x, y, z, d, slope) {
        var di = Math.hypot(x - island.x, (z - island.z) * 1.3);
        if (di < island.r * 1.05 && y < 10) return 'lav';
        if (d < 55 && y < 12) return slope < 0.15 ? 'olive' : 'sage';
        if (y > 18) return 'snow';
        return slope > 0.6 ? 'lav' : 'rock';
      }
    });
    // conifers on the near slopes
    for (k = 0; k < 16; k++) {
      var side = k % 2 ? 1 : -1, tz = b.r(-28, -14), tx = side * b.r(22, 48);
      b.conifer([tx, h(tx, tz), tz], b.r(2.5, 5.5), 'sage', 0.6);
    }
    var amp = function (x, y, z) { var d = cam.pos[2] - z; if (Math.hypot(x - island.x, (z - island.z) * 1.3) < island.r * 1.1) return 0; return d < 75 ? 0.08 + 0.4 * (1 - d / 75) : Math.abs(y) < 0.6 ? 0.06 : 0; };
    return { cam: cam, fog: [20, 260], lines: b.lines, refl: b.refl, occ: b.occ, occTag: b.occTag, amp: amp };
  }

  // CONTACT — Matterhorn above Zermatt ------------------------------------------
  function matterhorn(aspect) {
    var cam = { pos: [0, 5, 0], target: [0, 6, -100], fov: 40 };
    var b = new Builder(cam, aspect, 41), k;
    var S = function (sx, sy, d) { return b.S(sx, sy, d); };
    var top = S(0.722, 0.19, 190), base = S(0.722, 0.47, 190);
    var M = { x: top[0], z: top[2], H: top[1] - 6, rot: 0.55 };
    // The Matterhorn: an asymmetric four-faced pyramid with a hooked summit.
    function matter(x, z) {
      var dx = x - M.x, dz = z - M.z, c = Math.cos(M.rot), s = Math.sin(M.rot);
      var u = dx * c - dz * s, v = dx * s + dz * c;
      var su = u < 0 ? 1 / 46 : 1 / 80, sv = v < 0 ? 1 / 55 : 1 / 48;
      var d = Math.max(Math.abs(u) * su, Math.abs(v) * sv) + 0.35 * Math.min(Math.abs(u) * su, Math.abs(v) * sv);
      if (d >= 1) return -Infinity;
      var y = M.H * (0.55 * Math.pow(1 - d, 2.2) + 0.45 * (1 - d)) + 6;
      y += 7 * Math.exp(-Math.pow((u + 9) / 9, 2) - Math.pow((v - 3) / 8, 2)); // the hook
      y += 2.5 * fbm2(x * 0.05, z * 0.05, 9) * (1 - d);
      return y;
    }
    function pk(sx, sy, d, r, e) { var p = S(sx, sy, d); return peakFn({ x: p[0], z: p[2], h: p[1], r: r, e: e || 1.5, ph: sx * 11, floor: -Infinity }); }
    var others = [
      pk(0.06, 0.45, 210, 50), pk(0.24, 0.47, 230, 50), pk(0.36, 0.5, 220, 40), pk(0.95, 0.38, 170, 60, 1.3), pk(0.55, 0.52, 150, 50, 1.7),
      pk(0.12, 0.6, 70, 60, 1.9), pk(0.8, 0.62, 80, 60, 1.9), pk(0.4, 0.64, 60, 50, 2.0),
      pk(0.05, 0.75, 26, 30, 2.2), pk(0.95, 0.72, 30, 34, 2.2)
    ];
    var h = maxOf([matter].concat(others), function (x, z) { return -3 + 0.8 * fbm2(x * 0.04, z * 0.04, 4); });
    var extra = [[M.x, M.z]], c0 = Math.cos(M.rot), s0 = Math.sin(M.rot);
    [[-1, 0, 46], [1, 0, 80], [0, -1, 55], [0, 1, 48]].forEach(function (q) {
      for (var j = 1; j <= 6; j++) {
        var t = j / 7, u = q[0] * q[2] * t, v = q[1] * q[2] * t;
        extra.push([M.x + u * c0 + v * s0, M.z - u * s0 + v * c0]);
      }
    });
    extra.push([M.x - 6 * c0, M.z + 6 * s0]);
    b.terrain({
      zNear: 7, zFar: 420, s0: -1.25, s1: 1.25, n: 900, h: h, extra: extra, base: 0.18, gain: 0.82,
      nearD: 60, imp: function (x, z, y, d) { var m = matter(x, z); return m > 10 ? 0.9 : d < 60 ? 0.07 : 0.5; },
      color: function (x, y, z, d, slope) {
        var m = matter(x, z);
        if (m > 0 && y > base[1] + (top[1] - base[1]) * 0.35) return 'snow';
        if (d < 60) return slope < 0.12 ? 'olive' : 'sage';
        if (d > 200) return 'far';
        return slope > 0.5 ? 'ridge' : 'rock';
      }
    });
    // Zermatt: chalets and a church on the lower slope, centre-right
    var houses = [[0.47, 0.8], [0.51, 0.795], [0.555, 0.79], [0.6, 0.785], [0.645, 0.775], [0.69, 0.77], [0.775, 0.76], [0.82, 0.75], [0.865, 0.745]];
    houses.forEach(function (sp, i) {
      var p = S(sp[0], sp[1], 38), gy = h(p[0], p[2]);
      b.house({ origin: [p[0], gy, p[2]], u: [1, 0, 0], w: [0, 0, -1], width: b.r(1.6, 2.4), height: b.r(0.8, 1.2), depth: 1.8, roofH: b.r(0.5, 0.8), roof: i % 3 === 2 ? 'gable' : 'side', color: i % 2 ? 'ochre' : 'stone', I: 0.7, sideU: 0, noWindows: true });
    });
    var cp = S(0.735, 0.76, 38), cy = h(cp[0], cp[2]);
    var tw2 = 0.4;
    b.poly([[cp[0] - tw2, cy, cp[2]], [cp[0] - tw2, cy + 3, cp[2]], [cp[0] + tw2, cy + 3, cp[2]], [cp[0] + tw2, cy, cp[2]]], 'stone', 0.8);
    b.poly([[cp[0] - tw2 - 0.1, cy + 3, cp[2]], [cp[0], cy + 4.8, cp[2]], [cp[0] + tw2 + 0.1, cy + 3, cp[2]]], 'stone', 0.85);
    b.quad([cp[0] - tw2, cy, cp[2]], [cp[0] + tw2, cy, cp[2]], [cp[0] + tw2, cy + 3, cp[2]], [cp[0] - tw2, cy + 3, cp[2]]);
    var amp = function (x, y, z) { var d = cam.pos[2] - z; return d < 70 ? 0.05 + 0.4 * (1 - d / 70) : matter(x, z) > 10 ? 0.06 : 0; };
    return { cam: cam, fog: [40, 520], lines: b.lines, refl: b.refl, occ: b.occ, occTag: b.occTag, amp: amp };
  }

  var ENVS = { home: home, experiences: bruges, projects: crater, contact: matterhorn };
  window.Wire = { ENVS: ENVS, PALETTE: PALETTE, build: function (id) { return ENVS[id](16 / 9); } };
})();
