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
      ink: '#d9d6cc', dim: '#8f938f', sky: '#9a93bd', haze: '#8f95bf', far: '#7f9fd0', slate: '#7f93b4',
      rock: '#a7a395', stone: '#aaa497', snow: '#eeeadb', ivory: '#e8ddbf', sage: '#86a77c', moss: '#7fa05e',
      meadow: '#b0cd6c', teal: '#6ea8a4', water: '#6b97c8', deep: '#5a80b3', gold: '#d8b96e',
      rust: '#c4926c', lavender: '#aa9ad8', light: '#f2cd78', figure: '#f2eee2'
    },
    light: {
      ink: '#3f423d', dim: '#8a8c86', sky: '#9b8fc4', haze: '#9599c2', far: '#5f82b8', slate: '#62779a',
      rock: '#7b7566', stone: '#8b8475', snow: '#6f87ad', ivory: '#a28a58', sage: '#628a5a', moss: '#5a7d40',
      meadow: '#73993a', teal: '#3c8480', water: '#4677ad', deep: '#3b6499', gold: '#a8812f',
      rust: '#9e6743', lavender: '#7d6cb8', light: '#c48a20', figure: '#2f322d'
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
  // Scenes — artwork first. Major forms are hand-placed (fractions of the
  // viewport, see docs/reference.png); procedural helpers only add the
  // secondary texture: dotted columns, hatching, stipple, reflections.
  // Each scene frames the centred content from both sides.

  // Shared bits ---------------------------------------------------------------
  function F(b, pts) { return pts.map(function (p) { return [p[0] * b.W, p[1] * b.H]; }); }

  // Dotted columns hanging below a ridge (the reference's "elevation data").
  function dropColumns(b, ridge, every, minL, maxL, c, a, seed) {
    for (var k = 0; k < ridge.length; k += every) {
      var x = ridge[k][0], y0 = ridge[k][1] + 4;
      var len = lerp(minL, maxL, Math.pow(vnoise(x / b.W * 18, seed), 1.5)) * b.H;
      for (var y = y0; y < y0 + len; y += 3.4) {
        if (hash(Math.round(y), k + seed) < 0.18 || !b.vis(x, y)) continue;
        b.pt(x, y, c, { a: a * (1 - 0.7 * (y - y0) / len), r: 0.65, amb: 1, z: 0.5 });
      }
    }
  }
  // Meadow: a plotted terrain curve with rising bars (a histogram of grass).
  function meadow(b, cps, seed, o) {
    var r = b.ridge(cps, 0.004, 7, seed, 5);
    b.dots(r, 3, 'meadow', { a: 0.85, r: 0.8, z: 1, drop: 0.04 });
    r.forEach(function (p, i) {
      var h = Math.pow(vnoise(p[0] / b.W * 22, seed), 1.8) * (o && o.tall || 30) + 2 + 6 * hash(i, seed + 5);
      if (h > 3 && hash(i, seed) < 0.8) {
        b.seg(p[0], p[1] - 1, p[0], p[1] - h, hash(i, seed + 1) < 0.7 ? 'meadow' : 'sage', { a: 0.55, w: 0.8, z: 1 });
        b.pt(p[0], p[1] - h - 1.5, 'meadow', { a: 0.85, r: 0.85, amb: 3, z: 1 });
      }
    });
    b.stipple(r[0][0], r[r.length - 1][0], Math.min.apply(null, r.map(function (p) { return p[1]; })), b.H, b.n(260), function (x, y) { return y > yOn(r, x) + 3 && y < yOn(r, x) + 0.1 * b.H; }, function () { return b.rand() < 0.65 ? 'meadow' : 'sage'; }, { a: 0.5, r: 0.7, z: 1 });
    return r;
  }
  // Angular facet strokes on a peak: hand-placed lines suggesting rock faces.
  function facets(b, lines, c, a) {
    lines.forEach(function (ln) { b.lineClip(F(b, ln), c, { a: a, w: 0.9, z: 0.5 }); });
  }

  // HOME — Swiss Alpine valley -------------------------------------------------
  function home(b) {
    var W = b.W, H = b.H;

    // foreground: two green hills, the figure on the right knoll
    var gR = meadow(b, [[0.44, 1.0], [0.55, 0.93], [0.65, 0.885], [0.74, 0.86], [0.82, 0.84], [0.88, 0.845], [0.95, 0.865], [1.04, 0.88]], 201);
    var fx = 0.825 * W, fy = yOn(gR, fx) - 1, s = clamp(H / 900, 0.85, 1.2);
    b.seg(fx - 1.6 * s, fy, fx - 0.4 * s, fy - 7 * s, 'figure', { a: 1, w: 1.3, amb: 0, z: 1 });
    b.seg(fx + 1.4 * s, fy, fx + 0.3 * s, fy - 7 * s, 'figure', { a: 1, w: 1.3, amb: 0, z: 1 });
    b.seg(fx, fy - 7 * s, fx, fy - 14 * s, 'figure', { a: 1, w: 2.2, amb: 0, z: 1 });
    b.pt(fx, fy - 16.5 * s, 'figure', { a: 1, r: 1.9 * s, amb: 0, z: 1 });
    b.occlude(gR);
    var gL = meadow(b, [[-0.04, 0.86], [0.05, 0.81], [0.12, 0.785], [0.19, 0.8], [0.27, 0.85], [0.36, 0.92], [0.46, 0.99]], 203);
    b.occlude(gL);

    // valley floor between the hills: faint converging dotted lines
    b.dots(F(b, [[0.3, 0.64], [0.4, 0.68], [0.5, 0.71], [0.6, 0.68], [0.72, 0.63]]), 4, 'far', { a: 0.4, r: 0.6, z: 0.7 });
    b.dots(F(b, [[0.25, 0.7], [0.38, 0.75], [0.5, 0.78], [0.64, 0.74], [0.78, 0.69]]), 5, 'sage', { a: 0.35, r: 0.6, z: 0.7 });

    // lower overlapping ranges (dotted)
    var l2 = b.ridge([[-0.04, 0.36], [0.05, 0.31], [0.1, 0.335], [0.17, 0.39], [0.25, 0.46], [0.33, 0.52], [0.43, 0.59]], 0.008, 10, 211, 5);
    var r2 = b.ridge([[0.57, 0.6], [0.65, 0.52], [0.73, 0.46], [0.81, 0.43], [0.89, 0.45], [0.96, 0.41], [1.04, 0.43]], 0.008, 10, 213, 5);
    [l2, r2].forEach(function (r, j) {
      b.dots(r, 3.2, 'slate', { a: 0.6, r: 0.7, z: 0.6 });
      dropColumns(b, r, 3, 0.02, 0.09, 'slate', 0.45, 215 + j);
      b.occlude(r);
    });

    // the main ridges: high on both sides, descending toward the centre
    var L1 = b.ridge([[-0.04, 0.21], [0.02, 0.165], [0.055, 0.135], [0.08, 0.11], [0.1, 0.125], [0.125, 0.15], [0.16, 0.2], [0.2, 0.265], [0.24, 0.3], [0.29, 0.355], [0.34, 0.415], [0.4, 0.47], [0.46, 0.52]], 0.012, 22, 221, 4, true);
    var R1 = b.ridge([[0.55, 0.53], [0.6, 0.47], [0.66, 0.4], [0.72, 0.335], [0.77, 0.28], [0.81, 0.23], [0.85, 0.18], [0.875, 0.16], [0.9, 0.175], [0.93, 0.15], [0.955, 0.14], [0.98, 0.16], [1.04, 0.2]], 0.012, 22, 223, 4, true);
    facets(b, [[[0.08, 0.11], [0.095, 0.17], [0.115, 0.22]], [[0.055, 0.135], [0.065, 0.19]], [[0.1, 0.125], [0.13, 0.19], [0.14, 0.24]], [[0.125, 0.15], [0.16, 0.23]]], 'snow', 0.7);
    facets(b, [[[0.875, 0.16], [0.87, 0.22], [0.855, 0.27]], [[0.955, 0.14], [0.96, 0.2], [0.97, 0.24]], [[0.93, 0.15], [0.92, 0.21]], [[0.85, 0.18], [0.83, 0.24], [0.81, 0.29]]], 'snow', 0.7);
    [L1, R1].forEach(function (r, j) {
      b.dots(r.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0] + (j ? -1 : 1) * 10, p[1] + 0.05 * H]; }), 4, 'far', { a: 0.45, r: 0.65, z: 0.5 });
      dropColumns(b, r, 2, 0.02, 0.13, 'far', 0.6, 225 + j);
      r.forEach(function (p, i) { if (p[1] < 0.26 * H && hash(i, 227 + j) < 0.45) b.pt(p[0] + b.r(-2, 2), p[1] + b.r(1, 9), 'snow', { a: 0.85, r: 0.8, amb: 3, z: 0.5 }); });
      b.lineClip(r, 'far', { a: 0.95, w: 1.1, z: 0.5 });
      var run = [];
      r.forEach(function (p) { if (p[1] < 0.24 * H) run.push(p); else { if (run.length > 2) b.lineClip(run, 'snow', { a: 0.7, w: 1, z: 0.5 }); run = []; } });
      if (run.length > 2) b.lineClip(run, 'snow', { a: 0.7, w: 1, z: 0.5 });
    });
    b.occlude(L1); b.occlude(R1);

    // distant ranges through the valley (lavender, dotted)
    b.dots(b.ridge([[0.24, 0.49], [0.32, 0.45], [0.39, 0.42], [0.45, 0.445], [0.51, 0.41], [0.57, 0.44], [0.64, 0.42], [0.72, 0.46]], 0.01, 12, 231, 5), 3.4, 'lavender', { a: 0.55, r: 0.65, z: 0.1 });
    b.dots(b.ridge([[0.3, 0.5], [0.42, 0.47], [0.52, 0.48], [0.62, 0.465], [0.7, 0.5]], 0.008, 12, 233, 6), 4, 'haze', { a: 0.4, r: 0.6, z: 0.1 });

    b.cloud(0.27 * W, 0.1 * H, 0.9, 241, 'haze');
    b.cloud(0.63 * W, 0.075 * H, 1.1, 243, 'lavender');
    b.stars(b.n(28), 0.45);
  }

  // EXPERIENCES — Bruges -------------------------------------------------------
  // Houses are authored one by one: [x, width, top, roof, colour] in fractions.
  var BRUGES_LEFT = [
    [0.128, 0.044, 0.33, 'step', 'gold'], [0.172, 0.052, 0.235, 'step', 'lavender'],
    [0.224, 0.036, 0.375, 'gable', 'ivory'], [0.26, 0.04, 0.43, 'bell', 'gold']
  ];
  var BRUGES_RIGHT = [
    [0.6, 0.038, 0.43, 'gable', 'ivory'], [0.638, 0.046, 0.355, 'step', 'lavender'], [0.684, 0.034, 0.445, 'bell', 'gold'],
    [0.718, 0.05, 0.3, 'step', 'gold'], [0.768, 0.04, 0.39, 'gable', 'lavender'], [0.808, 0.056, 0.24, 'step', 'ivory'],
    [0.864, 0.044, 0.335, 'bell', 'gold'], [0.908, 0.05, 0.195, 'step', 'lavender'], [0.958, 0.048, 0.285, 'step', 'gold']
  ];
  function bruges(b) {
    var W = b.W, H = b.H, D = b.D, k, x, y;
    var yw = 0.665 * H, quay = 0.645 * H;

    // boat
    var bx = 0.845 * W, by = 0.875 * H, BL = 0.085 * W, g = 7, gun = [], hull = [];
    for (k = 0; k <= 18; k++) {
      var u = k / 18 * 2 - 1;
      gun.push([bx + u * BL / 2, by - 7 - 6 * Math.pow(Math.max(0, u), 3)]);
      hull.push([bx + u * BL / 2 * (0.88 - 0.1 * u * u), by + 6 - 5 * u * u]);
    }
    var bo = { a: 0.9, w: 1, amb: 4, g: g, z: 1 };
    b.line(gun, 'ivory', bo); b.line(hull, 'ivory', bo);
    b.line([gun[0], hull[0]], 'ivory', bo); b.line([gun[18], hull[18]], 'ivory', bo);
    for (k = 3; k < 17; k += 4) b.seg(gun[k][0], gun[k][1] + 1, hull[k][0], hull[k][1] - 1, 'ivory', { a: 0.4, w: 0.7, amb: 4, g: g, z: 1 });
    b.line(hull.map(function (p) { return [p[0], by + 14 + (by + 6 - p[1]) * 0.7]; }), 'ivory', { a: 0.25, w: 0.7, dash: 1, amb: 4, g: g, z: 1 });

    // water: horizontal signals of varied length, spacing and strength
    y = yw + 5;
    while (y < H) {
      x = b.r(-40, 60);
      while (x < W) {
        var len = b.r(20, 180), sg = [];
        for (var xx = x; xx < x + len; xx += 8) sg.push([xx, y + 0.8 * Math.sin(xx * 0.05 + y)]);
        if (sg.length > 1 && b.rand() < 0.7) b.line(sg, b.rand() < 0.6 ? 'water' : 'far', { a: b.r(0.15, 0.4), w: 0.7, amb: 2, z: 0.9 });
        x += len + b.r(30, 160);
      }
      y += b.r(6, 16) * (1 + (y - yw) / H);
    }

    // the long bridge across the centre: deck, parapet, posts, four arches
    var b0 = 0.27 * W, b1 = 0.745 * W;
    function deck(xq) { return 0.618 * H - 0.022 * H * Math.sin(PI * clamp((xq - b0) / (b1 - b0), 0, 1)); }
    var deckPts = [], rail = [];
    for (x = b0; x <= b1; x += 6) { deckPts.push([x, deck(x)]); rail.push([x, deck(x) - 8]); }
    b.line(deckPts, 'ivory', { a: 0.95, w: 1.1, amb: 0, z: 0.85 });
    b.dots(rail, 4, 'gold', { a: 0.8, r: 0.8, amb: 0, z: 0.85, drop: 0 });
    for (x = b0 + 4; x <= b1; x += 13) b.seg(x, deck(x) - 8, x, deck(x), 'gold', { a: 0.55, w: 0.7, amb: 0, z: 0.85 });
    [0.13, 0.37, 0.63, 0.87].forEach(function (t) {
      var ac = lerp(b0, b1, t), ar = (b1 - b0) * 0.11, ah = (yw - deck(ac) - 5) * 0.85, arch = [];
      for (var th = 0.12; th <= PI - 0.12 + 0.001; th += PI / 24) arch.push([ac - Math.cos(th) * ar, yw - Math.sin(th) * ah]);
      b.line(arch, 'ivory', { a: 0.9, w: 1, amb: 0, z: 0.85 });
      b.line(arch.map(function (p) { return [p[0], yw + (yw - p[1]) * 0.7]; }), 'ivory', { a: 0.22, w: 0.8, dash: 1, amb: 2, z: 0.85 });
    });
    b.columns(b0, b1, yw + 3, 0.07 * H, 7, 'gold', { a: 0.35 });
    b.occlude(deckPts.map(function (p) { return [p[0], p[1] - 9]; }));

    // a canal house: facade, roof by type, windows, door, reflection
    function house(spec) {
      var x0 = spec[0] * W, w = spec[1] * W, top = spec[2] * H, roof = spec[3], col = spec[4];
      var x1 = x0 + w, cx = x0 + w / 2, rh = Math.min(w * 1.05, (quay - top) * 0.42), eave = top + rh, rp = [];
      if (roof === 'step') {
        var steps = w > 0.045 * W ? 5 : 4;
        for (var s3 = 0; s3 < steps; s3++) { var fx = x0 + (w / 2) * s3 / steps, fy = eave - rh * s3 / steps; rp.push([fx, fy], [fx, fy - rh / steps]); }
        rp.push([cx - 2.5, top], [cx + 2.5, top]);
        for (s3 = steps - 1; s3 >= 0; s3--) { var gx = x1 - (w / 2) * s3 / steps, gy = eave - rh * s3 / steps; rp.push([gx, gy - rh / steps], [gx, gy]); }
      } else if (roof === 'bell') {
        for (var q2 = 0; q2 <= 12; q2++) { var u2 = q2 / 12; rp.push([lerp(x0, x1, u2), eave - rh * Math.pow(Math.sin(PI * u2), 0.55)]); }
      } else rp.push([cx, top]);
      var outline = [[x0, quay], [x0, eave]].concat(rp, [[x1, eave], [x1, quay]]);
      b.lineClip(outline, col, { a: 0.92, w: 1, amb: 0, z: 0.6 });
      rp.forEach(function (p, i) { if (i % 2 === 0 && b.vis(p[0], p[1])) b.pt(p[0], p[1], col, { a: 0.85, r: 0.8, amb: 0, z: 0.6 }); });
      // gable window and a few floors of windows; not a full grid
      if (b.vis(cx, eave - rh * 0.4)) b.seg(cx, eave - rh * 0.5, cx, eave - rh * 0.5 + 6, 'light', { a: 0.6, w: 2.6 * D, amb: 3, z: 0.6 });
      var floors = Math.max(2, Math.floor((quay - eave) / (0.05 * H))), cols = w > 0.042 * W ? 3 : 2;
      for (var r2 = 0; r2 < floors; r2++) {
        var wy = eave + 10 + r2 * (quay - eave - 26) / floors;
        for (var c2 = 0; c2 < cols; c2++) {
          if (hash(r2 * 7 + c2, spec[0] * 1000) < 0.15) continue;
          var wx = x0 + w * (c2 + 1) / (cols + 1), lit = hash(r2 * 5 + c2, spec[1] * 900) < 0.45;
          if (!b.vis(wx, wy + 9)) continue;
          b.seg(wx, wy, wx, wy + 9, lit ? 'light' : col, { a: lit ? 0.85 : 0.35, w: 3.6 * D, amb: lit ? 3 : 0, z: 0.6 });
        }
        if (r2 > 0 && hash(r2, spec[2] * 500) < 0.5) b.dots([[x0 + 2, wy - 5], [x1 - 2, wy - 5]], 4, col, { a: 0.4, r: 0.6, amb: 0, z: 0.6, drop: 0 });
      }
      if (b.vis(cx, quay - 2)) b.seg(cx, quay - 13, cx, quay, 'rust', { a: 0.65, w: 4.5 * D, amb: 0, z: 0.6 });
      b.columns(x0 + 2, x1 - 2, yw + 3, (quay - top) * 0.45, 4.2, col === 'lavender' ? 'lavender' : 'gold', { a: 0.5 });
      return [[x0 - 1, top], [x1 + 1, top]];
    }
    var tops = [];
    BRUGES_LEFT.concat(BRUGES_RIGHT).forEach(function (sp) { tops = tops.concat(house(sp)); });
    b.line([[-20, quay], [W + 20, quay]], 'stone', { a: 0.45, w: 0.8, amb: 0, z: 0.7 });
    tops.sort(function (p, q) { return p[0] - q[0]; });
    b.occlude(tops.map(function (p) { return [p[0], p[1] - 4]; }).concat([[W + 30, 0.3 * H]]));

    // distant: low gables seen under the bridge line, a faint mountain beyond
    for (x = 0.31 * W; x < 0.58 * W; x += b.r(14, 26) * D) {
      var dt = 0.55 * H + b.r(-0.02, 0.02) * H, dw = b.r(10, 20) * D;
      b.dots([[x, dt + 16], [x, dt], [x + dw / 2, dt - dw * 0.6], [x + dw, dt], [x + dw, dt + 16]], 3, 'lavender', { a: 0.45, r: 0.6, z: 0.2 });
    }
    b.dots(b.ridge([[0.3, 0.48], [0.37, 0.43], [0.43, 0.445], [0.5, 0.4], [0.56, 0.44], [0.63, 0.47]], 0.008, 12, 251, 5), 3.5, 'haze', { a: 0.45, r: 0.6, z: 0.1 });
    // the far-left: two low houses fading into the edge
    [[0.0, 0.05, 0.48], [0.05, 0.045, 0.52]].forEach(function (d2) {
      var x0 = d2[0] * W, w = d2[1] * W, t = d2[2] * H;
      b.dots([[x0, quay], [x0, t + 20], [x0 + w / 2, t], [x0 + w, t + 20], [x0 + w, quay]], 3.4, 'gold', { a: 0.4, r: 0.65, z: 0.4 });
    });

    b.cloud(0.27 * W, 0.08 * H, 0.9, 261, 'haze');
    b.cloud(0.64 * W, 0.06 * H, 1.1, 263, 'lavender');
    b.stars(b.n(24), 0.4);
  }

  // PROJECTS — Crater Lake -----------------------------------------------------
  function crater(b) {
    var W = b.W, H = b.H, k, x, y;
    var cx = 0.52 * W, cy = 0.635 * H, rx = 0.43 * W, ry = 0.105 * H;
    function inLake(xq, yq) { var t = (xq - cx) / rx, v = (yq - cy) / ry; return t * t + v * v < 1; }
    function lakeTop(xq) { var t = (xq - cx) / rx; return Math.abs(t) >= 1 ? Infinity : cy - ry * Math.sqrt(1 - t * t); }

    // foreground forested hills
    [[[-0.04, 0.8], [0.08, 0.765], [0.18, 0.785], [0.3, 0.84], [0.42, 0.92], [0.5, 0.98]],
     [[0.5, 0.98], [0.6, 0.9], [0.7, 0.85], [0.8, 0.82], [0.9, 0.805], [1.04, 0.82]]].forEach(function (cps, j) {
      var r = b.ridge(cps, 0.005, 8, 301 + j, 5);
      b.dots(r, 3, 'meadow', { a: 0.8, r: 0.8, z: 1, drop: 0.04 });
      b.trees(r[0][0], r[r.length - 1][0], function (xq) { return yOn(r, xq); }, b.n(150), 0.12 * H, { z: 1, scale: 1.4 });
      b.stipple(r[0][0], r[r.length - 1][0], 0.76 * H, H, b.n(120), function (xq, yq) { return yq > yOn(r, xq) + 3; }, 'sage', { a: 0.35, r: 0.6, z: 1 });
      b.occlude(r);
    });

    // Wizard Island: a cinder cone of tree-bars inside a dotted profile
    var ix = 0.6 * W, ib = 0.645 * H, iw = 0.085 * W, ih = 0.07 * H, cone = [];
    for (x = ix - iw * 1.25; x <= ix + iw; x += 4) {
      var u = (x - ix) / iw;
      var tp = u < -1 ? ib - 2 * (1.25 + u) : ib - ih * Math.pow(1 - Math.abs(u), 1.2) + (Math.abs(u) < 0.12 ? ih * 0.1 * (1 - Math.abs(u) / 0.12) : 0);
      cone.push([x, tp + fbm(x * 0.07, 9, 3) * 1.5]);
    }
    cone.forEach(function (p, i) {
      if (hash(i, 311) < 0.35) return;
      var hgt = (ib - p[1]) * b.r(0.5, 1);
      b.seg(p[0], ib - 1, p[0], ib - hgt, hash(i, 313) < 0.6 ? 'meadow' : 'sage', { a: 0.75, w: 0.9, z: 0.7 });
      b.pt(p[0], ib - hgt - 1.5, 'meadow', { a: 0.85, r: 0.8, amb: 3, z: 0.7 });
    });
    b.dots(cone, 3, 'ivory', { a: 0.75, r: 0.7, z: 0.7, drop: 0.05 });
    b.line([[ix - iw * 1.3, ib], [ix + iw * 1.05, ib]], 'teal', { a: 0.5, w: 0.8, z: 0.7 });
    b.columns(ix - iw, ix + iw * 0.9, ib + 3, ih * 0.7, 5, 'meadow', { a: 0.35 });
    b.occlude(cone);

    // the lake: varied horizontal signals, sparse points, a dotted shore
    for (y = cy - ry + 3; y < cy + ry; y += b.r(3.5, 8)) {
      var t2 = (y - cy) / ry, half = rx * Math.sqrt(Math.max(0, 1 - t2 * t2));
      x = cx - half + b.r(0, 30);
      while (x < cx + half - 10) {
        var dl = b.r(8, 90), xe = Math.min(x + dl, cx + half);
        if (b.vis(x, y) && b.vis(xe, y) && b.rand() < 0.75) b.seg(x, y, xe, y, b.rand() < 0.55 ? 'water' : b.rand() < 0.5 ? 'far' : 'teal', { a: b.r(0.18, 0.5), w: 0.8, amb: 2, z: 0.6 });
        x = xe + b.r(8, 50);
      }
    }
    b.stipple(cx - rx, cx + rx, cy - ry, cy + ry, b.n(160), inLake, 'water', { a: 0.45, r: 0.6, amb: 2, z: 0.6 });
    var shore = [];
    for (k = 0; k <= 90; k++) { var sa = PI + k / 90 * PI; shore.push([cx + Math.cos(sa) * rx, cy - Math.sin(sa) * ry]); }
    b.dots(shore, 3.2, 'far', { a: 0.6, r: 0.7, z: 0.6 });
    b.columns(0.62 * W, 0.98 * W, cy - ry + 3, 0.06 * H, 6, 'lavender', { a: 0.35 });
    b.columns(0.1 * W, 0.3 * W, cy - ry * 0.5, 0.05 * H, 7, 'far', { a: 0.3 });
    b.occlude(shore.slice(0, 46).concat([[W + 40, cy - ry * 0.2]]));

    // caldera walls: left slope and right cliffs, hatched down to the water
    var Lw = b.ridge([[-0.04, 0.3], [0.03, 0.315], [0.09, 0.35], [0.15, 0.405], [0.2, 0.46], [0.25, 0.51], [0.3, 0.555], [0.34, 0.585]], 0.01, 16, 321, 4, true);
    var Rw = b.ridge([[0.6, 0.54], [0.64, 0.48], [0.68, 0.43], [0.73, 0.395], [0.78, 0.38], [0.83, 0.37], [0.88, 0.375], [0.93, 0.345], [0.97, 0.355], [1.04, 0.36]], 0.012, 18, 323, 4, true);
    b.hatch(Lw, 3, PI / 2 + 0.12, 0.03 * H, 0.14 * H, 'far', { a: 0.4, w: 0.7, z: 0.4 }, 325, function (xq, yq) { return !inLake(xq, yq); });
    Rw.forEach(function (p, i) {
      if (i % 3) return;
      var bot = Math.min(isFinite(lakeTop(p[0])) ? lakeTop(p[0]) : p[1] + 0.12 * H, p[1] + 0.16 * H);
      var L = (bot - p[1]) * b.r(0.45, 1);
      b.segClip(p[0], p[1] + 2, p[0] + b.r(-6, 3), p[1] + L, hash(i, 327) < 0.55 ? 'lavender' : 'far', { a: 0.45, w: 0.7, z: 0.4 });
    });
    [Lw, Rw].forEach(function (r, j) {
      dropColumns(b, r, 4, 0.02, 0.07, 'slate', 0.4, 331 + j);
      b.lineClip(r, j ? 'lavender' : 'far', { a: 0.95, w: 1.05, z: 0.4 });
      r.forEach(function (p, i) { if (hash(i, 333 + j) < 0.08) b.pt(p[0], p[1], 'snow', { a: 0.8, r: 1, z: 0.4 }); });
      b.occlude(r);
    });
    // far rim behind the lake
    b.dots(b.ridge([[0.3, 0.535], [0.38, 0.515], [0.46, 0.5], [0.54, 0.505], [0.62, 0.49]], 0.006, 12, 335, 5), 3.4, 'slate', { a: 0.55, r: 0.65, z: 0.2 });
    b.dots(b.ridge([[0.2, 0.36], [0.32, 0.33], [0.45, 0.35], [0.6, 0.32], [0.75, 0.3]], 0.008, 10, 337, 6), 4, 'haze', { a: 0.4, r: 0.6, z: 0.1 });

    b.cloud(0.3 * W, 0.1 * H, 0.9, 341, 'haze');
    b.cloud(0.72 * W, 0.07 * H, 1, 343, 'lavender');
    b.stars(b.n(24), 0.4);
  }

  // CONTACT — the Matterhorn above Zermatt -------------------------------------
  // Chalets: [x, width, height, roof pitch] in fractions; the church is apart.
  var ZERMATT = [[0.81, 0.022, 0.02, 0.5], [0.836, 0.018, 0.016, 0.55], [0.858, 0.026, 0.022, 0.45], [0.89, 0.02, 0.018, 0.6],
    [0.915, 0.028, 0.024, 0.42], [0.948, 0.019, 0.017, 0.55], [0.972, 0.024, 0.02, 0.5], [0.775, 0.02, 0.017, 0.55], [0.75, 0.016, 0.014, 0.6]];
  function matterhorn(b) {
    var W = b.W, H = b.H, D = b.D, k, x, y;

    // foreground meadow sloping up to the right, village on it
    var gm = meadow(b, [[-0.04, 0.83], [0.08, 0.79], [0.2, 0.8], [0.32, 0.85], [0.45, 0.9], [0.56, 0.915], [0.66, 0.9], [0.76, 0.875], [0.86, 0.865], [0.95, 0.86], [1.04, 0.855]], 401, { tall: 22 });
    ZERMATT.forEach(function (c, i) {
      var x0 = c[0] * W, w = c[1] * W, h = c[2] * H, gy = yOn(gm, x0 + w / 2) - 2, rh = w * c[3] * 0.5;
      var col = i % 3 === 0 ? 'gold' : 'ivory';
      b.line([[x0, gy], [x0, gy - h], [x0 + w, gy - h], [x0 + w, gy]], col, { a: 0.85, amb: 0, z: 0.95 });
      b.line([[x0 - 3, gy - h + 2], [x0 + w / 2, gy - h - rh], [x0 + w + 3, gy - h + 2]], 'ivory', { a: 0.9, amb: 0, z: 0.95 });
      if (hash(i, 403) < 0.75) b.seg(x0 + w * 0.35, gy - h * 0.6, x0 + w * 0.35, gy - h * 0.3, 'light', { a: 0.9, w: 2.4 * D, amb: 3, z: 0.95 });
      if (w > 0.02 * W && hash(i, 405) < 0.6) b.seg(x0 + w * 0.7, gy - h * 0.6, x0 + w * 0.7, gy - h * 0.3, 'light', { a: 0.8, w: 2.4 * D, amb: 3, z: 0.95 });
      b.dots([[x0, gy - h * 0.45], [x0 + w, gy - h * 0.45]], 3, col, { a: 0.4, r: 0.55, amb: 0, z: 0.95, drop: 0 });
    });
    var chx = 0.724 * W, chy = yOn(gm, chx) - 2;
    b.line([[chx - 16 * D, chy], [chx - 16 * D, chy - 15 * D], [chx, chy - 15 * D]], 'ivory', { a: 0.9, amb: 0, z: 0.95 });
    b.line([[chx, chy], [chx, chy - 50 * D], [chx + 9 * D, chy - 50 * D], [chx + 9 * D, chy]], 'ivory', { a: 0.95, amb: 0, z: 0.95 });
    b.line([[chx - 1, chy - 50 * D], [chx + 4.5 * D, chy - 76 * D], [chx + 9 * D + 1, chy - 50 * D]], 'ivory', { a: 0.95, w: 1.1, amb: 0, z: 0.95 });
    b.pt(chx + 4.5 * D, chy - 41 * D, 'gold', { a: 0.9, r: 1.3, amb: 0, z: 0.95 });
    b.occlude(gm);

    // mid hills (dotted) and the dark-green slopes below the mountain
    var mh = b.ridge([[-0.04, 0.6], [0.12, 0.56], [0.26, 0.585], [0.4, 0.62], [0.52, 0.6], [0.64, 0.57], [0.76, 0.59], [0.9, 0.56], [1.04, 0.58]], 0.008, 10, 411, 5);
    b.dots(mh, 3.2, 'sage', { a: 0.6, r: 0.7, z: 0.7 });
    dropColumns(b, mh, 4, 0.02, 0.07, 'sage', 0.35, 413);
    b.occlude(mh);

    // left ranges with snow facets
    var lr = b.ridge([[-0.04, 0.43], [0.04, 0.39], [0.09, 0.405], [0.15, 0.355], [0.2, 0.37], [0.26, 0.41], [0.33, 0.45], [0.42, 0.5], [0.5, 0.53]], 0.012, 18, 421, 4, true);
    facets(b, [[[0.15, 0.355], [0.165, 0.4], [0.18, 0.43]], [[0.04, 0.39], [0.05, 0.43]], [[0.2, 0.37], [0.22, 0.42]]], 'snow', 0.65);
    dropColumns(b, lr, 2, 0.02, 0.1, 'far', 0.5, 423);
    b.lineClip(lr, 'far', { a: 0.9, w: 1, z: 0.4 });
    b.occlude(lr);

    // the Matterhorn: hand-placed asymmetric silhouette with a hooked summit
    var cps = [[0.5, 0.48], [0.55, 0.445], [0.585, 0.415], [0.605, 0.39], [0.625, 0.375], [0.65, 0.335], [0.675, 0.285], [0.698, 0.23], [0.716, 0.18], [0.728, 0.14], [0.735, 0.113], [0.74, 0.1], [0.745, 0.096],
               [0.749, 0.1], [0.752, 0.112], [0.757, 0.135], [0.765, 0.17], [0.775, 0.21], [0.787, 0.25], [0.8, 0.285], [0.82, 0.315], [0.85, 0.34], [0.9, 0.375], [0.95, 0.405], [1.04, 0.44]];
    var sil = b.ridge(cps, 0.004, 40, 431, 3, true, true);
    var sx = 0.745 * W;
    function edgeX(yq) { return sx + (yq - 0.096 * H) * 0.13; }
    var leftR = sil.filter(function (p) { return p[0] <= sx; }), rightR = sil.filter(function (p) { return p[0] >= sx; });
    // the sunlit east face: bright snow strokes falling right, in bands
    b.hatch(leftR, 2, PI / 2 - 0.62, 0.015 * H, 0.08 * H, 'snow', { a: 0.6, w: 0.8, z: 0.45 }, 437, function (xq, yq) { return xq < edgeX(yq) && yq < 0.46 * H && Math.sin(yq * 0.06) > -0.4; });
    // the Hörnli edge and a few long angular ridgelines
    facets(b, [
      [[0.745, 0.097], [0.752, 0.16], [0.76, 0.23], [0.772, 0.3], [0.786, 0.37], [0.8, 0.44]],
      [[0.716, 0.18], [0.728, 0.24], [0.735, 0.31]], [[0.675, 0.285], [0.69, 0.33], [0.7, 0.39]],
      [[0.625, 0.375], [0.645, 0.4], [0.66, 0.44]]
    ], 'snow', 0.8);
    // the shadowed north face: sparse blue and lavender strokes falling left
    b.hatch(rightR, 3, PI / 2 + 0.45, 0.03 * H, 0.12 * H, 'far', { a: 0.55, w: 0.7, z: 0.45 }, 433, function (xq, yq) { return xq > edgeX(yq); });
    b.hatch(rightR.filter(function (p) { return p[1] < 0.3 * H; }), 4, PI / 2 + 0.3, 0.02 * H, 0.06 * H, 'lavender', { a: 0.55, w: 0.7, z: 0.45 }, 439);
    // snow on ledges near the summit
    for (k = 0; k < b.n(220); k++) {
      y = lerp(0.1 * H, 0.42 * H, Math.pow(b.rand(), 1.8));
      x = lerp(0.6 * W, 0.86 * W, b.rand());
      if (yOn(sil, x) < y - 2 && b.vis(x, y)) b.pt(x, y, b.rand() < 0.8 ? 'snow' : 'lavender', { a: 0.75, r: 0.75, amb: 3, z: 0.45 });
    }
    b.lineClip(sil, 'snow', { a: 0.95, w: 1.15, z: 0.45 });
    dropColumns(b, sil.filter(function (p) { return p[0] > 0.8 * W; }), 3, 0.02, 0.08, 'far', 0.45, 435);
    b.occlude(sil);

    // distant ranges and sky
    b.dots(b.ridge([[0.2, 0.36], [0.3, 0.32], [0.4, 0.34], [0.5, 0.3], [0.6, 0.33]], 0.01, 12, 441, 5), 3.6, 'haze', { a: 0.45, r: 0.6, z: 0.1 });
    for (k = 0; k < b.n(80); k++) { var t3 = Math.pow(b.rand(), 0.8); b.pt(0.755 * W + t3 * 0.13 * W, 0.1 * H + t3 * 0.03 * H + (b.rand() - 0.5) * (5 + 20 * t3), 'haze', { a: 0.45 * (1 - t3 * 0.6), r: 0.65, amb: 5, g: 451, z: 0.1 }); }
    b.cloud(0.3 * W, 0.09 * H, 0.9, 461, 'haze');
    b.cloud(0.58 * W, 0.06 * H, 0.8, 463, 'lavender');
    b.stars(b.n(24), 0.4);
    void D;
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
  function alphaOf(a, d, u) { return Math.min(1, (u <= 0 ? a.a : u >= 1 ? d.a : midAlpha(a.a, d.a, u)) * (dark ? 1.35 : 1.2)); }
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
      ctx.globalAlpha = Math.min(1, al * q[2]);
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
