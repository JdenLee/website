/*
 * Background artwork — continuous computational landscapes.
 *
 * Four personal places, one per page, drawn only with the marks of a data
 * notebook (line graphs, data points, bars, contours, meshes, signals,
 * density curves, sparse ASCII):
 *
 *   home         Swiss Alpine valley (from the owner's photograph)
 *   experiences  Bruges canal: gabled houses, belfry, bridge, boats, reflections
 *   projects     Crater Lake: caldera rim, deep lake, Wizard Island
 *   contact      the Matterhorn above Zermatt
 *
 * ONE SYSTEM, FOUR STATES
 * Every scene compiles into the same four pools of primitives:
 *   lines   polylines, chunked and resampled to M vertices each
 *   points  scatter points
 *   bars    vertical bars (x, top, bottom)
 *   glyphs  sparse ASCII characters
 * Pools are padded to a common size (padding = invisible clones of real
 * elements) and sorted spatially, so element i of any scene corresponds to
 * element i of any other. A page change interpolates every element from its
 * current state to the destination: each element starts after a delay that
 * sweeps across the screen (direction follows the nav order) and by depth;
 * while in flight it is carried by a smooth vector field, so the scene
 * loosens into a flowing field of data and re-settles as the new place.
 * Lines peel vertex by vertex. Colours travel with the geometry.
 * Interrupting a transition snapshots the current in-between state as the
 * new source, so it can redirect anywhere without snapping.
 *
 * AMBIENT
 * Once settled, only the data moves: ridge values jitter by a pixel, water
 * signals and reflections resample, boats drift, lights and snow twinkle,
 * clouds sway. Signals are slow incommensurate sines; nothing visibly loops.
 *
 * Canvas 2D, ~30fps while transitioning / ~24fps ambient, paused when the tab
 * is hidden. prefers-reduced-motion: no ambient motion and pages switch
 * instantly. Colours: PALETTE below (per theme). Each element stores both
 * themes' colours, so a theme switch never touches geometry or timing.
 *
 * Add a scene: write a builder function (see SCENES) and add its page id.
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var PI = Math.PI, TAU = PI * 2;
  var M = 32;                 // vertices per line chunk
  var CHUNK = 200;            // max px per line chunk before resampling
  var DUR = 1.15;             // seconds for one element to travel
  var SPREAD = 0.8;           // seconds of sweep delay across the screen
  var ORDER = ['home', 'experiences', 'projects', 'contact'];

  // ---------------------------------------------------------------------------
  // Palette — faded, natural, distinguishable. Dark: charcoal notebook.
  // Light: pencil and wash on paper (not an inversion).

  var PALETTE = {
    dark: {
      sky: '#9389b4', haze: '#8e8fb8', far: '#6f8aae', slate: '#8796a3', rock: '#a09c8e',
      stone: '#a8a294', snow: '#ece6d2', ivory: '#e4d9bc', sage: '#8fab8a', moss: '#7f9d68',
      meadow: '#9db57b', teal: '#6aa7a3', water: '#5f8fbd', deep: '#557fb6', gold: '#cdb070',
      rust: '#bb8c6c', lavender: '#a99ccc', light: '#efc979', figure: '#e2dccb'
    },
    light: {
      sky: '#9a8dc2', haze: '#9a9cc4', far: '#7690b6', slate: '#6b7a88', rock: '#7d7769',
      stone: '#8b8475', snow: '#7f93ae', ivory: '#b19a68', sage: '#6c8c67', moss: '#627f4c',
      meadow: '#78975a', teal: '#3f8783', water: '#4f7cae', deep: '#3e679e', gold: '#ae8740',
      rust: '#a26a45', lavender: '#8a7cb8', light: '#c98d2a', figure: '#3b3f39'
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
  // Cosine interpolation through hand-placed control points [x, y] (fractions).
  function profile(cps, x) {
    for (var i = 0; i < cps.length - 1; i++) {
      var a = cps[i], b = cps[i + 1];
      if (x <= b[0]) {
        var f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
        return a[1] + (b[1] - a[1]) * (1 - Math.cos(f * PI)) / 2;
      }
    }
    return cps[cps.length - 1][1];
  }
  // Linear-profile variant for angular silhouettes (Matterhorn, roofs).
  function profileLin(cps, x) {
    for (var i = 0; i < cps.length - 1; i++) {
      var a = cps[i], b = cps[i + 1];
      if (x <= b[0]) return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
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

  // ---------------------------------------------------------------------------
  // Builder: the vocabulary every scene is written in. Coordinates in px.
  // o: { a alpha, w width, dash, amb (0 none, 1 jitter, 2 water, 3 twinkle,
  //      4 drift, 5 sway), amp, z depth 0 far..1 near, g group }

  function Builder(W, H, seed) {
    this.W = W; this.H = H;
    this.D = clamp(W / 1440, 0.5, 1.25);           // density scale
    this.rand = rng(seed);
    this.L = []; this.P = []; this.R = []; this.G = [];
    this.occ = [];
  }
  var B = Builder.prototype;
  B.r = function (a, b) { return a + (b - a) * this.rand(); };
  B.n = function (k) { return Math.max(1, Math.round(k * this.D)); };
  function opt(o, k, d) { return o && o[k] != null ? o[k] : d; }

  B.line = function (pts, c, o) {
    if (pts.length < 2) return;
    var self = this;
    chunks(pts).forEach(function (ch) {
      self.L.push({ p: resample(ch, M), c: c, a: opt(o, 'a', 0.8), w: opt(o, 'w', 1), dash: opt(o, 'dash', 0),
        amb: opt(o, 'amb', 1), amp: opt(o, 'amp', 1), z: opt(o, 'z', 0.5), g: opt(o, 'g', 0) });
    });
  };
  B.pt = function (x, y, c, o) {
    this.P.push({ x: x, y: y, c: c, a: opt(o, 'a', 0.6), r: opt(o, 'r', 0.9), amb: opt(o, 'amb', 1), amp: opt(o, 'amp', 1), z: opt(o, 'z', 0.5), g: opt(o, 'g', 0) });
  };
  B.bar = function (x, y0, y1, c, o) {
    this.R.push({ x: x, y0: y0, y1: y1, c: c, a: opt(o, 'a', 0.5), w: opt(o, 'w', 0.8), amb: opt(o, 'amb', 1), amp: opt(o, 'amp', 1), z: opt(o, 'z', 0.5), g: opt(o, 'g', 0) });
  };
  B.gl = function (x, y, ch, c, o) {
    this.G.push({ x: x, y: y, ch: ch, c: c, a: opt(o, 'a', 0.6), amb: opt(o, 'amb', 3), amp: 1, z: opt(o, 'z', 0.5), g: 0 });
  };

  // Ridge from control points + fBm (+ ridged noise for rock), uneven sampling.
  B.ridge = function (cps, rough, freq, seed, step, rocky, lin) {
    var W = this.W, H = this.H, pts = [], i = 0;
    for (var x = cps[0][0] * W; x <= cps[cps.length - 1][0] * W; i++) {
      var xn = x / W, y = (lin ? profileLin : profile)(cps, xn) + rough * fbm(xn * freq, seed, 5);
      if (rocky) y -= rough * 0.8 * (1 - Math.abs(2 * vnoise(xn * freq * 2.7, seed + 9) - 1));
      pts.push([x, y * H]);
      x += step * (0.55 + 0.9 * hash(i, seed));
    }
    return pts;
  };
  // Hidden-line removal against nearer layers registered so far.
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
  B.offset = function (pts, dy, every) {
    var out = [];
    for (var i = 0; i < pts.length; i += every || 1) out.push([pts[i][0], pts[i][1] + dy]);
    return out;
  };

  // Snow / texture scattered just under a ridge.
  B.scatterUnder = function (pts, n, depth, c, o, cond) {
    var W = this.W;
    for (var q = 0; q < n; q++) {
      var x = lerp(pts[0][0], pts[pts.length - 1][0], this.rand()), u = this.rand();
      var y = yOn(pts, x) + 2 + depth * Math.pow(u, 1.7);
      if (y === Infinity || !this.vis(x, y)) continue;
      if (cond && !cond(x, y)) continue;
      this.pt(x + this.r(-2, 2), y, c, o);
    }
    void W;
  };
  // Elevation bars hanging under a ridge.
  B.barsUnder = function (pts, every, minL, maxL, c, o, seed) {
    for (var k = 0; k < pts.length; k += every) {
      var x = pts[k][0], y = pts[k][1] + 3 + 3 * hash(k, seed);
      var len = minL + (maxL - minL) * Math.pow(vnoise(x / this.W * 22, seed), 1.6);
      var y2 = Math.min(y + len, this.top(x) - 2);
      if (y2 > y + 2) this.bar(x, y, y2, c, o);
    }
  };
  // Contours: smoothed, drifting copies of a ridge below it.
  B.contours = function (pts, levels, gap, c, o) {
    for (var k = 1; k <= levels; k++) {
      var line = [];
      for (var i = 0; i < pts.length; i += 3) {
        var i2 = Math.min(pts.length - 1, i + 3);
        line.push([pts[i][0], (pts[i][1] + pts[i2][1]) / 2 + gap * k + 3 * Math.sin(i * 0.21 + k)]);
      }
      var oo = Object.assign({ dash: 1 }, o);
      oo.a = (o.a || 0.4) * (1 - k / (levels + 1.5));
      this.lineClip(line, c, oo);
    }
  };
  // Cloud: a Gaussian-mixture density curve over a dashed baseline, with
  // samples drawn under the curve.
  B.cloud = function (cx, cy, s, seed, c) {
    var comps = [], k, x;
    for (k = 0; k < 4; k++) comps.push({ mu: (hash(k, seed) - 0.5) * 120 * s, sd: (16 + 20 * hash(k, seed + 1)) * s, w: 0.5 + 0.5 * hash(k, seed + 2) });
    var dens = function (x) { var d = 0; comps.forEach(function (m) { d += m.w * gauss(x, m.mu, m.sd); }); return d; };
    var peak = 0, curve = [];
    for (x = -125 * s; x <= 125 * s; x += 4) peak = Math.max(peak, dens(x));
    for (x = -125 * s; x <= 125 * s; x += 4) curve.push([cx + x, cy - 34 * s * dens(x) / peak]);
    var o = { amb: 5, g: seed, z: 0 };
    this.line(curve, c, Object.assign({ a: 0.6, w: 0.9 }, o));
    this.line([[cx - 100 * s, cy], [cx + 100 * s, cy]], c, Object.assign({ a: 0.35, w: 0.8, dash: 1 }, o));
    for (k = 0; k < this.n(70 * s); k++) {
      var m = comps[Math.floor(this.rand() * 4)];
      x = m.mu + m.sd * (this.rand() + this.rand() + this.rand() - 1.5) * 1.4;
      this.pt(cx + x, cy - this.rand() * 34 * s * dens(x) / peak, c, Object.assign({ a: 0.55, r: 0.85 }, o));
    }
  };
  // Forest: clustered vertical marks (trees) under a ridge.
  B.forest = function (pts, n, depth, o) {
    for (var q = 0; q < n; q++) {
      var x = lerp(pts[0][0], pts[pts.length - 1][0], this.rand());
      var y = yOn(pts, x) + 4 + depth * Math.pow(this.rand(), 1.5);
      if (y === Infinity || !this.vis(x, y)) continue;
      var h = this.r(4, 11) * (o && o.scale || 1);
      this.bar(x, y - h, y, this.rand() < 0.7 ? 'moss' : 'sage', { a: 0.7, w: 1.3, amb: 1, z: opt(o, 'z', 0.7) });
      if (this.rand() < 0.4) this.pt(x, y - h - 1.5, 'sage', { a: 0.7, r: 1, z: opt(o, 'z', 0.7) });
    }
  };

  // ---------------------------------------------------------------------------
  // Scenes. Built front-to-back so nearer layers hide what is behind them.

  // HOME — Swiss Alpine valley (from the photograph): two rocky walls into a
  // deep V, a waterfall, distant snowy ranges, meadow and a small figure.
  function home(b) {
    var W = b.W, H = b.H, k, x, y;

    // meadow + figure
    var meadow = b.ridge([[-0.05, 0.965], [0.2, 0.95], [0.42, 0.975], [0.62, 0.955], [0.76, 0.915], [0.86, 0.885], [0.92, 0.895], [1.05, 0.91]], 0.006, 5, 53, 5);
    b.line(meadow, 'meadow', { a: 0.9, z: 1 });
    meadow.forEach(function (p, i) {
      var h = 2 + 10 * Math.pow(vnoise(p[0] / W * 30, 77), 2);
      b.bar(p[0], p[1] - 1.5 - h, p[1] - 1.5, 'meadow', { a: 0.7, w: 0.8, z: 1, amb: 1 });
      if (hash(i, 83) < 0.07) b.pt(p[0], p[1] - 5 - 7 * hash(i, 85), ['gold', 'ivory', 'lavender'][i % 3], { a: 0.8, r: 1.1, amb: 3, z: 1 });
    });
    var fx = 0.872 * W, fy = yOn(meadow, fx) - 1.5, s = clamp(H / 900, 0.8, 1.2);
    b.line([[fx - 2 * s, fy], [fx - 0.6 * s, fy - 7 * s], [fx, fy - 15 * s]], 'figure', { a: 1, w: 1.4, amb: 0, z: 1 });
    b.line([[fx + 1.6 * s, fy], [fx + 0.4 * s, fy - 7 * s]], 'figure', { a: 1, w: 1.4, amb: 0, z: 1 });
    b.line([[fx, fy - 13 * s], [fx - 3 * s, fy - 9 * s]], 'figure', { a: 1, w: 1.2, amb: 0, z: 1 });
    b.pt(fx, fy - 18 * s, 'figure', { a: 1, r: 2.2 * s, amb: 0, z: 1 });
    b.bar(fx + 2 * s, fy - 14.5 * s, fy - 9.5 * s, 'figure', { a: 0.6, w: 2.4 * s, amb: 0, z: 1 });
    b.occlude(meadow);

    // near hills: contours, forest, ridge
    [[[-0.05, 0.66], [0.06, 0.63], [0.15, 0.69], [0.26, 0.76], [0.36, 0.86], [0.44, 0.95]],
     [[0.58, 0.96], [0.66, 0.86], [0.74, 0.79], [0.83, 0.75], [0.92, 0.73], [1.05, 0.76]]].forEach(function (cps, j) {
      var r = b.ridge(cps, 0.01, 6, 41 + j, 8);
      b.forest(r, b.n(220), 0.1 * H, { z: 0.8 });
      b.contours(r, 2, 0.035 * H, 'sage', { a: 0.5, z: 0.8 });
      b.lineClip(r, 'sage', { a: 0.85, z: 0.8 });
      b.occlude(r);
    });

    // valley floor: river signal + village points
    var river = [];
    for (x = 0.4 * W; x <= 0.6 * W; x += 6) river.push([x, 0.9 * H + 6 * Math.sin(x * 0.03) + (x - 0.5 * W) * 0.05]);
    b.lineClip(river, 'teal', { a: 0.75, amb: 2, z: 0.7 });
    for (k = 0; k < 10; k++) { x = b.r(0.44, 0.56) * W; y = 0.885 * H + b.r(-6, 4); if (b.vis(x, y)) b.pt(x, y, 'light', { a: 0.85, r: 1.2, amb: 3, z: 0.7 }); }

    // the two valley walls
    var walls = [
      b.ridge([[-0.05, 0.2], [0.03, 0.24], [0.07, 0.22], [0.13, 0.31], [0.19, 0.34], [0.25, 0.45], [0.32, 0.52], [0.39, 0.64], [0.45, 0.74], [0.53, 0.86]], 0.022, 14, 23, 6, true),
      b.ridge([[0.47, 0.88], [0.54, 0.77], [0.6, 0.66], [0.66, 0.56], [0.71, 0.43], [0.76, 0.36], [0.81, 0.3], [0.85, 0.24], [0.89, 0.27], [0.94, 0.19], [1.05, 0.23]], 0.024, 13, 37, 6, true)
    ];
    // waterfall on the right wall (a dashed signal falling down the rock)
    var wx = 0.668 * W, wy = yOn(walls[1], wx) + 14, fall = [];
    for (y = wy; y < 0.84 * H; y += 8) fall.push([wx + 2 * Math.sin(y * 0.05), y]);
    b.lineClip(fall, 'ivory', { a: 0.7, w: 0.9, dash: 1, amb: 2, z: 0.6 });
    for (k = 0; k < 14; k++) b.pt(wx + b.r(-6, 6), 0.83 * H + b.r(-8, 2), 'ivory', { a: 0.6, r: 0.8, amb: 2, z: 0.6 });

    walls.forEach(function (r, j) {
      // geological strata, rock scatter, elevation bars, contours, snow
      for (var s2 = 1; s2 <= 5; s2++) {
        var tilt = (j ? -1 : 1) * 0.04;
        b.lineClip(r.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0], p[1] + s2 * 0.032 * H + tilt * (p[0] - W / 2) * 0.2 + 4 * Math.sin(p[0] * 0.02 + s2)]; }),
          s2 % 2 ? 'rock' : 'stone', { a: 0.32, w: 0.7, z: 0.5 });
      }
      b.scatterUnder(r, b.n(320), 0.22 * H, 'stone', { a: 0.5, r: 0.8, z: 0.5 });
      b.barsUnder(r, 2, 0.012 * H, 0.08 * H, 'slate', { a: 0.5, w: 0.8, z: 0.5 }, 21 + j);
      b.contours(r, 3, 0.055 * H, 'slate', { a: 0.45, z: 0.5 });
      b.scatterUnder(r, b.n(260), 0.06 * H, 'snow', { a: 0.85, r: 0.95, amb: 3, z: 0.5 }, function (x, y) { return y < 0.36 * H; });
      for (var g = 0; g < b.n(14); g++) {
        var gx = lerp(r[0][0], r[r.length - 1][0], b.rand()), gy = yOn(r, gx) + b.r(4, 0.05 * H);
        if (gy < 0.34 * H && b.vis(gx, gy)) b.gl(gx, gy, ['.', ':', '*', '^', '\''][g % 5], 'snow', { a: 0.75 });
      }
      b.lineClip(r, 'rock', { a: 0.95, w: 1.2, z: 0.5 });
    });
    walls.forEach(function (r) { b.occlude(r); });

    // far range with snow, then a lavender distant range
    var far = b.ridge([[-0.05, 0.5], [0.08, 0.45], [0.17, 0.48], [0.27, 0.41], [0.34, 0.44], [0.43, 0.355], [0.5, 0.4], [0.57, 0.375], [0.64, 0.43], [0.72, 0.39], [0.81, 0.445], [0.9, 0.4], [1.05, 0.46]], 0.016, 9, 11, 7);
    b.scatterUnder(far, b.n(520), 0.08 * H, 'snow', { a: 0.75, r: 0.85, amb: 3, z: 0.2 });
    b.barsUnder(far, 3, 0.01 * H, 0.04 * H, 'far', { a: 0.4, w: 0.7, z: 0.2 }, 15);
    b.contours(far, 2, 0.03 * H, 'far', { a: 0.45, z: 0.2 });
    b.lineClip(far, 'far', { a: 0.85, z: 0.2 });
    for (k = 0; k < b.n(40); k++) { x = b.r(0, W); y = yOn(far, x) + b.r(3, 0.05 * H); if (b.vis(x, y)) b.gl(x, y, ['.', ':', '·', '^'][k % 4], 'snow', { a: 0.6, z: 0.2 }); }
    b.occlude(far);
    var dist = b.ridge([[-0.05, 0.42], [0.1, 0.395], [0.2, 0.415], [0.31, 0.37], [0.4, 0.39], [0.5, 0.345], [0.6, 0.37], [0.7, 0.35], [0.8, 0.385], [0.92, 0.355], [1.05, 0.39]], 0.012, 12, 5, 9);
    b.scatterUnder(dist, b.n(200), 0.03 * H, 'snow', { a: 0.5, r: 0.8, amb: 3, z: 0 });
    b.lineClip(dist, 'haze', { a: 0.65, w: 0.8, z: 0 });
    b.occlude(dist);

    b.cloud(0.13 * W, 0.19 * H, 1.0, 61, 'sky');
    b.cloud(0.79 * W, 0.1 * H, 1.25, 67, 'sky');
    b.cloud(0.95 * W, 0.33 * H, 0.7, 71, 'haze');
  }

  // EXPERIENCES — Bruges: a canal-side row of gabled houses, the belfry,
  // a stone bridge, boats, and the whole street mirrored in the water.
  function bruges(b) {
    var W = b.W, H = b.H, D = b.D, k, x, y;
    var yw = 0.69 * H, quay = yw - 7;
    function mirror(pts) { return pts.map(function (p) { return [p[0], yw + (yw - p[1]) * 0.82 + 3]; }); }
    function reflect(pts, c, a) { b.line(mirror(pts), c, { a: a || 0.3, w: 0.8, dash: 1, amb: 2, z: 0.9 }); }

    // water: broken horizontal signals in perspective, plus resampled points
    var K = 26;
    for (k = 0; k < K; k++) {
      y = yw + 5 + Math.pow(k / K, 1.35) * (H - yw - 5);
      x = -20 + b.r(0, 60);
      while (x < W + 20) {
        var len = b.r(40, 220), seg = [];
        for (var xx = x; xx < Math.min(x + len, W + 20); xx += 6) seg.push([xx, y + 1.3 * Math.sin(xx * 0.06 + k)]);
        if (seg.length > 1) b.line(seg, ['water', 'teal', 'deep'][k % 3], { a: 0.28 + 0.2 * (k / K), w: 0.8, amb: 2, z: 0.9 });
        x += len + b.r(12, 70);
      }
    }
    for (k = 0; k < b.n(280); k++) b.pt(b.r(0, W), b.r(yw + 4, H), b.rand() < 0.5 ? 'teal' : 'water', { a: 0.4, r: 0.85, amb: 2, z: 0.9 });

    // boats (connected data points on a curved hull)
    function boat(cx, cy, L, g) {
      var o = { a: 0.9, w: 1.1, amb: 4, g: g, z: 1 }, hull = [], keel = [], j;
      for (j = 0; j <= 16; j++) { var u = j / 16 * 2 - 1; hull.push([cx + u * L / 2, cy - 5 * Math.pow(Math.abs(u), 4) + 1]); keel.push([cx + u * L / 2 * 0.9, cy + 7 - 3 * u * u]); }
      b.line(hull, 'ivory', o);
      b.line(keel, 'teal', Object.assign({}, o, { a: 0.7 }));
      for (j = 1; j < 6; j++) b.bar(cx - L / 2 + j * L / 6, cy, cy + 6 - Math.abs(j - 3), 'ivory', { a: 0.45, w: 0.7, amb: 4, g: g, z: 1 });
      for (j = 0; j < 7; j++) b.pt(cx - L * 0.35 + j * L * 0.11 + b.r(-2, 2), cy - 4 - b.r(0, 3), ['gold', 'lavender', 'ivory', 'rust'][j % 4], { a: 0.85, r: 1.6, amb: 4, g: g, z: 1 });
      hull.forEach(function (p, i) { if (i % 3 === 0) b.pt(p[0], p[1], 'ivory', { a: 0.9, r: 1, amb: 4, g: g, z: 1 }); });
      b.line(hull.map(function (p) { return [p[0], cy + 16 + (cy - p[1]) * 0.6]; }), 'ivory', { a: 0.25, w: 0.8, dash: 1, amb: 4, g: g, z: 1 });
    }
    boat(0.37 * W, 0.8 * H, 88 * D, 1);
    boat(0.72 * W, 0.875 * H, 66 * D, 2);

    // stone bridge, front left: deck, parapet posts, arches and their reflections
    var deck = 0.735 * H, x0 = -0.03 * W, x1 = 0.31 * W, yb = 0.8 * H;
    b.line([[x0, deck], [x1, deck]], 'stone', { a: 0.9, w: 1.2, amb: 0, z: 0.95 });
    b.line([[x0, deck - 9], [x1, deck - 9]], 'stone', { a: 0.7, amb: 0, z: 0.95 });
    for (x = x0; x < x1; x += 9) b.bar(x, deck - 9, deck, 'stone', { a: 0.5, w: 0.8, amb: 0, z: 0.95 });
    [0.07, 0.21].forEach(function (c) {
      var arch = [], r = 0.06 * W;
      for (var th = 0; th <= PI + 0.001; th += PI / 24) arch.push([c * W + Math.cos(th) * r, yb - Math.sin(th) * (yb - deck - 8)]);
      b.line(arch, 'ivory', { a: 0.85, amb: 0, z: 0.95 });
      b.line(arch.map(function (p) { return [p[0], yb + (yb - p[1]) * 0.85]; }), 'ivory', { a: 0.32, dash: 1, amb: 2, z: 0.95 });
      arch.forEach(function (p, i) { if (i % 4 === 2) b.pt(p[0], p[1] - 2, 'stone', { a: 0.6, r: 0.9, z: 0.95 }); });
    });
    for (x = x0; x < x1; x += 6) b.bar(x, deck + 1, deck + 4 + 3 * hash(x, 9), 'stone', { a: 0.35, w: 0.7, amb: 0, z: 0.95 });

    // quay wall: stone texture as points between the street and the water
    b.line([[-20, quay], [W + 20, quay]], 'stone', { a: 0.8, amb: 0, z: 0.8 });
    b.line([[-20, yw], [W + 20, yw]], 'stone', { a: 0.5, dash: 1, amb: 0, z: 0.8 });
    for (k = 0; k < b.n(160); k++) b.pt(b.r(0, W), b.r(quay + 1, yw - 1), 'stone', { a: 0.45, r: 0.8, z: 0.8 });

    // the belfry
    var bx = 0.845 * W, tw = 26 * D, roofs = [];
    function rect(x0r, x1r, y0r, y1r, c, a) { b.line([[x0r, y1r], [x0r, y0r], [x1r, y0r], [x1r, y1r]], c, { a: a, amb: 0, z: 0.6 }); }
    var tiers = [[tw, quay, 0.44 * H], [tw * 0.8, 0.44 * H, 0.31 * H], [tw * 0.58, 0.31 * H, 0.215 * H]];
    tiers.forEach(function (t, i) {
      rect(bx - t[0], bx + t[0], t[2], t[1], i === 2 ? 'ivory' : 'gold', 0.9);
      reflect([[bx - t[0], t[1]], [bx - t[0], t[2]], [bx + t[0], t[2]], [bx + t[0], t[1]]], 'gold', 0.28);
      var rows = Math.floor((t[1] - t[2]) / 22);
      for (var rr = 0; rr < rows; rr++) {
        var wy0 = t[2] + 8 + rr * 22;
        [-0.45, 0.45].forEach(function (f) {
          b.bar(bx + f * t[0], wy0, wy0 + 12, i === 1 ? 'light' : 'gold', { a: 0.75, w: 3.2 * D, amb: i === 1 ? 3 : 0, z: 0.6 });
        });
        b.bar(bx - t[0] - 1.5, t[2] + 2, t[2] - 7, 'ivory', { a: 0.8, w: 1.6, amb: 0, z: 0.6 }); // corner pinnacles
        b.bar(bx + t[0] + 1.5, t[2] + 2, t[2] - 7, 'ivory', { a: 0.8, w: 1.6, amb: 0, z: 0.6 });
      }
      if (i === 2) { b.line([[bx - t[0] * 0.5, t[2]], [bx - t[0] * 0.5, t[1]]], 'ivory', { a: 0.5, amb: 0, z: 0.6 }); b.line([[bx + t[0] * 0.5, t[2]], [bx + t[0] * 0.5, t[1]]], 'ivory', { a: 0.5, amb: 0, z: 0.6 }); }
    });
    var cap = [[bx - tw * 0.58, 0.215 * H], [bx - tw * 0.3, 0.19 * H], [bx, 0.15 * H], [bx + tw * 0.3, 0.19 * H], [bx + tw * 0.58, 0.215 * H]];
    b.line(cap, 'ivory', { a: 0.95, w: 1.1, amb: 0, z: 0.6 });
    b.pt(bx, 0.143 * H, 'light', { a: 0.9, r: 1.6, amb: 3, z: 0.6 });
    reflect(cap, 'ivory', 0.25);
    roofs.push([bx - tw - 2, 0.44 * H], [bx + tw + 2, 0.44 * H]);

    // the canal-side houses: stepped gables, bell and plain gables
    var tops = [];
    x = -0.02 * W;
    var n = 0;
    while (x < 1.02 * W) {
      var w = b.r(32, 64) * D;
      if (x + w > bx - tw - 4 && x < bx + tw + 4) { x = bx + tw + 4; continue; }
      var ef = Math.abs((x + w / 2) / W - 0.5) * 2;
      var h = H * (0.07 + 0.2 * ef * ef) * b.r(0.85, 1.15), eave = quay - h;
      var type = b.rand(), rh = w * b.r(0.55, 0.85), x1b = x + w, cx = x + w / 2;
      var col = ['gold', 'ivory', 'rust', 'lavender', 'stone', 'gold'][Math.floor(b.rand() * 6)];
      var roof = [];
      if (type < 0.5) {                     // stepped (crow-stepped) gable
        var steps = 4 + Math.floor(b.rand() * 2);
        for (var s3 = 0; s3 < steps; s3++) {
          var fx = x + (w / 2) * s3 / steps, fy = eave - rh * s3 / steps;
          roof.push([fx, fy], [fx, fy - rh / steps]);
        }
        roof.push([cx - 3, eave - rh], [cx + 3, eave - rh]);
        for (s3 = steps - 1; s3 >= 0; s3--) {
          var gx2 = x1b - (w / 2) * s3 / steps, gy2 = eave - rh * s3 / steps;
          roof.push([gx2, gy2 - rh / steps], [gx2, gy2]);
        }
      } else if (type < 0.75) {             // plain gable
        roof.push([cx, eave - rh]);
      } else if (type < 0.88) {             // bell gable
        for (var q2 = 0; q2 <= 10; q2++) { var u2 = q2 / 10; roof.push([lerp(x, x1b, u2), eave - rh * Math.pow(Math.sin(PI * u2), 0.6)]); }
      } else {                              // flat with cornice
        roof.push([x, eave - 4], [x1b, eave - 4]);
      }
      var outline = [[x, quay], [x, eave]].concat(roof, [[x1b, eave], [x1b, quay]]);
      b.line(outline, col, { a: 0.85, w: 1, amb: 0, z: 0.6 });
      reflect(outline, col, 0.3);
      tops.push([x, eave - (type < 0.88 ? rh : 4)], [x1b, eave - (type < 0.88 ? rh : 4)]);
      roof.forEach(function (p, i) { if (i % 2 === 0) b.pt(p[0], p[1], col, { a: 0.8, r: 0.9, amb: 0, z: 0.6 }); });
      // windows: a sparse matrix of cells; some lit
      var rows2 = Math.max(1, Math.floor((h - 18) / 17)), cols = w > 46 * D ? 3 : 2;
      for (var r2 = 0; r2 < rows2; r2++) {
        for (var c2 = 0; c2 < cols; c2++) {
          if (b.rand() < 0.12) continue;
          var wxp = x + w * (c2 + 1) / (cols + 1), wyp = eave + 8 + r2 * 17;
          var lit = b.rand() < 0.22;
          b.bar(wxp, wyp, wyp + 9, lit ? 'light' : col, { a: lit ? 0.85 : 0.5, w: 3.6 * D, amb: lit ? 3 : 0, z: 0.6 });
          b.bar(wxp, yw + (yw - wyp) * 0.82 + 3 - 9 * 0.82, yw + (yw - wyp) * 0.82 + 3, lit ? 'light' : col, { a: 0.22, w: 3.2 * D, amb: 2, z: 0.9 });
        }
        b.line([[x + 2, eave + 4 + r2 * 17], [x1b - 2, eave + 4 + r2 * 17]], col, { a: 0.25, w: 0.6, dash: 1, amb: 0, z: 0.6 });
      }
      if (type < 0.75) b.bar(cx, eave - rh * 0.45, eave - rh * 0.45 + 7, col, { a: 0.55, w: 2.6 * D, amb: 0, z: 0.6 });
      b.bar(cx, quay - 12, quay, 'rust', { a: 0.6, w: 5 * D, amb: 0, z: 0.6 });
      for (var t2 = 0; t2 < 4; t2++) { var vx = x + 3 + b.r(0, w - 6); b.bar(vx, quay - b.r(6, h * 0.5), quay, col, { a: 0.16, w: 0.6, amb: 0, z: 0.6 }); }
      x = x1b + b.r(0, 3);
      n++;
    }
    tops.sort(function (p, q) { return p[0] - q[0]; });
    tops = tops.concat(roofs).sort(function (p, q) { return p[0] - q[0]; });
    b.occlude(tops.map(function (p) { return [p[0], p[1] + 2]; }));

    // distant skyline: rooftops and spires in lavender haze
    var sky = [], sx = -10;
    while (sx < W + 10) { var sw = b.r(18, 40) * D, sh = 0.42 * H + b.r(-0.03, 0.03) * H; sky.push([sx, sh + 10], [sx, sh], [sx + sw / 2, sh - sw * 0.5], [sx + sw, sh]); sx += sw; }
    b.lineClip(sky, 'haze', { a: 0.5, w: 0.8, z: 0.2 });
    [[0.27, 0.19], [0.58, 0.31], [0.12, 0.29]].forEach(function (sp) {
      var spx = sp[0] * W, spy = sp[1] * H;
      b.lineClip([[spx - 8, 0.44 * H], [spx - 8, spy + 40], [spx, spy], [spx + 8, spy + 40], [spx + 8, 0.44 * H]], 'lavender', { a: 0.6, w: 0.9, z: 0.2 });
      b.pt(spx, spy - 3, 'lavender', { a: 0.7, r: 1.1, z: 0.2 });
    });

    // a tree by the water, left edge
    for (k = 0; k < b.n(130); k++) { var ang = b.r(0, TAU), rad = Math.sqrt(b.rand()) * 46 * D; b.pt(0.035 * W + Math.cos(ang) * rad * 1.2, 0.5 * H + Math.sin(ang) * rad * 0.9, k % 3 ? 'sage' : 'moss', { a: 0.6, r: 1, amb: 1, z: 0.7 }); }
    b.bar(0.035 * W, 0.53 * H, quay, 'moss', { a: 0.8, w: 2.4, amb: 0, z: 0.7 });

    b.cloud(0.2 * W, 0.12 * H, 0.9, 81, 'sky');
    b.cloud(0.62 * W, 0.08 * H, 0.75, 83, 'haze');
  }

  // PROJECTS — Crater Lake: the caldera rim, sheer walls into a deep lake,
  // Wizard Island's cinder cone, the Phantom Ship, forested near rims.
  function crater(b) {
    var W = b.W, H = b.H, k, x, y, yl = 0.5 * H;

    // near rims (we stand on the rim), forested
    [[[-0.05, 0.7], [0.04, 0.72], [0.1, 0.78], [0.16, 0.86], [0.22, 0.98]],
     [[0.76, 0.99], [0.83, 0.86], [0.9, 0.78], [0.96, 0.74], [1.05, 0.72]]].forEach(function (cps, j) {
      var r = b.ridge(cps, 0.012, 8, 91 + j, 6);
      b.forest(r, b.n(260), 0.2 * H, { z: 1, scale: 1.3 });
      b.scatterUnder(r, b.n(120), 0.2 * H, 'stone', { a: 0.45, r: 0.8, z: 1 });
      b.contours(r, 3, 0.04 * H, 'sage', { a: 0.5, z: 1 });
      b.lineClip(r, 'moss', { a: 0.9, w: 1.1, z: 1 });
      for (k = 0; k < 6; k++) { x = lerp(r[0][0], r[r.length - 1][0], b.rand()); y = yOn(r, x); b.bar(x, y - b.r(14, 26), y, 'stone', { a: 0.6, w: 0.8, amb: 0, z: 1 }); } // snags
      b.occlude(r);
    });

    // Wizard Island: cinder cone as layered histograms, contour rings, crater
    var ix = 0.24 * W, ib = 0.588 * H, iw = 0.085 * W, ih = 0.085 * H;
    var cone = [];
    for (x = ix - iw * 1.35; x <= ix + iw; x += 3) {
      var u = (x - ix) / iw, top;
      if (u < -1) top = ib - 4 * (1 + u + 0.35) / 0.35 * 0.3;               // lava flow lobe
      else top = ib - ih * Math.pow(1 - Math.abs(u), 1.25) + (Math.abs(u) < 0.14 ? ih * 0.12 * (1 - Math.abs(u) / 0.14) : 0);
      cone.push([x, top + fbm(x * 0.05, 7, 3) * 3]);
    }
    cone.forEach(function (p, i) {
      if (i % 2) return;
      b.bar(p[0], p[1] + 2, ib, i % 4 ? 'sage' : 'moss', { a: 0.4, w: 1.2, z: 0.6 });
      if (hash(i, 31) < 0.3) b.bar(p[0], p[1] - 5, p[1], 'moss', { a: 0.7, w: 1.2, z: 0.6 }); // trees on the slope
    });
    for (k = 1; k <= 4; k++) {
      var ly = ib - k * ih / 5, ring = [];
      var hwid = iw * (1 - k / 5.2);
      for (var th = 0; th <= PI; th += PI / 18) ring.push([ix + Math.cos(th) * hwid, ly + Math.sin(th) * 4]);
      b.line(ring, 'sage', { a: 0.45, dash: 1, z: 0.6 });
    }
    var crat = [];
    for (k = 0; k <= 20; k++) { var a2 = k / 20 * TAU; crat.push([ix + Math.cos(a2) * iw * 0.13, ib - ih * 0.93 + Math.sin(a2) * 3]); }
    b.line(crat, 'stone', { a: 0.75, w: 0.8, z: 0.6 });
    b.line(cone, 'moss', { a: 0.95, w: 1.1, z: 0.6 });
    b.line(cone.map(function (p) { return [p[0], ib + (ib - p[1]) * 0.7 + 2]; }), 'moss', { a: 0.3, dash: 1, amb: 2, z: 0.6 });
    b.occlude(cone);

    // Phantom Ship
    var ship = [], px = 0.785 * W, pb = 0.638 * H;
    for (k = 0; k <= 12; k++) ship.push([px - 26 + k * 4.4, pb - (k % 2 ? b.r(6, 15) : b.r(1, 5)) * (1 - Math.abs(k - 6) / 9)]);
    b.line(ship, 'stone', { a: 0.85, z: 0.6 });
    b.line(ship.map(function (p) { return [p[0], pb + (pb - p[1]) * 0.7 + 2]; }), 'stone', { a: 0.3, dash: 1, amb: 2, z: 0.6 });
    b.occlude(ship);

    // the far rim: cliffs as elevation bars down to the water, contours, snow
    var rim = b.ridge([[-0.05, 0.37], [0.06, 0.355], [0.14, 0.375], [0.22, 0.35], [0.3, 0.365], [0.4, 0.345], [0.5, 0.36], [0.6, 0.34], [0.68, 0.35], [0.74, 0.29], [0.78, 0.275], [0.83, 0.3], [0.9, 0.345], [1.05, 0.36]], 0.014, 16, 97, 5, true);

    // lake: perspective signals, sparse matrix, reflections of the rim
    var K = 34;
    for (k = 0; k < K; k++) {
      y = yl + 3 + Math.pow(k / K, 1.6) * (0.98 * H - yl);
      var seg = [];
      for (x = -20; x <= W + 20; x += 7) {
        var p = [x, y + (0.6 + 1.6 * k / K) * Math.sin(x * 0.03 + k * 1.7)];
        if (b.vis(p[0], p[1]) && hash(Math.floor(x / 90) + k * 31, 5) > 0.18) seg.push(p);
        else { if (seg.length > 1) b.line(seg, k < K * 0.35 ? 'deep' : k < K * 0.7 ? 'water' : 'teal', { a: 0.3 + 0.25 * k / K, w: 0.8, amb: 2, z: 0.4 + 0.5 * k / K }); seg = []; }
      }
      if (seg.length > 1) b.line(seg, k < K * 0.35 ? 'deep' : 'water', { a: 0.3 + 0.25 * k / K, w: 0.8, amb: 2, z: 0.6 });
    }
    for (var row = 0; row < 16; row++) {
      y = yl + Math.pow((row + 0.5) / 16, 1.5) * 0.46 * H;
      var step = 14 * (1 + 2.4 * (y - yl) / H);
      for (x = b.r(0, step); x < W; x += step) if (b.rand() > 0.55 && b.vis(x, y)) b.pt(x, y, 'deep', { a: 0.45, r: 0.9, amb: 2, z: 0.6 });
    }
    b.lineClip(rim.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0], yl + (yl - p[1]) * 0.62 + 3]; }), 'slate', { a: 0.32, dash: 1, amb: 2, z: 0.4 });
    for (k = 0; k < rim.length; k += 9) { x = rim[k][0]; y = yl + 4; if (b.vis(x, y)) b.bar(x, y, y + (yl - rim[k][1]) * 0.5, 'lavender', { a: 0.16, w: 0.8, amb: 2, z: 0.4 }); }
    b.occlude([[-30, yl], [W + 30, yl]]);

    rim.forEach(function (p, i) {
      if (hash(i, 97) < 0.45) return;
      var band = vnoise(p[0] / W * 9, 99), reach = 0.35 + 0.65 * vnoise(p[0] / W * 40, 98);
      var top = p[1] + 2 + 6 * hash(i, 95), bot = lerp(top, yl - 1, reach);
      b.bar(p[0], top, bot, band > 0.62 ? 'lavender' : band > 0.35 ? 'slate' : 'rock', { a: 0.3 + 0.25 * hash(i, 93), w: 0.8, z: 0.3 });
    });
    b.contours(rim, 3, (yl - 0.355 * H) / 4, 'stone', { a: 0.45, z: 0.3 });
    b.scatterUnder(rim, b.n(380), 0.04 * H, 'snow', { a: 0.8, r: 0.9, amb: 3, z: 0.3 }, function (x2) { return vnoise(x2 / W * 7, 41) > 0.45; });
    b.forest(rim.map(function (p) { return [p[0], p[1] - 6]; }), b.n(120), 2, { z: 0.3, scale: 0.6 });
    for (k = 0; k < b.n(24); k++) { x = b.r(0, W); y = yOn(rim, x) + b.r(3, 14); if (b.vis(x, y)) b.gl(x, y, ['.', ':', '*'][k % 3], 'snow', { a: 0.65, z: 0.3 }); }
    b.lineClip(rim, 'rock', { a: 0.95, w: 1.15, z: 0.3 });
    b.occlude(rim);

    var dist = b.ridge([[-0.05, 0.33], [0.18, 0.31], [0.35, 0.325], [0.5, 0.3], [0.62, 0.315], [0.85, 0.27], [1.05, 0.31]], 0.01, 10, 101, 9);
    b.scatterUnder(dist, b.n(90), 0.02 * H, 'snow', { a: 0.5, r: 0.8, amb: 3, z: 0 });
    b.lineClip(dist, 'haze', { a: 0.6, w: 0.8, z: 0 });

    b.cloud(0.16 * W, 0.15 * H, 1.1, 111, 'sky');
    b.cloud(0.72 * W, 0.09 * H, 0.9, 113, 'haze');
  }

  // CONTACT — the Matterhorn above Zermatt: the hooked summit, Hörnli and
  // Zmutt ridges, meshed faces with snow on the ledges, chalets, a church,
  // warm village lights.
  function matterhorn(b) {
    var W = b.W, H = b.H, D = b.D, k, x, y;

    // foreground meadow
    var meadow = b.ridge([[-0.05, 0.95], [0.2, 0.935], [0.45, 0.965], [0.7, 0.95], [1.05, 0.935]], 0.006, 6, 121, 5);
    meadow.forEach(function (p, i) {
      var h = 2 + 11 * Math.pow(vnoise(p[0] / W * 26, 123), 2);
      b.bar(p[0], p[1] - 1 - h, p[1] - 1, 'meadow', { a: 0.7, w: 0.8, z: 1 });
      if (hash(i, 125) < 0.06) b.pt(p[0], p[1] - 5 - 6 * hash(i, 127), ['gold', 'lavender', 'ivory'][i % 3], { a: 0.8, r: 1.1, amb: 3, z: 1 });
    });
    b.line(meadow, 'meadow', { a: 0.9, z: 1 });
    b.occlude(meadow);

    // Zermatt: chalets with wide-eaved roofs, a church, warm lights
    var houses = [];
    for (k = 0; k < b.n(30); k++) houses.push([b.r(0.53, 0.99) * W, b.r(0.77, 0.9) * H]);
    houses.sort(function (p, q) { return q[1] - p[1]; });
    houses.forEach(function (hp) {
      var hx = hp[0], hy = hp[1];
      if (!b.vis(hx, hy)) return;
      var w = b.r(13, 24) * D, h = b.r(9, 15) * D, rh = w * 0.42;
      var body = b.rand() < 0.6 ? 'rust' : 'ivory';
      b.line([[hx - w / 2, hy], [hx - w / 2, hy - h], [hx + w / 2, hy - h], [hx + w / 2, hy]], body, { a: 0.85, amb: 0, z: 0.85 });
      b.line([[hx - w / 2 - 4, hy - h + 2], [hx, hy - h - rh], [hx + w / 2 + 4, hy - h + 2]], 'slate', { a: 0.9, w: 1.1, amb: 0, z: 0.85 });
      b.line([[hx - w / 2, hy - h * 0.45], [hx + w / 2, hy - h * 0.45]], body, { a: 0.4, dash: 1, amb: 0, z: 0.85 }); // balcony
      for (var j = 0; j < 2; j++) if (b.rand() < 0.6) b.pt(hx - w / 4 + j * w / 2, hy - h * 0.72, 'light', { a: 0.9, r: 1.2, amb: 3, z: 0.85 });
      b.occlude([[hx - w / 2 - 4, hy - h + 2], [hx, hy - h - rh], [hx + w / 2 + 4, hy - h + 2]]);
    });
    var chx = 0.63 * W, chy = 0.79 * H;
    if (b.vis(chx, chy - 2)) {
      b.line([[chx - 18 * D, chy], [chx - 18 * D, chy - 16 * D], [chx + 6 * D, chy - 16 * D], [chx + 6 * D, chy]], 'ivory', { a: 0.9, amb: 0, z: 0.85 });
      b.line([[chx + 6 * D, chy], [chx + 6 * D, chy - 48 * D], [chx + 15 * D, chy - 48 * D], [chx + 15 * D, chy]], 'ivory', { a: 0.95, amb: 0, z: 0.85 });
      b.line([[chx + 5 * D, chy - 48 * D], [chx + 10.5 * D, chy - 72 * D], [chx + 16 * D, chy - 48 * D]], 'slate', { a: 0.95, w: 1.1, amb: 0, z: 0.85 });
      b.pt(chx + 10.5 * D, chy - 40 * D, 'gold', { a: 0.9, r: 1.6, amb: 0, z: 0.85 });
      b.bar(chx + 10.5 * D, chy - 30 * D, chy - 22 * D, 'light', { a: 0.7, w: 2, amb: 3, z: 0.85 });
    }
    for (k = 0; k < b.n(90); k++) { x = b.r(0.5, 1) * W; y = b.r(0.74, 0.92) * H; if (b.vis(x, y)) b.bar(x, y - b.r(5, 12), y, 'moss', { a: 0.6, w: 1.3, z: 0.85 }); }

    // forested lower slopes either side of the valley
    var slopeL = b.ridge([[-0.05, 0.62], [0.15, 0.66], [0.3, 0.72], [0.45, 0.8], [0.56, 0.86]], 0.01, 7, 131, 7);
    var slopeR = b.ridge([[0.84, 0.74], [0.92, 0.66], [1.05, 0.63]], 0.01, 7, 133, 7);
    [slopeL, slopeR].forEach(function (r) {
      b.forest(r, b.n(240), 0.22 * H, { z: 0.75 });
      b.contours(r, 2, 0.04 * H, 'sage', { a: 0.45, z: 0.75 });
      b.lineClip(r, 'sage', { a: 0.85, z: 0.75 });
      b.occlude(r);
    });

    // the Matterhorn — hand-placed silhouette, hooked summit
    // left: Hörnli ridge with its shoulder; top: short summit ridge and the
    // hooked nose; right: the near-vertical north face, then the Zmutt shoulder
    var left = [[0.45, 0.5], [0.52, 0.43], [0.57, 0.385], [0.6, 0.357], [0.63, 0.332], [0.655, 0.312], [0.675, 0.29], [0.688, 0.255], [0.7, 0.215], [0.712, 0.172], [0.722, 0.135], [0.729, 0.112], [0.733, 0.103]];
    var right = [[0.733, 0.103], [0.737, 0.097], [0.744, 0.098], [0.749, 0.1], [0.752, 0.108], [0.757, 0.126], [0.765, 0.16], [0.773, 0.2], [0.781, 0.24], [0.789, 0.272], [0.799, 0.3], [0.82, 0.323], [0.85, 0.345], [0.9, 0.38], [0.95, 0.41], [1.05, 0.45]];
    var sil = b.ridge(left.concat(right.slice(1)), 0.006, 30, 141, 4, true, true);
    var sumX = 0.74 * W, sumY = 0.098 * H;
    function xl(yy) { for (var i = 0; i < sil.length - 1; i++) if (sil[i][0] >= sumX - 1) break; for (var j = i; j > 0; j--) if (sil[j][1] >= yy) return sil[j][0]; return sil[0][0]; }
    function xr(yy) { for (var i = 0; i < sil.length; i++) if (sil[i][0] > sumX && sil[i][1] >= yy) return sil[i][0]; return W; }
    var base = 0.47 * H;
    // irregular triangle mesh across the faces, as zigzag strips
    var rows = 11, prev = null;
    for (var rI = 0; rI <= rows; rI++) {
      y = sumY + 10 + Math.pow(rI / rows, 1.15) * (base - sumY - 10);
      var a0 = xl(y), a1 = xr(y), cnt = Math.max(2, Math.round((a1 - a0) / (16 * D))), row2 = [];
      for (var cI = 0; cI <= cnt; cI++) row2.push([lerp(a0, a1, cI / cnt) + (cI && cI < cnt ? b.r(-4, 4) : 0), y + b.r(-3, 3)]);
      if (prev) {
        var zig = [];
        for (var zI = 0; zI < Math.min(prev.length, row2.length); zI++) zig.push(prev[zI], row2[zI]);
        b.lineClip(zig.filter(function (p) { return p[0] > xl(p[1]) - 1 && p[0] < xr(p[1]) + 1; }), rI % 3 ? 'slate' : 'far', { a: 0.2, w: 0.6, z: 0.4 });
      }
      b.lineClip(row2, 'lavender', { a: 0.22, w: 0.6, dash: 1, z: 0.4 });
      prev = row2;
    }
    // Hörnli front edge dividing east and north faces; hatching parallel to it
    var edge = [];
    for (y = sumY + 4; y <= base; y += 8) edge.push([sumX - (y - sumY) * 0.1 + 3 * fbm(y * 0.04, 151, 3), y]);
    b.lineClip(edge, 'ivory', { a: 0.6, w: 0.9, z: 0.45 });
    for (k = 1; k <= 7; k++) b.lineClip(edge.map(function (p) { return [p[0] - k * 9 * D - (p[1] - sumY) * 0.18 * k / 7, p[1] + k * 6]; }).filter(function (p) { return p[0] > xl(p[1]) + 2 && p[1] < base; }), 'slate', { a: 0.3, w: 0.7, z: 0.45 });
    // rock bands across the north face
    for (k = 1; k <= 6; k++) {
      y = sumY + k * (base - sumY) / 7;
      var band = [];
      for (x = sumX - (y - sumY) * 0.12; x < xr(y); x += 6) band.push([x, y + (x - sumX) * 0.18 + 2 * Math.sin(x * 0.1 + k)]);
      b.lineClip(band.filter(function (p) { return p[0] < xr(p[1]) - 2; }), 'lavender', { a: 0.4, w: 0.7, dash: 1, z: 0.45 });
    }
    // snow on ledges and upper faces
    for (k = 0; k < b.n(620); k++) {
      y = sumY + Math.pow(b.rand(), 1.6) * (base - sumY);
      x = lerp(xl(y), xr(y), b.rand());
      var ledge = Math.sin(y * 0.09) > 0.3 || b.rand() < 0.35;
      if (ledge && b.vis(x, y)) b.pt(x, y, 'snow', { a: 0.85, r: 0.9, amb: 3, z: 0.45 });
    }
    for (k = 0; k < b.n(30); k++) { y = sumY + b.r(0.02, 0.3) * H; x = lerp(xl(y), xr(y), b.rand()); if (b.vis(x, y)) b.gl(x, y, ['.', ':', '\'', '*', '^'][k % 5], 'snow', { a: 0.7, z: 0.45 }); }
    b.lineClip(sil, 'snow', { a: 0.95, w: 1.3, z: 0.45 });
    sil.forEach(function (p, i) { if (hash(i, 153) < 0.08) b.pt(p[0], p[1], 'ivory', { a: 0.9, r: 1.3, z: 0.45 }); });
    b.occlude(sil);

    // banner cloud streaming from the summit
    for (k = 0; k < b.n(160); k++) {
      var t3 = Math.pow(b.rand(), 0.8);
      b.pt(sumX + 8 + t3 * 0.2 * W, sumY + 6 + t3 * 0.05 * H + (b.rand() - 0.5) * (8 + 34 * t3), 'haze', { a: 0.55 * (1 - t3 * 0.6), r: 0.9, amb: 5, g: 171, z: 0.1 });
    }

    // surrounding ranges
    var rangeL = b.ridge([[-0.05, 0.36], [0.06, 0.33], [0.12, 0.37], [0.2, 0.34], [0.28, 0.42], [0.38, 0.47], [0.48, 0.55], [0.56, 0.62]], 0.018, 12, 161, 6, true);
    b.scatterUnder(rangeL, b.n(300), 0.07 * H, 'snow', { a: 0.75, r: 0.85, amb: 3, z: 0.3 });
    b.barsUnder(rangeL, 2, 0.01 * H, 0.06 * H, 'far', { a: 0.4, w: 0.7, z: 0.3 }, 163);
    b.contours(rangeL, 3, 0.04 * H, 'far', { a: 0.45, z: 0.3 });
    b.lineClip(rangeL, 'far', { a: 0.9, w: 1, z: 0.3 });
    b.occlude(rangeL);
    var dist = b.ridge([[-0.05, 0.3], [0.1, 0.28], [0.22, 0.31], [0.35, 0.29], [0.45, 0.33], [0.6, 0.31], [1.05, 0.33]], 0.012, 11, 165, 9);
    b.scatterUnder(dist, b.n(120), 0.03 * H, 'snow', { a: 0.5, r: 0.8, amb: 3, z: 0 });
    b.lineClip(dist, 'haze', { a: 0.6, w: 0.8, z: 0 });

    b.cloud(0.18 * W, 0.12 * H, 1.0, 181, 'sky');
  }

  var SCENES = { home: home, experiences: bruges, projects: crater, contact: matterhorn };
  var SEEDS = { home: 1, experiences: 2, projects: 3, contact: 4 };

  // ---------------------------------------------------------------------------
  // Compile scenes into equal-sized, spatially sorted pools

  var W = 0, H = 0, compiled = {};

  function lineCx(e) { var s = 0; for (var i = 0; i < M; i++) s += e.p[i * 2]; return s / M; }
  function withRgb(e) { e.rd = RGB.dark[e.c] || [128, 128, 128]; e.rl = RGB.light[e.c] || [128, 128, 128]; e.cx = e.p ? lineCx(e) : e.x; return e; }
  function clone(e) {
    var c = {};
    for (var k in e) c[k] = e[k];
    if (e.p) c.p = new Float32Array(e.p);
    c.a = 0;
    return c;
  }

  function compileAll() {
    compiled = {};
    Object.keys(SCENES).forEach(function (id) {
      var b = new Builder(W, H, SEEDS[id] * 7919);
      SCENES[id](b);
      compiled[id] = { L: b.L.map(withRgb), P: b.P.map(withRgb), R: b.R.map(withRgb), G: b.G.map(withRgb) };
    });
    ['L', 'P', 'R', 'G'].forEach(function (pool) {
      var max = 0;
      Object.keys(compiled).forEach(function (id) { max = Math.max(max, compiled[id][pool].length); });
      Object.keys(compiled).forEach(function (id) {
        var arr = compiled[id][pool], r = rng(max + pool.charCodeAt(0) + id.length * 31);
        if (!arr.length) arr.push(withRgb(pool === 'G' ? { x: W / 2, y: H * 0.6, ch: '.', c: 'snow', a: 0, amb: 0, amp: 0, z: 0.5, g: 0 } : { x: W / 2, y: H / 2, c: 'snow', a: 0, r: 1, amb: 0, amp: 0, z: 0.5, g: 0 }));
        while (arr.length < max) arr.push(clone(arr[Math.floor(r() * arr.length)]));
        arr.sort(function (p, q) { return p.cx - q.cx; });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Transition state

  var src = null, dst = null, current = null, tStart = 0, moving = false, dir = 1, delays = {};
  var reduced = false;

  function computeDelays() {
    ['L', 'P', 'R', 'G'].forEach(function (pool) {
      var a = src[pool], d = dst[pool], out = new Float32Array(a.length);
      for (var i = 0; i < a.length; i++) {
        var cx = clamp(((a[i].cx + d[i].cx) / 2) / W, 0, 1);
        var s = dir > 0 ? cx : 1 - cx;
        out[i] = SPREAD * s + 0.22 * ((a[i].z + d[i].z) / 2) + 0.1 * hash(i, pool.charCodeAt(0));
      }
      delays[pool] = out;
    });
  }

  // Smooth vector field the data flows through while in transit.
  function flow(x, y, tau, out) {
    var ang = 2.4 * Math.sin(x * 0.0042 + tau * 0.9) + 2.1 * Math.cos(y * 0.0055 - tau * 0.7) + Math.sin((x + y) * 0.003 + tau * 0.4);
    out[0] = Math.cos(ang); out[1] = Math.sin(ang);
  }
  var FV = [0, 0];

  // Ambient offset for one element/vertex.
  function ambient(type, amp, x, y, i, k, g, t, out) {
    out[0] = 0; out[1] = 0; out[2] = 1;
    if (!type || !amp) return;
    if (type === 1) out[1] = amp * 1.2 * wob(i * 37 + k, t);
    else if (type === 2) {
      out[0] = amp * 2.2 * Math.sin(y * 0.08 + t * 0.5 + k * 0.3 + i);
      out[1] = amp * 1.4 * Math.sin(x * 0.045 + t * 0.7 + i * 1.3);
      out[2] = 0.8 + 0.2 * Math.sin(t * 0.9 + x * 0.02 + i);
    } else if (type === 3) {
      var f = 0.05 + 0.12 * hash(i, 17);
      out[2] = 0.35 + 0.65 * smooth(0.5 + 0.9 * Math.sin(t * f + hash(i, 19) * TAU));
    } else if (type === 4) {
      out[0] = amp * 18 * Math.sin(t * 0.045 + g * 1.7);
      out[1] = amp * 0.9 * Math.sin(t * 0.6 + g);
    } else if (type === 5) {
      out[0] = amp * 10 * Math.sin(t * 0.03 + g);
      out[1] = amp * 2 * Math.sin(t * 0.05 + x * 0.01);
    }
  }
  var AV = [0, 0, 1], AV2 = [0, 0, 1];

  function uAt(pool, i, tau, extra) {
    if (!moving) return 1;
    return ease((tau - delays[pool][i] - (extra || 0)) / DUR);
  }

  // Geometry of element i at transition time tau (no ambient).
  function geomPoint(a, d, u, tau, amp) {
    var x = lerp(a.x, d.x, u), y = lerp(a.y, d.y, u);
    if (moving && u > 0 && u < 1) {
      var s = Math.sin(PI * u);
      flow(x, y, tau, FV);
      x += (FV[0] * amp + dir * 55) * s;
      y += (FV[1] * amp - 12) * s;
    }
    return [x, y];
  }

  // Freeze the current in-between state as a new source (for redirects).
  function snapshot(tau) {
    var s = { L: [], P: [], R: [], G: [] }, i, k;
    for (i = 0; i < dst.L.length; i++) {
      var a = src.L[i], d = dst.L[i], p = new Float32Array(M * 2);
      for (k = 0; k < M; k++) {
        var u = uAt('L', i, tau, 0.15 * k / (M - 1));
        var g = geomPoint({ x: a.p[k * 2], y: a.p[k * 2 + 1] }, { x: d.p[k * 2], y: d.p[k * 2 + 1] }, u, tau, 38);
        p[k * 2] = g[0]; p[k * 2 + 1] = g[1];
      }
      s.L.push(mixEl(a, d, uAt('L', i, tau, 0.075), { p: p }));
    }
    ['P', 'R', 'G'].forEach(function (pool) {
      for (i = 0; i < dst[pool].length; i++) {
        var a = src[pool][i], d = dst[pool][i], u = uAt(pool, i, tau);
        var extra;
        if (pool === 'R') {
          var g0 = geomPoint({ x: a.x, y: a.y0 }, { x: d.x, y: d.y0 }, u, tau, 44);
          var g1 = geomPoint({ x: a.x, y: a.y1 }, { x: d.x, y: d.y1 }, u, tau, 44);
          extra = { x: g0[0], y0: g0[1], y1: g1[1] };
        } else {
          var g = geomPoint(a, d, u, tau, pool === 'P' ? 60 : 50);
          extra = { x: g[0], y: g[1] };
        }
        if (pool === 'G') extra.ch = u < 0.5 ? a.ch : d.ch;
        s[pool].push(mixEl(a, d, u, extra));
      }
    });
    return s;
  }
  function mixEl(a, d, u, extra) {
    var e = {
      c: u < 0.5 ? a.c : d.c, a: lerp(a.a, d.a, u), w: lerp(a.w || 1, d.w || 1, u), r: lerp(a.r || 1, d.r || 1, u),
      dash: u < 0.5 ? a.dash : d.dash, amb: u < 0.5 ? a.amb : d.amb, amp: u < 0.5 ? a.amp : d.amp,
      z: lerp(a.z, d.z, u), g: u < 0.5 ? a.g : d.g,
      rd: [lerp(a.rd[0], d.rd[0], u), lerp(a.rd[1], d.rd[1], u), lerp(a.rd[2], d.rd[2], u)],
      rl: [lerp(a.rl[0], d.rl[0], u), lerp(a.rl[1], d.rl[1], u), lerp(a.rl[2], d.rl[2], u)]
    };
    for (var k in extra) e[k] = extra[k];
    if (e.p) e.cx = lineCx(e);
    else e.cx = e.x;
    if (e.y === undefined) e.y = 0;
    return e;
  }
  // Bars need y for the flow anchor: use the bar's midpoint.
  function prepBars(arr) { arr.forEach(function (e) { e.y = (e.y0 + e.y1) / 2; }); }

  // ---------------------------------------------------------------------------
  // Rendering

  var canvas, ctx, dpr = 1, mask = null, navMask = null, dark = true;

  function colorStr(a, d, u) {
    var A = dark ? a.rd : a.rl, Dc = dark ? d.rd : d.rl;
    return 'rgb(' + Math.round(lerp(A[0], Dc[0], u)) + ',' + Math.round(lerp(A[1], Dc[1], u)) + ',' + Math.round(lerp(A[2], Dc[2], u)) + ')';
  }

  // Batch consecutive draws that share a style.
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
    var i, k, a, d, u, al, key, col;

    // bars
    for (i = 0; i < dst.R.length; i++) {
      a = src.R[i]; d = dst.R[i]; u = uAt('R', i, tau);
      al = lerp(a.a, d.a, u);
      if (al < 0.01) continue;
      var g0 = geomPoint({ x: a.x, y: a.y0 }, { x: d.x, y: d.y0 }, u, tau, 44);
      var g1 = geomPoint({ x: a.x, y: a.y1 }, { x: d.x, y: d.y1 }, u, tau, 44);
      ambient(a.amb, a.amp, g0[0], g0[1], i, 0, a.g, t, AV); ambient(d.amb, d.amp, g0[0], g0[1], i, 0, d.g, t, AV2);
      var adx = lerp(AV[0], AV2[0], u), ady = lerp(AV[1], AV2[1], u), am = lerp(AV[2], AV2[2], u);
      al *= am;
      col = colorStr(a, d, u);
      var wdt = lerp(a.w, d.w, u);
      key = col + Math.round(al * 25) + '|' + wdt.toFixed(1);
      begin('stroke', key, col, Math.round(al * 25) / 25, wdt, 0);
      ctx.moveTo(g0[0] + adx, g0[1] + ady);
      ctx.lineTo(g1[0] + adx, g1[1] + (a.amb === 1 || d.amb === 1 ? 0 : ady));
    }
    flush();

    // lines
    for (i = 0; i < dst.L.length; i++) {
      a = src.L[i]; d = dst.L[i];
      var um = uAt('L', i, tau, 0.075);
      al = lerp(a.a, d.a, um);
      if (al < 0.01) continue;
      col = colorStr(a, d, um);
      var lw = lerp(a.w, d.w, um), dash = um < 0.5 ? a.dash : d.dash;
      key = col + Math.round(al * 25) + '|' + lw.toFixed(1) + dash;
      begin('stroke', key, col, Math.round(al * 25) / 25, lw, dash);
      for (k = 0; k < M; k++) {
        u = moving ? uAt('L', i, tau, 0.15 * k / (M - 1)) : 1;
        var gp = geomPoint({ x: a.p[k * 2], y: a.p[k * 2 + 1] }, { x: d.p[k * 2], y: d.p[k * 2 + 1] }, u, tau, 38);
        ambient(a.amb, a.amp, gp[0], gp[1], i, k, a.g, t, AV); ambient(d.amb, d.amp, gp[0], gp[1], i, k, d.g, t, AV2);
        var px = gp[0] + lerp(AV[0], AV2[0], u), py = gp[1] + lerp(AV[1], AV2[1], u);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    flush();

    // points
    for (i = 0; i < dst.P.length; i++) {
      a = src.P[i]; d = dst.P[i]; u = uAt('P', i, tau);
      al = lerp(a.a, d.a, u);
      if (al < 0.01) continue;
      var gq = geomPoint(a, d, u, tau, 60);
      ambient(a.amb, a.amp, gq[0], gq[1], i, 0, a.g, t, AV); ambient(d.amb, d.amp, gq[0], gq[1], i, 0, d.g, t, AV2);
      al *= lerp(AV[2], AV2[2], u);
      col = colorStr(a, d, u);
      key = col + Math.round(al * 25);
      begin('fill', key, col, Math.round(al * 25) / 25);
      var rr = lerp(a.r, d.r, u), qx = gq[0] + lerp(AV[0], AV2[0], u), qy = gq[1] + lerp(AV[1], AV2[1], u);
      ctx.moveTo(qx + rr, qy);
      ctx.arc(qx, qy, rr, 0, TAU);
    }
    flush();

    // glyphs
    ctx.font = '9px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (i = 0; i < dst.G.length; i++) {
      a = src.G[i]; d = dst.G[i]; u = uAt('G', i, tau);
      al = lerp(a.a, d.a, u) * (1 - 0.6 * Math.sin(PI * u) * (moving ? 1 : 0));
      if (al < 0.01) continue;
      var gg = geomPoint(a, d, u, tau, 50);
      ambient(a.amb, 1, gg[0], gg[1], i, 0, 0, t, AV);
      ctx.globalAlpha = al * AV[2];
      ctx.fillStyle = colorStr(a, d, u);
      ctx.fillText(u < 0.5 ? a.ch : d.ch, gg[0], gg[1] + 3);
    }

    // Thin the landscape behind the reading column.
    if (navMask) {
      var ng = ctx.createRadialGradient(navMask.x, navMask.y, 10, navMask.x, navMask.y, navMask.r);
      ng.addColorStop(0, 'rgba(0,0,0,' + navMask.s + ')');
      ng.addColorStop(0.6, 'rgba(0,0,0,' + navMask.s * 0.8 + ')');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.fillStyle = ng;
      ctx.save();
      ctx.translate(navMask.x, navMask.y); ctx.scale(1, 1.4); ctx.translate(-navMask.x, -navMask.y);
      ctx.fillRect(navMask.x - navMask.r, navMask.y - navMask.r, navMask.r * 2, navMask.r * 2);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (mask) {
      var span = mask.r - mask.l + 320, edge = 160 / span;
      var gr = ctx.createLinearGradient(mask.l - 160, 0, mask.r + 160, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(edge, 'rgba(0,0,0,' + mask.s + ')');
      gr.addColorStop(1 - edge, 'rgba(0,0,0,' + mask.s + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = gr;
      ctx.fillRect(mask.l - 160, 0, span, H);
      ctx.globalCompositeOperation = 'source-over';
    }

    if (moving && tau > SPREAD + 0.22 + 0.1 + 0.15 + DUR + 0.05) { src = dst; moving = false; }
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
    var content = document.querySelector('.content');
    var s = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--land-mask')) || 0.5;
    if (content && W > 720) {
      var rc = content.getBoundingClientRect(), mid = rc.left + rc.width / 2, half = Math.min(rc.width / 2, 330);
      mask = { l: mid - half, r: mid + half, s: s };
    } else mask = { l: W * 0.05, r: W * 0.95, s: s * 0.8 };
    var nav = document.querySelector('.primary-nav ul');
    if (nav && W > 720) {
      var nr = nav.getBoundingClientRect();
      navMask = { x: nr.left + nr.width / 2, y: nr.top + nr.height / 2, r: Math.max(nr.width, nr.height) * 1.25, s: Math.min(0.85, s + 0.2) };
    } else navMask = null;
    compileAll();
    Object.keys(compiled).forEach(function (id) { prepBars(compiled[id].R); });
    if (current) { src = dst = compiled[current]; moving = false; }
  }

  function loop(ts) {
    if (reduced) { running = false; return; }
    requestAnimationFrame(loop);
    if (ts - last < (moving ? 30 : 41)) return; // ~30fps in transit, ~24 ambient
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
      if (moving) prepBars(from.R);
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
