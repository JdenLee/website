/*
 * Background artwork — continuous computational landscapes.
 *
 * Four personal places, one per page, engraved with the marks of a data
 * notebook (line graphs, dotted contours, combs of bars, hatching, stipple,
 * reflection columns, scanlines, sparse stars). Composition follows the
 * concept reference: each scene's subject sits large on the right, with a
 * smaller element on the left, and the content column to the left of centre.
 *
 *   home         Swiss Alpine valley (from the owner's photograph)
 *   experiences  Bruges: gabled canal houses, bridge, boat, reflections
 *   projects     Crater Lake: hatched caldera walls, lake, Wizard Island
 *   contact      the Matterhorn, with Zermatt along the bottom
 *
 * ONE SYSTEM, FOUR STATES
 * Every scene compiles into the same four pools:
 *   lines     polylines, chunked and resampled to M vertices
 *   points    stipple / stars / lights
 *   segs      straight segments (combs, hatching, windows, reflections)
 *   glyphs    a few characters (stars, snow)
 * Pools are padded to a common size (padding = invisible clones of real
 * elements) and sorted by x, so element i of any scene corresponds to
 * element i of every other: any page can transform directly into any other.
 *
 * TRANSITION (the reference storyboard): current scene → extract & abstract
 * → computational morph → reconstruct → arrival. Every element travels
 * source → an abstract "ribbon" state → destination. In the ribbon, lines
 * lie along a bundle of travelling sine curves, points ride those curves,
 * and segments stand up as a histogram underneath. Elements leave and
 * arrive in a sweep across the screen (direction follows the nav order) and
 * by depth; lines peel vertex by vertex; colours travel with the geometry.
 * Interrupting snapshots the current in-between state as the new source.
 *
 * AMBIENT — animate the data: ridge values jitter, water resamples, the boat
 * drifts, lights/snow/stars twinkle, clouds sway. Slow incommensurate sines.
 *
 * Canvas 2D, ~30fps in transit / ~24fps ambient, paused when hidden.
 * prefers-reduced-motion: still scenes, instant switching. Colours: PALETTE
 * (both themes stored per element, so theme switches never touch geometry).
 *
 * Add a scene: write a builder function, add it to SCENES/SEEDS/ORDER.
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var PI = Math.PI, TAU = PI * 2;
  var M = 32;                 // vertices per line chunk
  var CHUNK = 200;            // max px per line chunk before resampling
  var DUR = 1.5;              // seconds for one element's full journey
  var SPREAD = 0.7;           // seconds of sweep delay across the screen
  var ORDER = ['home', 'experiences', 'projects', 'contact'];

  // ---------------------------------------------------------------------------
  // Palette — faded, natural, distinguishable.

  var PALETTE = {
    dark: {
      ink: '#d9d6cc', dim: '#8f938f', sky: '#9a93bd', haze: '#8d90b6', far: '#7d93b4', slate: '#8d9aa6',
      rock: '#a7a395', stone: '#aaa497', snow: '#eee9d8', ivory: '#e6dcc0', sage: '#93ad8c', moss: '#7f9c6a',
      meadow: '#a3ba80', teal: '#6ea8a4', water: '#6b93bf', deep: '#5a80b3', gold: '#d2b678',
      rust: '#bf9070', lavender: '#ad9fd2', light: '#f0cc7c', figure: '#f2eee2'
    },
    light: {
      ink: '#3f423d', dim: '#8a8c86', sky: '#9b8fc4', haze: '#9a9dc4', far: '#7690b6', slate: '#66788a',
      rock: '#7b7566', stone: '#8b8475', snow: '#7d92ae', ivory: '#a68f5f', sage: '#6a8a65', moss: '#5f7d4a',
      meadow: '#76955a', teal: '#3c8480', water: '#4c79ab', deep: '#3b6499', gold: '#a8823c',
      rust: '#9e6743', lavender: '#8576b6', light: '#c48a28', figure: '#2f322d'
    }
  };
  var RGB = { dark: {}, light: {} };
  ['dark', 'light'].forEach(function (th) {
    Object.keys(PALETTE[th]).forEach(function (k) {
      var h = PALETTE[th][k];
      RGB[th][k] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    });
  });

  // ---------------------------------------------------------------------------
  // Maths helpers

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(n, s) { var x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function ease(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function gauss(x, mu, sd) { var z = (x - mu) / sd; return Math.exp(-0.5 * z * z); }
  function vnoise(x, s) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * u;
  }
  function fbm(x, s, oct) {
    var v = 0, a = 0.5, f = 1;
    for (var o = 0; o < oct; o++) { v += a * (vnoise(x * f, s + o * 17) * 2 - 1); a *= 0.5; f *= 2.03; }
    return v;
  }
  function wob(i, t) {
    var f = 0.12 + 0.25 * hash(i, 3), p = hash(i, 5) * TAU;
    return Math.sin(t * f + p) * (0.65 + 0.35 * Math.sin(t * f * 0.37 + p * 2.1));
  }
  function profile(cps, x, lin) {
    for (var i = 0; i < cps.length - 1; i++) {
      var a = cps[i], b = cps[i + 1];
      if (x <= b[0]) {
        var f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
        return a[1] + (b[1] - a[1]) * (lin ? f : (1 - Math.cos(f * PI)) / 2);
      }
    }
    return cps[cps.length - 1][1];
  }
  function yOn(pts, x) {
    if (!pts.length || x < pts[0][0] || x > pts[pts.length - 1][0]) return Infinity;
    var lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (pts[mid][0] <= x) lo = mid; else hi = mid; }
    var a = pts[lo], b = pts[hi], f = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * f;
  }
  function polyLen(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  function resample(pts, n) {
    var cum = [0], i;
    for (i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var L = cum[cum.length - 1], out = new Float32Array(n * 2), seg = 1;
    for (var j = 0; j < n; j++) {
      var tg = L * j / (n - 1);
      while (seg < pts.length - 1 && cum[seg] < tg) seg++;
      var a = pts[seg - 1] || pts[0], b = pts[seg] || pts[0];
      var span = (cum[seg] - cum[seg - 1]) || 1, f = clamp((tg - cum[seg - 1]) / span, 0, 1);
      out[j * 2] = a[0] + (b[0] - a[0]) * f;
      out[j * 2 + 1] = a[1] + (b[1] - a[1]) * f;
    }
    return out;
  }
  function chunks(pts) {
    var out = [], cur = [pts[0]], len = 0;
    for (var i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      cur.push(pts[i]);
      if (len > CHUNK && i < pts.length - 2) { out.push(cur); cur = [pts[i]]; len = 0; }
    }
    if (cur.length > 1) out.push(cur);
    return out;
  }
  // Evenly spaced samples along a polyline.
  function along(pts, step) {
    var out = [pts[0]], carry = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), d = step - carry;
      while (d <= len) { out.push([a[0] + dx * d / len, a[1] + dy * d / len]); d += step; }
      carry = len - (d - step);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Builder — the shared vocabulary. Coordinates in px.
  // o: { a alpha, w width, r radius, dash, amb (0 none, 1 jitter, 2 water,
  //      3 twinkle, 4 drift, 5 sway), amp, z depth 0 far..1 near, g group }

  function opt(o, k, d) { return o && o[k] != null ? o[k] : d; }

  function Builder(W, H, seed) {
    this.W = W; this.H = H;
    this.D = clamp(W / 1440, 0.5, 1.25);
    this.rand = rng(seed);
    this.L = []; this.P = []; this.S = []; this.G = [];
    this.occ = [];
  }
  var B = Builder.prototype;
  B.r = function (a, b) { return a + (b - a) * this.rand(); };
  B.n = function (k) { return Math.max(1, Math.round(k * this.D)); };
  function common(o, aDef) {
    return { a: opt(o, 'a', aDef), amb: opt(o, 'amb', 1), amp: opt(o, 'amp', 1), z: opt(o, 'z', 0.5), g: opt(o, 'g', 0) };
  }
  B.line = function (pts, c, o) {
    if (pts.length < 2) return;
    var self = this;
    chunks(pts).forEach(function (ch) {
      var e = common(o, 0.8);
      e.p = resample(ch, M); e.len = polyLen(ch); e.c = c; e.w = opt(o, 'w', 1); e.dash = opt(o, 'dash', 0);
      self.L.push(e);
    });
  };
  B.pt = function (x, y, c, o) { var e = common(o, 0.6); e.x = x; e.y = y; e.c = c; e.r = opt(o, 'r', 0.8); this.P.push(e); };
  B.seg = function (x0, y0, x1, y1, c, o) { var e = common(o, 0.5); e.x0 = x0; e.y0 = y0; e.x1 = x1; e.y1 = y1; e.c = c; e.w = opt(o, 'w', 0.8); this.S.push(e); };
  B.gl = function (x, y, ch, c, o) { var e = common(o, 0.6); e.amb = opt(o, 'amb', 3); e.x = x; e.y = y; e.ch = ch; e.c = c; this.G.push(e); };

  B.ridge = function (cps, rough, freq, seed, step, rocky, lin) {
    var W = this.W, H = this.H, pts = [], i = 0;
    for (var x = cps[0][0] * W; x <= cps[cps.length - 1][0] * W; i++) {
      var xn = x / W, y = profile(cps, xn, lin) + rough * fbm(xn * freq, seed, 5);
      if (rocky) y -= rough * 0.8 * (1 - Math.abs(2 * vnoise(xn * freq * 2.7, seed + 9) - 1));
      pts.push([x, y * H]);
      x += step * (0.55 + 0.9 * hash(i, seed));
    }
    return pts;
  };
  B.top = function (x) { var m = Infinity; this.occ.forEach(function (o) { m = Math.min(m, yOn(o, x)); }); return m; };
  B.vis = function (x, y) { return y < this.top(x) - 1.5; };
  B.occlude = function (pts) { this.occ.push(pts); };
  B.lineClip = function (pts, c, o) {
    var run = [], self = this;
    pts.forEach(function (p) {
      if (self.vis(p[0], p[1])) run.push(p);
      else { if (run.length > 1) self.line(run, c, o); run = []; }
    });
    if (run.length > 1) this.line(run, c, o);
  };
  B.segClip = function (x0, y0, x1, y1, c, o) {
    if (!this.vis(x0, y0)) return;
    var n = 6, lx = x0, ly = y0;
    for (var k = 1; k <= n; k++) {
      var x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n);
      if (!this.vis(x, y)) break;
      lx = x; ly = y;
    }
    if (Math.hypot(lx - x0, ly - y0) > 2) this.seg(x0, y0, lx, ly, c, o);
  };
  // Dotted line: samples along a path as points.
  B.dots = function (pts, step, c, o) {
    var self = this;
    along(pts, step).forEach(function (p, i) {
      if (hash(i, step * 7) < opt(o, 'drop', 0.08)) return;
      if (self.vis(p[0], p[1])) self.pt(p[0], p[1], c, o);
    });
  };
  // Comb: bars hanging from a ridge (elevation data), lengths from noise.
  B.comb = function (pts, every, minL, maxL, c, o, seed) {
    for (var k = 0; k < pts.length; k += every) {
      var x = pts[k][0], y = pts[k][1] + 2;
      var len = minL + (maxL - minL) * Math.pow(vnoise(x / this.W * 26, seed), 1.4);
      this.segClip(x, y, x, y + len, c, o);
    }
  };
  // Hatching: strokes falling from a ridge in a direction, clipped.
  B.hatch = function (pts, every, ang, minL, maxL, c, o, seed, keep) {
    for (var k = 0; k < pts.length; k += every) {
      var x = pts[k][0], y = pts[k][1] + 1.5, L = lerp(minL, maxL, Math.pow(hash(k, seed), 0.8));
      var a = ang + (hash(k, seed + 1) - 0.5) * 0.12;
      var x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L;
      if (keep && !keep(x1, y1)) { L *= 0.5; x1 = x + Math.cos(a) * L; y1 = y + Math.sin(a) * L; if (!keep(x1, y1)) continue; }
      this.segClip(x, y, x1, y1, c, o);
    }
  };
  // Stipple: random points accepted by a region test.
  B.stipple = function (x0, x1, y0, y1, n, inside, c, o) {
    for (var q = 0; q < n; q++) {
      var x = this.r(x0, x1), y = this.r(y0, y1);
      if (inside && !inside(x, y)) continue;
      if (this.vis(x, y)) this.pt(x, y, typeof c === 'function' ? c(x, y) : c, o);
    }
  };
  // Reflection: vertical dotted columns hanging below a waterline.
  B.columns = function (x0, x1, ytop, depth, step, c, o) {
    for (var x = x0; x < x1; x += step * this.r(0.7, 1.3)) {
      var len = depth * this.r(0.3, 1), a0 = opt(o, 'a', 0.5);
      for (var y = ytop + this.r(0, 3); y < ytop + len; y += 3.2) {
        var f = (y - ytop) / len;
        if (this.rand() < 0.15) continue;
        this.pt(x + this.r(-0.6, 0.6), y, c, { a: a0 * (1 - 0.75 * f), r: opt(o, 'r', 0.7), amb: 2, z: opt(o, 'z', 0.9) });
      }
    }
  };
  B.stars = function (n, maxY) {
    for (var q = 0; q < n; q++) {
      var x = this.r(0, this.W), y = this.r(0.02, maxY) * this.H;
      if (!this.vis(x, y)) continue;
      if (this.rand() < 0.06) this.gl(x, y, '+', 'ink', { a: 0.55, z: 0 });
      else this.pt(x, y, 'ink', { a: this.r(0.25, 0.7), r: this.r(0.45, 0.9), amb: 3, z: 0 });
    }
  };
  // Cloud: a dotted Gaussian-mixture density curve with samples under it.
  B.cloud = function (cx, cy, s, seed, c) {
    var comps = [], k, x;
    for (k = 0; k < 3; k++) comps.push({ mu: (hash(k, seed) - 0.5) * 110 * s, sd: (22 + 22 * hash(k, seed + 1)) * s, w: 0.5 + 0.5 * hash(k, seed + 2) });
    var dens = function (x) { var d = 0; comps.forEach(function (m) { d += m.w * gauss(x, m.mu, m.sd); }); return d; };
    var peak = 0, curve = [];
    for (x = -140 * s; x <= 140 * s; x += 4) peak = Math.max(peak, dens(x));
    for (x = -140 * s; x <= 140 * s; x += 4) curve.push([cx + x, cy - 30 * s * dens(x) / peak]);
    var o = { amb: 5, g: seed, z: 0, a: 0.6, r: 0.75 };
    this.dots(curve, 3.2, c, o);
    for (k = 0; k < this.n(40 * s); k++) {
      var m = comps[Math.floor(this.rand() * comps.length)];
      x = m.mu + m.sd * (this.rand() + this.rand() + this.rand() - 1.5) * 1.3;
      this.pt(cx + x, cy - this.rand() * 30 * s * dens(x) / peak, c, { amb: 5, g: seed, z: 0, a: 0.4, r: 0.65 });
    }
  };
  // Trees: small vertical marks with a dot on top, along a band.
  B.trees = function (x0, x1, yfn, n, depth, o) {
    for (var q = 0; q < n; q++) {
      var x = this.r(x0, x1), y = yfn(x) + depth * Math.pow(this.rand(), 1.3);
      if (!isFinite(y) || !this.vis(x, y)) continue;
      var h = this.r(4, 10) * opt(o, 'scale', 1);
      var c = this.rand() < 0.65 ? 'moss' : 'sage';
      this.seg(x, y, x, y - h, c, { a: 0.75, w: 1, z: opt(o, 'z', 0.9) });
      this.pt(x, y - h - 1.2, c, { a: 0.8, r: 0.8, z: opt(o, 'z', 0.9) });
    }
  };

  // ---------------------------------------------------------------------------
  // Scenes, built front-to-back (nearer layers hide what is behind).

  // HOME — Swiss Alpine valley.
  function home(b) {
    var W = b.W, H = b.H, k, x;

    // right-hand meadow knoll with the figure
    var meadow = b.ridge([[0.44, 0.985], [0.58, 0.95], [0.7, 0.915], [0.8, 0.89], [0.86, 0.885], [0.93, 0.895], [1.05, 0.9]], 0.005, 6, 53, 4);
    b.line(meadow, 'meadow', { a: 0.85, z: 1 });
    meadow.forEach(function (p, i) {
      var h = 1.5 + 7 * Math.pow(vnoise(p[0] / W * 34, 77), 2);
      if (i % 2 === 0) b.seg(p[0], p[1] - 1, p[0] + 0.5, p[1] - 1 - h, 'meadow', { a: 0.6, w: 0.7, z: 1 });
    });
    b.stipple(0.5 * W, W, 0.88 * H, H, b.n(160), function (x, y) { return y > yOn(meadow, x) + 2; }, function () { return b.rand() < 0.7 ? 'meadow' : 'sage'; }, { a: 0.55, r: 0.7, z: 1 });
    var fx = 0.845 * W, fy = yOn(meadow, fx) - 1, s = clamp(H / 900, 0.85, 1.2);
    b.seg(fx - 1.6 * s, fy, fx - 0.4 * s, fy - 7 * s, 'figure', { a: 1, w: 1.3, amb: 0, z: 1 });
    b.seg(fx + 1.4 * s, fy, fx + 0.3 * s, fy - 7 * s, 'figure', { a: 1, w: 1.3, amb: 0, z: 1 });
    b.seg(fx, fy - 7 * s, fx, fy - 14 * s, 'figure', { a: 1, w: 2.2, amb: 0, z: 1 });
    b.pt(fx, fy - 16.5 * s, 'figure', { a: 1, r: 1.9 * s, amb: 0, z: 1 });
    b.occlude(meadow);

    // left near hill: dotted ridge, stipple below
    var hill = b.ridge([[-0.05, 0.73], [0.04, 0.71], [0.12, 0.735], [0.2, 0.78], [0.28, 0.85], [0.36, 0.93], [0.42, 1.0]], 0.008, 7, 41, 5);
    b.dots(hill, 3.5, 'stone', { a: 0.75, r: 0.8, z: 0.8, drop: 0.05 });
    b.stipple(0, 0.45 * W, 0.7 * H, H, b.n(320), function (x, y) { return y > yOn(hill, x) + 3; }, function () { return b.rand() < 0.5 ? 'sage' : 'stone'; }, { a: 0.4, r: 0.7, z: 0.8 });
    for (k = 1; k <= 3; k++) b.dots(b.ridge([[-0.05, 0.73 + k * 0.045], [0.12, 0.735 + k * 0.05], [0.3, 0.86 + k * 0.04], [0.42, 1.02]], 0.006, 7, 41 + k, 6), 5, 'stone', { a: 0.4, r: 0.6, z: 0.8 });
    b.occlude(hill);

    // the valley walls: rocky ridges with combs of elevation bars
    var left = b.ridge([[-0.05, 0.26], [-0.01, 0.23], [0.03, 0.2], [0.065, 0.215], [0.1, 0.25], [0.14, 0.3], [0.19, 0.36], [0.25, 0.44], [0.31, 0.53], [0.37, 0.63], [0.43, 0.74], [0.475, 0.83], [0.505, 0.9]], 0.02, 16, 23, 4, true);
    var right = b.ridge([[0.505, 0.9], [0.535, 0.84], [0.58, 0.72], [0.63, 0.6], [0.68, 0.5], [0.72, 0.42], [0.76, 0.34], [0.8, 0.27], [0.835, 0.21], [0.86, 0.235], [0.89, 0.18], [0.915, 0.165], [0.94, 0.2], [0.97, 0.17], [1.05, 0.22]], 0.022, 15, 37, 4, true);
    [left, right].forEach(function (r, j) {
      for (var c = 1; c <= 4; c++) {
        b.dots(r.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0] + (j ? -1 : 1) * c * 14, p[1] + c * 0.045 * H + 5 * Math.sin(p[0] * 0.015 + c)]; }), 4.5, c % 2 ? 'slate' : 'far', { a: 0.5 - c * 0.07, r: 0.65, z: 0.5 });
      }
      b.comb(r, 2, 0.01 * H, 0.085 * H, 'ink', { a: 0.42, w: 0.7, z: 0.5 }, 21 + j);
      b.stipple(j ? 0.45 * W : 0, j ? W : 0.55 * W, 0.15 * H, H, b.n(260), function (x, y) { return y > yOn(r, x) + 4 && y < yOn(r, x) + 0.2 * H; }, 'stone', { a: 0.35, r: 0.6, z: 0.5 });
      r.forEach(function (p, i) { if (p[1] < 0.3 * H && hash(i, 61 + j) < 0.35) b.pt(p[0] + b.r(-2, 2), p[1] + b.r(2, 10), 'snow', { a: 0.85, r: 0.85, amb: 3, z: 0.5 }); });
      b.lineClip(r, 'ink', { a: 0.85, w: 1, z: 0.5 });
      r.forEach(function (p, i) { if (hash(i, 71 + j) < 0.05 && b.vis(p[0], p[1] - 2)) b.pt(p[0], p[1], 'ink', { a: 0.9, r: 1.3, z: 0.5 }); });
    });
    b.occlude(left); b.occlude(right);

    // distant range through the valley, faint and dotted
    var far = b.ridge([[-0.05, 0.46], [0.15, 0.42], [0.3, 0.44], [0.42, 0.38], [0.52, 0.41], [0.62, 0.37], [0.75, 0.42], [1.05, 0.4]], 0.014, 10, 11, 5);
    b.dots(far, 3.2, 'haze', { a: 0.55, r: 0.7, z: 0.1 });
    b.stipple(0.3 * W, 0.7 * W, 0.36 * H, 0.6 * H, b.n(120), function (x, y) { return y > yOn(far, x) + 2 && y < yOn(far, x) + 20; }, 'snow', { a: 0.45, r: 0.6, amb: 3, z: 0.1 });
    b.occlude(far);

    b.cloud(0.66 * W, 0.075 * H, 1.3, 67, 'haze');
    b.cloud(0.12 * W, 0.1 * H, 0.8, 61, 'sky');
    b.stars(b.n(70), 0.5);
    void x;
  }

  // EXPERIENCES — Bruges canal.
  function bruges(b) {
    var W = b.W, H = b.H, D = b.D, k, x, y;
    var yw = 0.7 * H, quay = 0.675 * H;

    // boat, front right
    var bx = 0.885 * W, by = 0.875 * H, BL = 100 * D, g = 7;
    var hull = [], gun = [];
    for (k = 0; k <= 18; k++) {
      var u = k / 18 * 2 - 1;
      gun.push([bx + u * BL / 2, by - 8 - 6 * Math.pow(Math.max(0, -u), 3) - 2 * Math.pow(Math.max(0, u), 3)]);
      hull.push([bx + u * BL / 2 * (0.86 - 0.1 * u * u), by + 6 - 5 * u * u]);
    }
    var bo = { a: 0.9, w: 1, amb: 4, g: g, z: 1 };
    b.line(gun, 'ivory', bo); b.line(hull, 'ivory', bo);
    b.line([gun[0], hull[0]], 'ivory', bo); b.line([gun[18], hull[18]], 'ivory', bo);
    for (k = 2; k < 17; k += 3) b.seg(gun[k][0], gun[k][1] + 1, hull[k][0], hull[k][1] - 1, 'ivory', { a: 0.4, w: 0.7, amb: 4, g: g, z: 1 });
    b.line(gun.map(function (p) { return [p[0], p[1] + 5]; }), 'ivory', { a: 0.35, w: 0.7, amb: 4, g: g, z: 1 });
    b.line(hull.map(function (p) { return [p[0], by + 14 + (by + 6 - p[1]) * 0.7]; }), 'ivory', { a: 0.25, w: 0.7, dash: 1, amb: 4, g: g, z: 1 });

    // water: faint horizontal dotted signals
    for (k = 0; k < 18; k++) {
      y = yw + 6 + Math.pow(k / 18, 1.25) * (H - yw - 6);
      x = b.r(-30, 40);
      while (x < W) {
        var len = b.r(30, 160), sg = [];
        for (var xx = x; xx < x + len; xx += 7) sg.push([xx, y + Math.sin(xx * 0.05 + k)]);
        if (sg.length > 1) b.line(sg, k % 2 ? 'water' : 'teal', { a: 0.18 + 0.12 * k / 18, w: 0.7, amb: 2, z: 0.9 });
        x += len + b.r(20, 120);
      }
    }

    // stone bridge across the right cluster
    var b0 = 0.6 * W, b1 = 0.845 * W, deck = function (xq) { var t = (xq - b0) / (b1 - b0); return 0.665 * H - 0.022 * H * Math.sin(PI * t); };
    var deckPts = [], rail = [];
    for (x = b0; x <= b1; x += 6) { deckPts.push([x, deck(x)]); rail.push([x, deck(x) - 9]); }
    b.line(deckPts, 'ivory', { a: 0.95, w: 1.1, amb: 0, z: 0.85 });
    b.line(rail, 'ivory', { a: 0.75, w: 0.9, amb: 0, z: 0.85 });
    for (x = b0; x <= b1; x += 7) b.seg(x, deck(x) - 9, x, deck(x), 'ivory', { a: 0.5, w: 0.7, amb: 0, z: 0.85 });
    var ac = 0.722 * W, ar = 0.085 * W, arch = [];
    for (var th = 0; th <= PI + 0.001; th += PI / 30) arch.push([ac - Math.cos(th) * ar, yw - Math.sin(th) * (yw - deck(ac) - 5)]);
    b.line(arch, 'ivory', { a: 0.95, w: 1, amb: 0, z: 0.85 });
    b.line(arch.map(function (p) { return [p[0], yw + (yw - p[1]) * 0.9]; }), 'ivory', { a: 0.4, w: 0.8, dash: 1, amb: 2, z: 0.85 });
    b.stipple(b0, b1, 0.6 * H, yw, b.n(140), function (xq, yq) { return yq > deck(xq) + 2 && (Math.abs(xq - ac) > ar || yq < yw - Math.sqrt(Math.max(0, 1 - Math.pow((xq - ac) / ar, 2))) * (yw - deck(ac) - 5) - 2); }, 'stone', { a: 0.5, r: 0.7, amb: 0, z: 0.85 });
    [b0 + 6, b1 - 6].forEach(function (px) { b.seg(px, deck(px), px, yw + 2, 'ivory', { a: 0.6, w: 1, amb: 0, z: 0.85 }); });
    b.occlude(deckPts.map(function (p) { return [p[0], p[1] - 10]; }));

    // a canal house: outline with stepped/plain gable, window matrix, ledges
    function house(x0, w, top, col, stepped, refl) {
      var x1 = x0 + w, cx = x0 + w / 2, rh = Math.min(w * 1.15, (quay - top) * 0.45), eave = top + rh, roof = [];
      if (stepped) {
        var steps = 4 + (w > 44 * D ? 1 : 0);
        for (var s3 = 0; s3 < steps; s3++) { var fx = x0 + (w / 2) * s3 / steps, fy = eave - rh * s3 / steps; roof.push([fx, fy], [fx, fy - rh / steps]); }
        roof.push([cx - 2.5, top], [cx + 2.5, top]);
        for (s3 = steps - 1; s3 >= 0; s3--) { var gx = x1 - (w / 2) * s3 / steps, gy = eave - rh * s3 / steps; roof.push([gx, gy - rh / steps], [gx, gy]); }
      } else roof.push([cx, top]);
      var outline = [[x0, quay], [x0, eave]].concat(roof, [[x1, eave], [x1, quay]]);
      b.lineClip(outline, col, { a: 0.9, w: 0.95, amb: 0, z: 0.6 });
      roof.forEach(function (p, i) { if (i % 2 === 0 && b.vis(p[0], p[1])) b.pt(p[0], p[1], col, { a: 0.85, r: 0.8, amb: 0, z: 0.6 }); });
      if (b.vis(cx, top - 3)) b.seg(cx, top, cx, top - 5, col, { a: 0.8, w: 0.8, amb: 0, z: 0.6 }); // finial
      // gable windows
      for (var gw = 0; gw < 2; gw++) { var gy2 = eave - rh * (0.35 + gw * 0.3); if (b.vis(cx, gy2 + 6)) b.seg(cx, gy2, cx, gy2 + 6, col, { a: 0.6, w: 2.6 * D, amb: 0, z: 0.6 }); }
      // floors and the window matrix
      var rows = Math.max(1, Math.floor((quay - eave - 16) / 19)), cols = w > 40 * D ? 3 : 2;
      for (var r2 = 0; r2 < rows; r2++) {
        var wy = eave + 8 + r2 * 19;
        b.lineClip([[x0 + 2, wy - 3], [x1 - 2, wy - 3]], col, { a: 0.28, w: 0.6, dash: 1, amb: 0, z: 0.6 });
        for (var c2 = 0; c2 < cols; c2++) {
          if (b.rand() < 0.1) continue;
          var wx = x0 + w * (c2 + 1) / (cols + 1), lit = b.rand() < 0.18;
          if (b.vis(wx, wy + 8)) {
            b.seg(wx, wy, wx, wy + 8, lit ? 'light' : col, { a: lit ? 0.85 : 0.45, w: 3.4 * D, amb: lit ? 3 : 0, z: 0.6 });
            b.seg(wx - 1.7 * D, wy + 4, wx + 1.7 * D, wy + 4, 'ink', { a: 0.2, w: 0.5, amb: 0, z: 0.6 });
          }
        }
      }
      if (b.vis(cx, quay - 2)) b.seg(cx, quay - 12, cx, quay, 'rust', { a: 0.6, w: 4.5 * D, amb: 0, z: 0.6 });
      if (refl) b.columns(x0 + 2, x1 - 2, yw + 3, (quay - top) * 0.5, 5.2, col === 'lavender' ? 'lavender' : 'gold', { a: 0.5, r: 0.7 });
      return [[x0, top], [x1, top]];
    }

    // the right-hand row: tall, narrow, mostly stepped gables, rising to the right
    var tops = [];
    x = 0.585 * W;
    while (x < 1.02 * W) {
      var w = b.r(30, 54) * D;
      var t = clamp((x - 0.585 * W) / (0.42 * W), 0, 1);
      var top = lerp(0.42 * H, 0.15 * H, Math.pow(t, 0.9)) + b.r(-0.035, 0.035) * H;
      var col = ['ivory', 'gold', 'ivory', 'lavender', 'gold', 'stone'][Math.floor(b.rand() * 6)];
      tops = tops.concat(house(x, w, top, col, b.rand() < 0.72, true));
      x += w + b.r(0, 2);
    }
    // the left building with its small tower, and a tree
    tops = tops.concat(house(0.075 * W, 64 * D, 0.36 * H, 'ivory', true, true));
    tops = tops.concat(house(0.03 * W, 40 * D, 0.46 * H, 'stone', false, true));
    var tx = 0.06 * W;
    b.line([[tx - 8 * D, quay], [tx - 8 * D, 0.34 * H], [tx, 0.27 * H], [tx + 8 * D, 0.34 * H], [tx + 8 * D, quay]], 'ivory', { a: 0.85, amb: 0, z: 0.55 });
    b.pt(tx, 0.265 * H, 'ivory', { a: 0.9, r: 1, amb: 0, z: 0.55 });
    for (k = 0; k < 4; k++) b.seg(tx, 0.37 * H + k * 20, tx, 0.37 * H + k * 20 + 9, 'gold', { a: 0.5, w: 2.4, amb: 0, z: 0.55 });
    for (k = 0; k < b.n(170); k++) { var ang = b.r(0, TAU), rad = Math.sqrt(b.rand()) * 38 * D; b.pt(0.155 * W + Math.cos(ang) * rad * 1.3, 0.63 * H + Math.sin(ang) * rad * 0.75, k % 3 ? 'sage' : 'moss', { a: 0.65, r: 0.8, z: 0.7 }); }
    b.columns(0.12 * W, 0.19 * W, yw + 3, 0.1 * H, 4.5, 'sage', { a: 0.35 });
    b.line([[-20, quay], [W + 20, quay]], 'stone', { a: 0.55, w: 0.8, amb: 0, z: 0.7 });
    tops.sort(function (p, q) { return p[0] - q[0]; });
    b.occlude(tops.map(function (p) { return [p[0], p[1] - 4]; }));

    // faint distant rooftops behind the row
    var sky = [], sx = 0.55 * W;
    while (sx < W + 10) { var sw = b.r(16, 34) * D, sh = lerp(0.34 * H, 0.14 * H, (sx - 0.55 * W) / (0.45 * W)) + b.r(-0.02, 0.02) * H; sky.push([sx, sh + 8], [sx + sw / 2, sh - sw * 0.5], [sx + sw, sh + 8]); sx += sw; }
    b.dots(sky, 3.5, 'haze', { a: 0.35, r: 0.6, z: 0.2 });

    b.cloud(0.82 * W, 0.04 * H, 1.1, 81, 'haze');
    b.stars(b.n(60), 0.45);
  }

  // PROJECTS — Crater Lake.
  function crater(b) {
    var W = b.W, H = b.H, k, x, y;
    var cx = 0.73 * W, cy = 0.57 * H, rx = 0.3 * W, ry = 0.14 * H;
    function lakeTop(xq) { var t = (xq - cx) / rx; return Math.abs(t) > 1 ? Infinity : cy - ry * Math.sqrt(1 - t * t); }
    function lakeBot(xq) { var t = (xq - cx) / rx; return Math.abs(t) > 1 ? -Infinity : cy + ry * Math.sqrt(1 - t * t); }
    function inLake(xq, yq) { var t = (xq - cx) / rx, v = (yq - cy) / ry; return t * t + v * v < 1; }

    // forested foreground band across the bottom
    var near = b.ridge([[-0.05, 0.86], [0.15, 0.85], [0.35, 0.87], [0.5, 0.84], [0.62, 0.8], [0.8, 0.78], [1.05, 0.8]], 0.01, 8, 91, 5);
    b.dots(near, 3.6, 'sage', { a: 0.6, r: 0.7, z: 1 });
    b.trees(-10, W + 10, function (xq) { return Math.max(yOn(near, xq), lakeBot(xq) + 4); }, b.n(560), 0.12 * H, { z: 1 });
    b.stipple(0, W, 0.74 * H, H, b.n(260), function (xq, yq) { return yq > yOn(near, xq) + 3 && yq > lakeBot(xq) + 3; }, 'moss', { a: 0.35, r: 0.6, z: 1 });
    b.occlude(near);

    // Wizard Island: stippled cone, vertical hatching, crater, reflection
    var ix = 0.72 * W, ib = 0.6 * H, iw = 0.08 * W, ih = 0.085 * H;
    var cone = [];
    for (x = ix - iw * 1.3; x <= ix + iw * 1.05; x += 3) {
      var u = (x - ix) / iw;
      var top = u < -1 ? ib - 3 * (1.3 + u) : ib - ih * Math.pow(1 - Math.abs(u), 1.3) + (Math.abs(u) < 0.13 ? ih * 0.1 * (1 - Math.abs(u) / 0.13) : 0);
      cone.push([x, top + fbm(x * 0.06, 7, 3) * 2]);
    }
    cone.forEach(function (p, i) { if (i % 2 === 0) b.seg(p[0], p[1] + 2, p[0], ib, i % 4 ? 'sage' : 'moss', { a: 0.35, w: 0.8, z: 0.7 }); });
    b.stipple(ix - iw * 1.3, ix + iw * 1.05, ib - ih, ib, b.n(420), function (xq, yq) { return yq > yOn(cone, xq) + 1; }, function (xq) { return xq < ix ? 'sage' : 'moss'; }, { a: 0.6, r: 0.7, z: 0.7 });
    var crat = [];
    for (k = 0; k <= 18; k++) { var a2 = k / 18 * TAU; crat.push([ix + Math.cos(a2) * iw * 0.12, ib - ih * 0.93 + Math.sin(a2) * 2.5]); }
    b.line(crat, 'stone', { a: 0.7, w: 0.7, z: 0.7 });
    b.line(cone, 'ivory', { a: 0.85, w: 0.9, z: 0.7 });
    b.columns(ix - iw * 1.2, ix + iw, ib + 3, ih * 0.6, 4, 'sage', { a: 0.3 });
    b.occlude(cone);

    // the lake: scanline surface, stipple, reflections of the far wall
    for (y = cy - ry + 3; y < cy + ry; y += 2.8) {
      var t2 = (y - cy) / ry, half = rx * Math.sqrt(Math.max(0, 1 - t2 * t2));
      x = cx - half + b.r(0, 12);
      while (x < cx + half) {
        var dl = b.r(10, 70), xe = Math.min(x + dl, cx + half);
        if (b.vis(x, y) && b.vis(xe, y)) b.seg(x, y, xe, y, y < cy ? 'deep' : 'water', { a: 0.3 + 0.15 * (y - cy + ry) / (2 * ry), w: 0.8, amb: 2, z: 0.6 });
        x = xe + b.r(4, 26);
      }
    }
    var shore = [];
    for (k = 0; k <= 80; k++) { var sa = PI + k / 80 * PI; shore.push([cx + Math.cos(sa) * rx, cy - Math.sin(sa) * ry]); }
    b.dots(shore, 3, 'slate', { a: 0.6, r: 0.65, z: 0.6 });
    b.stipple(cx - rx, cx + rx, cy - ry, cy + ry, b.n(380), inLake, function () { return b.rand() < 0.6 ? 'water' : 'teal'; }, { a: 0.45, r: 0.6, amb: 2, z: 0.6 });

    // far caldera wall: hatched cliffs above the lake
    var rim = b.ridge([[0.4, 0.5], [0.46, 0.44], [0.52, 0.4], [0.58, 0.37], [0.64, 0.355], [0.69, 0.33], [0.74, 0.305], [0.79, 0.32], [0.84, 0.295], [0.9, 0.31], [0.96, 0.33], [1.05, 0.35]], 0.016, 18, 97, 4, true);
    b.columns(0.45 * W, W, cy - ry + 4, 0.06 * H, 4, 'slate', { a: 0.4, z: 0.6 });
    b.occlude([[cx - rx - 2, cy], [cx - rx * 0.9, cy - ry * 0.44], [cx - rx * 0.6, cy - ry * 0.8], [cx, cy - ry], [cx + rx * 0.6, cy - ry * 0.8], [cx + rx, cy - ry * 0.3], [W + 30, cy - ry * 0.3]]);
    rim.forEach(function (p, i) {
      if (i % 2) return;
      var bottom = lakeTop(p[0]);
      if (!isFinite(bottom)) bottom = p[1] + 0.12 * H;
      var L = (bottom - p[1]) * (0.55 + 0.45 * hash(i, 41));
      var slant = (p[0] < cx ? 0.25 : -0.2) + (hash(i, 43) - 0.5) * 0.2;
      b.segClip(p[0], p[1] + 1.5, p[0] + slant * L, p[1] + L, hash(i, 45) < 0.3 ? 'lavender' : 'slate', { a: 0.38, w: 0.7, z: 0.4 });
    });
    for (k = 1; k <= 3; k++) b.dots(rim.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0], p[1] + k * 0.022 * H + 3 * Math.sin(p[0] * 0.02 + k)]; }), 4, 'stone', { a: 0.4, r: 0.6, z: 0.4 });
    rim.forEach(function (p, i) { if (hash(i, 51) < 0.3) b.pt(p[0], p[1] + b.r(1, 6), 'snow', { a: 0.8, r: 0.8, amb: 3, z: 0.4 }); });
    b.lineClip(rim, 'ink', { a: 0.85, w: 0.95, z: 0.4 });
    b.occlude(rim);

    // the hatched peak on the left
    var peak = b.ridge([[-0.05, 0.5], [0.01, 0.46], [0.05, 0.42], [0.085, 0.395], [0.11, 0.41], [0.14, 0.435], [0.18, 0.46], [0.24, 0.5]], 0.012, 14, 105, 4, true);
    b.hatch(peak, 2, PI / 2 + 0.35, 10, 60, 'lavender', { a: 0.38, w: 0.7, z: 0.3 }, 107);
    b.dots(peak, 3, 'ink', { a: 0.8, r: 0.75, z: 0.3, drop: 0.02 });
    b.occlude(peak);

    // distant range behind the rim
    var dist = b.ridge([[0.3, 0.42], [0.45, 0.37], [0.6, 0.33], [0.75, 0.27], [0.88, 0.29], [1.05, 0.3]], 0.01, 10, 101, 6);
    b.dots(dist, 3.5, 'haze', { a: 0.5, r: 0.65, z: 0 });

    b.cloud(0.6 * W, 0.07 * H, 1, 111, 'haze');
    b.stars(b.n(60), 0.4);
  }

  // CONTACT — the Matterhorn above Zermatt.
  function matterhorn(b) {
    var W = b.W, H = b.H, D = b.D, k, x, y;

    // Zermatt along the bottom right: chalets, church, warm lights
    var ground = b.ridge([[0.55, 0.97], [0.68, 0.93], [0.8, 0.915], [0.9, 0.905], [1.05, 0.9]], 0.004, 6, 121, 5);
    b.line(ground, 'ivory', { a: 0.6, w: 0.8, z: 1 });
    var houseTops = [];
    x = 0.7 * W;
    while (x < 1.02 * W) {
      var gy = yOn(ground, x), w = b.r(12, 20) * D, h = b.r(8, 14) * D, rh = w * 0.45;
      if (Math.abs(x - 0.88 * W) < 14 * D) {
        // church: nave and tower with a spire
        b.line([[x, gy], [x, gy - 14 * D], [x + 18 * D, gy - 14 * D], [x + 18 * D, gy]], 'ivory', { a: 0.9, amb: 0, z: 1 });
        b.line([[x + 18 * D, gy], [x + 18 * D, gy - 46 * D], [x + 26 * D, gy - 46 * D], [x + 26 * D, gy]], 'ivory', { a: 0.95, amb: 0, z: 1 });
        b.line([[x + 17 * D, gy - 46 * D], [x + 22 * D, gy - 70 * D], [x + 27 * D, gy - 46 * D]], 'ivory', { a: 0.95, amb: 0, z: 1 });
        b.pt(x + 22 * D, gy - 38 * D, 'gold', { a: 0.9, r: 1.3, amb: 0, z: 1 });
        houseTops.push([x, gy - 14 * D], [x + 22 * D, gy - 70 * D], [x + 26 * D, gy - 46 * D]);
        x += 30 * D;
        continue;
      }
      b.line([[x, gy], [x, gy - h], [x + w, gy - h], [x + w, gy]], b.rand() < 0.5 ? 'ivory' : 'gold', { a: 0.85, amb: 0, z: 1 });
      b.line([[x - 2.5, gy - h + 1.5], [x + w / 2, gy - h - rh], [x + w + 2.5, gy - h + 1.5]], 'ivory', { a: 0.9, amb: 0, z: 1 });
      if (b.rand() < 0.7) b.pt(x + w * b.r(0.3, 0.7), gy - h * 0.55, 'light', { a: 0.9, r: 1, amb: 3, z: 1 });
      houseTops.push([x - 2, gy - h], [x + w / 2, gy - h - rh], [x + w + 2, gy - h]);
      x += w + b.r(2, 9) * D;
    }
    houseTops.sort(function (p, q) { return p[0] - q[0]; });
    b.occlude(ground);

    // foreground hills: dotted ridges, combs on the left
    var hillL = b.ridge([[-0.05, 0.66], [0.05, 0.62], [0.12, 0.64], [0.2, 0.69], [0.3, 0.76], [0.42, 0.84], [0.55, 0.92], [0.62, 0.97]], 0.01, 9, 131, 4);
    b.comb(hillL.filter(function (p) { return p[0] < 0.3 * W; }), 2, 0.01 * H, 0.07 * H, 'ink', { a: 0.4, w: 0.7, z: 0.8 }, 133);
    b.dots(hillL, 3.4, 'stone', { a: 0.7, r: 0.75, z: 0.8 });
    for (k = 1; k <= 3; k++) b.dots(hillL.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0], p[1] + k * 0.05 * H]; }), 5, 'stone', { a: 0.35, r: 0.6, z: 0.8 });
    b.occlude(hillL);
    var hillR = b.ridge([[0.5, 0.95], [0.6, 0.86], [0.7, 0.8], [0.8, 0.77], [0.9, 0.76], [1.05, 0.77]], 0.008, 8, 135, 5);
    b.dots(hillR, 3.6, 'stone', { a: 0.6, r: 0.7, z: 0.8 });
    b.stipple(0.5 * W, W, 0.75 * H, 0.92 * H, b.n(200), function (xq, yq) { return yq > yOn(hillR, xq) + 3; }, 'sage', { a: 0.35, r: 0.6, z: 0.8 });
    b.occlude(hillR);

    // mid ranges with lavender stipple
    var mid = b.ridge([[0.3, 0.6], [0.38, 0.53], [0.45, 0.49], [0.52, 0.47], [0.58, 0.44], [0.64, 0.46], [0.7, 0.5], [0.78, 0.52], [0.86, 0.49], [0.93, 0.47], [1.05, 0.5]], 0.014, 14, 141, 4, true);
    b.hatch(mid, 2, PI / 2 - 0.3, 8, 40, 'slate', { a: 0.32, w: 0.6, z: 0.5 }, 143);
    b.stipple(0.3 * W, W, 0.44 * H, 0.75 * H, b.n(420), function (xq, yq) { return yq > yOn(mid, xq) + 2 && yq < yOn(mid, xq) + 0.12 * H; }, 'lavender', { a: 0.5, r: 0.65, z: 0.5 });
    b.dots(mid, 3, 'ink', { a: 0.75, r: 0.7, z: 0.5, drop: 0.03 });
    mid.forEach(function (p, i) { if (hash(i, 145) < 0.25) b.pt(p[0], p[1] + b.r(1, 6), 'snow', { a: 0.8, r: 0.8, amb: 3, z: 0.5 }); });
    b.occlude(mid);

    // the Matterhorn: hooked summit, Hörnli ridge, sheer north face, Zmutt
    var cps = [[0.5, 0.52], [0.56, 0.48], [0.62, 0.445], [0.665, 0.41], [0.7, 0.37], [0.725, 0.325], [0.745, 0.275], [0.763, 0.22], [0.778, 0.165], [0.79, 0.12], [0.798, 0.09], [0.803, 0.075], [0.808, 0.068], [0.814, 0.07],
               [0.82, 0.082], [0.827, 0.105], [0.838, 0.14], [0.852, 0.18], [0.87, 0.222], [0.892, 0.262], [0.92, 0.3], [0.955, 0.335], [1.0, 0.365], [1.05, 0.385]];
    var sil = b.ridge(cps, 0.006, 40, 151, 3, true, true);
    var sx = 0.808 * W, sy = 0.068 * H, base = 0.48 * H;
    var leftR = sil.filter(function (p) { return p[0] <= sx; }), rightR = sil.filter(function (p) { return p[0] >= sx; });
    function edgeX(yq) { return sx - (yq - sy) * 0.08 - 4 * Math.sin(yq * 0.05); }
    // east face (left of the edge): hatching down and to the right, ivory
    b.hatch(leftR, 1, PI / 2 - 0.55, 12, 95, 'ink', { a: 0.42, w: 0.6, z: 0.45 }, 153, function (xq, yq) { return xq < edgeX(yq) && yq < base; });
    // north face (right): hatching down and to the left, lavender
    b.hatch(rightR, 1, PI / 2 + 0.42, 12, 120, 'lavender', { a: 0.45, w: 0.6, z: 0.45 }, 155, function (xq, yq) { return xq > edgeX(yq) && yq < base; });
    var edge = [];
    for (y = sy + 3; y < base; y += 6) edge.push([edgeX(y), y]);
    b.line(edge, 'snow', { a: 0.6, w: 0.8, z: 0.45 });
    // snow and lavender stipple on the faces
    var leftByY = leftR.map(function (p) { return [p[1], p[0]]; }).sort(function (p, q) { return p[0] - q[0]; });
    var rightByY = rightR.map(function (p) { return [p[1], p[0]]; }).sort(function (p, q) { return p[0] - q[0]; });
    for (k = 0; k < b.n(900); k++) {
      y = lerp(sy + 2, base, Math.pow(b.rand(), 1.25));
      var xa = yOn(leftByY, y), xb = yOn(rightByY, y);
      if (!isFinite(xa)) xa = 0.5 * W;
      if (!isFinite(xb)) xb = W;
      x = lerp(xa, xb, b.rand());
      if (!b.vis(x, y)) continue;
      var onRight = x > edgeX(y);
      if (y < sy + 0.12 * H || b.rand() < 0.35) b.pt(x, y, 'snow', { a: 0.8, r: 0.75, amb: 3, z: 0.45 });
      else if (onRight) b.pt(x, y, 'lavender', { a: 0.55, r: 0.7, z: 0.45 });
    }
    b.lineClip(sil, 'snow', { a: 0.95, w: 1.15, z: 0.45 });
    b.occlude(sil);

    // banner cloud and far ranges
    for (k = 0; k < b.n(110); k++) { var t3 = Math.pow(b.rand(), 0.8); b.pt(sx + 10 + t3 * 0.16 * W, sy + 4 + t3 * 0.04 * H + (b.rand() - 0.5) * (6 + 26 * t3), 'haze', { a: 0.5 * (1 - t3 * 0.6), r: 0.7, amb: 5, g: 171, z: 0.1 }); }
    var far = b.ridge([[0.3, 0.46], [0.42, 0.41], [0.52, 0.38], [0.6, 0.4], [0.7, 0.34], [0.78, 0.37], [1.05, 0.32]], 0.012, 12, 161, 5);
    b.dots(far, 3.3, 'haze', { a: 0.55, r: 0.65, z: 0.1 });
    b.cloud(0.42 * W, 0.08 * H, 0.9, 181, 'haze');
    b.stars(b.n(60), 0.4);
    void houseTops;
  }

  var SCENES = { home: home, experiences: bruges, projects: crater, contact: matterhorn };
  var SEEDS = { home: 1, experiences: 2, projects: 3, contact: 4 };

  // ---------------------------------------------------------------------------
  // Compile scenes into equal-sized, spatially sorted pools

  var W = 0, H = 0, compiled = {};
  function lineCx(p) { var s = 0; for (var i = 0; i < M; i++) s += p[i * 2]; return s / M; }
  function finish(pool) {
    return function (e) {
      e.rd = RGB.dark[e.c] || [150, 150, 150];
      e.rl = RGB.light[e.c] || [120, 120, 120];
      e.cx = pool === 'L' ? lineCx(e.p) : pool === 'S' ? (e.x0 + e.x1) / 2 : e.x;
      return e;
    };
  }
  function clone(e) { var c = {}; for (var k in e) c[k] = e[k]; if (e.p) c.p = new Float32Array(e.p); c.a = 0; return c; }

  function compileAll() {
    compiled = {};
    Object.keys(SCENES).forEach(function (id) {
      var b = new Builder(W, H, SEEDS[id] * 7919);
      SCENES[id](b);
      compiled[id] = { L: b.L.map(finish('L')), P: b.P.map(finish('P')), S: b.S.map(finish('S')), G: b.G.map(finish('G')) };
    });
    ['L', 'P', 'S', 'G'].forEach(function (pool) {
      var max = 0;
      Object.keys(compiled).forEach(function (id) { max = Math.max(max, compiled[id][pool].length); });
      Object.keys(compiled).forEach(function (id) {
        var arr = compiled[id][pool], r = rng(max + pool.charCodeAt(0) * 13 + id.length * 31);
        if (!arr.length) arr.push(finish(pool)({ x: W * 0.8, y: H * 0.2, ch: '+', c: 'ink', a: 0, amb: 0, amp: 0, z: 0, g: 0 }));
        while (arr.length < max) arr.push(clone(arr[Math.floor(r() * arr.length)]));
        arr.sort(function (p, q) { return p.cx - q.cx; });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Transition: source → abstract ribbon → destination

  var src = null, dst = null, current = null, tStart = 0, moving = false, dir = 1, delays = {};
  var reduced = false;

  function computeDelays() {
    ['L', 'P', 'S', 'G'].forEach(function (pool) {
      var a = src[pool], d = dst[pool], out = new Float32Array(a.length);
      for (var i = 0; i < a.length; i++) {
        var c = clamp(((a[i].cx + d[i].cx) / 2) / W, 0, 1);
        out[i] = SPREAD * (dir > 0 ? c : 1 - c) + 0.15 * ((a[i].z + d[i].z) / 2) + 0.08 * hash(i, pool.charCodeAt(0));
      }
      delays[pool] = out;
    });
  }
  function uAt(pool, i, tau, extra) {
    if (!moving) return 1;
    return clamp((tau - delays[pool][i] - (extra || 0)) / DUR, 0, 1);
  }

  // The ribbon: a bundle of travelling sine curves across the middle.
  function waveY(f, x, tau) {
    var xn = clamp(x / W, -0.1, 1.1);
    return H * (0.5 + 0.026 * (f - 3)) + H * 0.085 * Math.sin(xn * TAU * 0.8 + f * 0.5 - tau * 1.5) * (0.45 + 0.55 * Math.sin(clamp(xn, 0, 1) * PI));
  }
  // Two-phase position along source → mid → destination.
  function phase(s, m, d, u) {
    if (u <= 0) return s;
    if (u >= 1) return d;
    return u < 0.5 ? lerp(s, m, ease(u * 2)) : lerp(m, d, ease(u * 2 - 1));
  }
  function midAlpha(a, d, u) {
    var m = Math.max(a, d) * 0.7;
    return u < 0.5 ? lerp(a, m, ease(u * 2)) : lerp(m, d, ease(u * 2 - 1));
  }

  // Geometry at time tau. Used by both the renderer and snapshots.
  var LP = new Float32Array(M * 2);
  function lineGeom(i, tau) {
    var a = src.L[i], d = dst.L[i], f = i % 7, cx = (a.cx + d.cx) / 2, span = Math.min(220, Math.max(a.len || 60, d.len || 60));
    for (var k = 0; k < M; k++) {
      var u = uAt('L', i, tau, 0.12 * k / (M - 1));
      var mx = cx + (k / (M - 1) - 0.5) * span;
      LP[k * 2] = phase(a.p[k * 2], mx, d.p[k * 2], u);
      LP[k * 2 + 1] = phase(a.p[k * 2 + 1], waveY(f, mx, tau), d.p[k * 2 + 1], u);
    }
    return LP;
  }
  function pointGeom(pool, i, tau, out) {
    var a = src[pool][i], d = dst[pool][i], u = uAt(pool, i, tau);
    var mx = (a.x + d.x) / 2 + (hash(i, 2) - 0.5) * 24, f = Math.floor(hash(i, 1) * 7);
    out[0] = phase(a.x, mx, d.x, u);
    out[1] = phase(a.y, waveY(f, mx, tau) + (hash(i, 3) - 0.5) * 10, d.y, u);
    out[2] = u;
  }
  function segGeom(i, tau, out) {
    var a = src.S[i], d = dst.S[i], u = uAt('S', i, tau);
    var mx = (a.cx + d.cx) / 2, baseY = H * 0.83;
    var h = H * 0.2 * gauss(mx / W, 0.62, 0.17) * (0.2 + 0.8 * hash(i, 4)) + 3;
    out[0] = phase(a.x0, mx, d.x0, u); out[1] = phase(a.y0, baseY - h, d.y0, u);
    out[2] = phase(a.x1, mx, d.x1, u); out[3] = phase(a.y1, baseY, d.y1, u);
    out[4] = u;
  }

  function mixStyle(a, d, u, extra) {
    var e = {
      c: u < 0.5 ? a.c : d.c, a: u >= 1 ? d.a : u <= 0 ? a.a : lerp(a.a, d.a, u), w: lerp(a.w || 1, d.w || 1, u), r: lerp(a.r || 1, d.r || 1, u),
      dash: u < 0.5 ? a.dash : d.dash, amb: u < 0.5 ? a.amb : d.amb, amp: u < 0.5 ? a.amp : d.amp,
      z: lerp(a.z, d.z, u), g: u < 0.5 ? a.g : d.g, len: lerp(a.len || 0, d.len || 0, u),
      rd: [lerp(a.rd[0], d.rd[0], u), lerp(a.rd[1], d.rd[1], u), lerp(a.rd[2], d.rd[2], u)],
      rl: [lerp(a.rl[0], d.rl[0], u), lerp(a.rl[1], d.rl[1], u), lerp(a.rl[2], d.rl[2], u)]
    };
    if (u > 0 && u < 1) e.a = midAlpha(a.a, d.a, u);
    for (var k in extra) e[k] = extra[k];
    return e;
  }

  // Freeze the current in-between state as a new source (for redirects).
  function snapshot(tau) {
    var s = { L: [], P: [], S: [], G: [] }, i, V = [0, 0, 0, 0, 0];
    for (i = 0; i < dst.L.length; i++) {
      var p = new Float32Array(lineGeom(i, tau)), um = uAt('L', i, tau, 0.06);
      var e = mixStyle(src.L[i], dst.L[i], um, { p: p });
      e.cx = lineCx(p);
      s.L.push(e);
    }
    ['P', 'G'].forEach(function (pool) {
      for (i = 0; i < dst[pool].length; i++) {
        pointGeom(pool, i, tau, V);
        var x = { x: V[0], y: V[1], cx: V[0] };
        if (pool === 'G') x.ch = V[2] < 0.5 ? src.G[i].ch : dst.G[i].ch;
        s[pool].push(mixStyle(src[pool][i], dst[pool][i], V[2], x));
      }
    });
    for (i = 0; i < dst.S.length; i++) {
      segGeom(i, tau, V);
      s.S.push(mixStyle(src.S[i], dst.S[i], V[4], { x0: V[0], y0: V[1], x1: V[2], y1: V[3], cx: (V[0] + V[2]) / 2 }));
    }
    return s;
  }

  // Ambient offset: [dx, dy, alphaMul].
  function ambient(type, amp, x, y, i, k, g, t, out) {
    out[0] = 0; out[1] = 0; out[2] = 1;
    if (!type || !amp) return;
    if (type === 1) out[1] = amp * 1.1 * wob(i * 37 + k, t);
    else if (type === 2) {
      out[0] = amp * 1.8 * Math.sin(y * 0.08 + t * 0.5 + k * 0.3 + i);
      out[1] = amp * 1.1 * Math.sin(x * 0.045 + t * 0.7 + i * 1.3);
      out[2] = 0.75 + 0.25 * Math.sin(t * 0.9 + x * 0.02 + i);
    } else if (type === 3) {
      out[2] = 0.3 + 0.7 * smooth(0.5 + 0.9 * Math.sin(t * (0.05 + 0.12 * hash(i, 17)) + hash(i, 19) * TAU));
    } else if (type === 4) {
      out[0] = amp * 16 * Math.sin(t * 0.045 + g * 1.7);
      out[1] = amp * 0.9 * Math.sin(t * 0.6 + g);
    } else if (type === 5) {
      out[0] = amp * 10 * Math.sin(t * 0.03 + g);
      out[1] = amp * 2 * Math.sin(t * 0.05 + x * 0.01);
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering

  var canvas, ctx, dpr = 1, mask = null, navMask = null, dark = true;
  var AV = [0, 0, 1], AV2 = [0, 0, 1], V = [0, 0, 0, 0, 0];

  function colorStr(a, d, u) {
    var A = dark ? a.rd : a.rl, C = dark ? d.rd : d.rl;
    return 'rgb(' + Math.round(lerp(A[0], C[0], u)) + ',' + Math.round(lerp(A[1], C[1], u)) + ',' + Math.round(lerp(A[2], C[2], u)) + ')';
  }
  function alphaOf(a, d, u) { return u <= 0 ? a.a : u >= 1 ? d.a : midAlpha(a.a, d.a, u); }
  function amb2(a, d, u, x, y, i, k, t) {
    ambient(a.amb, a.amp, x, y, i, k, a.g, t, AV);
    ambient(d.amb, d.amp, x, y, i, k, d.g, t, AV2);
    // ambient fades out while in transit, returns on arrival
    var on = u <= 0 ? 1 : u >= 1 ? 1 : 0;
    var w = u >= 0.5 ? 1 : 0;
    return [lerp(AV[0], AV2[0], w) * on, lerp(AV[1], AV2[1], w) * on, lerp(AV[2], AV2[2], w)];
  }

  var batch = { key: null, kind: null };
  function begin(kind, key, color, alpha, width, dash) {
    if (batch.key === key && batch.kind === kind) return;
    flush();
    batch.key = key; batch.kind = kind;
    ctx.globalAlpha = alpha;
    if (kind === 'fill') ctx.fillStyle = color;
    else { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash ? [2.5, 3.5] : []); }
    ctx.beginPath();
  }
  function flush() {
    if (!batch.key) return;
    if (batch.kind === 'fill') ctx.fill(); else ctx.stroke();
    batch.key = null;
  }

  function render(now) {
    var t = reduced ? 400 : now / 1000 + T0;
    var tau = moving ? (now - tStart) / 1000 : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var i, k, a, d, u, al, col, q, key;

    // segments
    for (i = 0; i < dst.S.length; i++) {
      a = src.S[i]; d = dst.S[i];
      segGeom(i, tau, V); u = V[4];
      al = alphaOf(a, d, u);
      if (al < 0.01) continue;
      q = amb2(a, d, u, V[0], V[1], i, 0, t);
      al *= q[2];
      col = colorStr(a, d, u);
      var wd = u > 0 && u < 1 ? phase(a.w, 0.8, d.w, u) : lerp(a.w, d.w, u);
      key = col + Math.round(al * 25) + '|' + wd.toFixed(1);
      begin('stroke', key, col, Math.round(al * 25) / 25, wd, 0);
      var jitterOnlyTop = (u >= 0.5 ? d.amb : a.amb) === 1;
      ctx.moveTo(V[0] + q[0], V[1] + q[1]);
      ctx.lineTo(V[2] + q[0], V[3] + (jitterOnlyTop ? 0 : q[1]));
    }
    flush();

    // lines
    for (i = 0; i < dst.L.length; i++) {
      a = src.L[i]; d = dst.L[i];
      var um = uAt('L', i, tau, 0.06);
      al = alphaOf(a, d, um);
      if (al < 0.01) continue;
      col = colorStr(a, d, um);
      var lw = lerp(a.w, d.w, um), dash = um < 0.5 ? a.dash : d.dash;
      key = col + Math.round(al * 25) + '|' + lw.toFixed(1) + dash;
      begin('stroke', key, col, Math.round(al * 25) / 25, lw, dash);
      var P = lineGeom(i, tau);
      for (k = 0; k < M; k++) {
        q = amb2(a, d, um, P[k * 2], P[k * 2 + 1], i, k, t);
        if (k === 0) ctx.moveTo(P[0] + q[0], P[1] + q[1]); else ctx.lineTo(P[k * 2] + q[0], P[k * 2 + 1] + q[1]);
      }
    }
    flush();

    // points
    for (i = 0; i < dst.P.length; i++) {
      a = src.P[i]; d = dst.P[i];
      pointGeom('P', i, tau, V); u = V[2];
      al = alphaOf(a, d, u);
      if (al < 0.01) continue;
      q = amb2(a, d, u, V[0], V[1], i, 0, t);
      al *= q[2];
      col = colorStr(a, d, u);
      key = col + Math.round(al * 25);
      begin('fill', key, col, Math.round(al * 25) / 25);
      var rr = lerp(a.r, d.r, u), px = V[0] + q[0], py = V[1] + q[1];
      if (rr > 1.3) { ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, TAU); }
      else ctx.rect(px - rr, py - rr, rr * 2, rr * 2);
    }
    flush();

    // glyphs
    ctx.font = '8px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (i = 0; i < dst.G.length; i++) {
      a = src.G[i]; d = dst.G[i];
      pointGeom('G', i, tau, V); u = V[2];
      al = alphaOf(a, d, u);
      if (al < 0.01) continue;
      q = amb2(a, d, u, V[0], V[1], i, 0, t);
      ctx.globalAlpha = al * q[2];
      ctx.fillStyle = colorStr(a, d, u);
      ctx.fillText(u < 0.5 ? a.ch : d.ch, V[0], V[1] + 3);
    }

    // Thin the landscape behind the reading column and the nav.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    if (navMask) {
      var ng = ctx.createRadialGradient(navMask.x, navMask.y, 10, navMask.x, navMask.y, navMask.r);
      ng.addColorStop(0, 'rgba(0,0,0,' + navMask.s + ')');
      ng.addColorStop(0.6, 'rgba(0,0,0,' + navMask.s * 0.8 + ')');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(navMask.x - navMask.r, navMask.y - navMask.r, navMask.r * 2, navMask.r * 2);
    }
    if (mask) {
      var span = mask.r - mask.l + 300, edge = 150 / span;
      var gr = ctx.createLinearGradient(mask.l - 150, 0, mask.r + 150, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(edge, 'rgba(0,0,0,' + mask.s + ')');
      gr.addColorStop(1 - edge, 'rgba(0,0,0,' + mask.s + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(mask.l - 150, 0, span, H);
    }
    ctx.globalCompositeOperation = 'source-over';

    if (moving && tau > SPREAD + 0.15 + 0.08 + 0.12 + DUR + 0.05) { src = dst; moving = false; }
  }

  // ---------------------------------------------------------------------------
  // Runtime

  var layer = document.getElementById('art');
  if (!layer) { window.Art = { show: function () {} }; return; }
  canvas = document.createElement('canvas');
  layer.appendChild(canvas);
  ctx = canvas.getContext('2d');
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced = motion.matches;
  var T0 = 100 + Math.random() * 1000, last = 0, running = false;

  function measure() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = layer.clientWidth; H = layer.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var s = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--land-mask')) || 0.6;
    var inner = document.querySelector('.page:not([hidden]) .inner') || document.querySelector('.content');
    if (inner && W > 720) {
      var rc = inner.getBoundingClientRect();
      mask = { l: rc.left - 10, r: rc.right + 10, s: s };
    } else mask = { l: W * 0.04, r: W * 0.96, s: s * 0.85 };
    var nav = document.querySelector('.primary-nav ul');
    if (nav && W > 720) {
      var nr = nav.getBoundingClientRect();
      navMask = { x: nr.left + nr.width / 2, y: nr.top + nr.height / 2, r: Math.max(nr.width, nr.height) * 1.25, s: Math.min(0.85, s + 0.2) };
    } else navMask = null;
    compileAll();
    if (current) { src = dst = compiled[current]; moving = false; }
  }

  function loop(ts) {
    if (reduced) { running = false; return; }
    requestAnimationFrame(loop);
    if (ts - last < (moving ? 30 : 41)) return;
    last = ts;
    render(ts);
  }
  function start() {
    if (reduced) { render(performance.now()); return; }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  function show(page) {
    if (!compiled[page] || page === current) return;
    var now = performance.now();
    if (!current || reduced) {
      src = dst = compiled[page];
      moving = false;
    } else {
      var from = moving ? snapshot((now - tStart) / 1000) : dst;
      dir = ORDER.indexOf(page) >= ORDER.indexOf(current) ? 1 : -1;
      src = from;
      dst = compiled[page];
      tStart = now;
      moving = true;
      computeDelays();
    }
    current = page;
    start();
  }

  function readTheme() { dark = document.documentElement.getAttribute('data-theme') !== 'light'; }
  readTheme();
  measure();
  window.addEventListener('resize', function () { measure(); render(performance.now()); });
  new MutationObserver(function () { readTheme(); if (reduced) render(performance.now()); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  var onMotion = function () { reduced = motion.matches; start(); };
  if (motion.addEventListener) motion.addEventListener('change', onMotion); else if (motion.addListener) motion.addListener(onMotion);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (src) render(performance.now()); });

  window.Art = { show: show };
})();
