/*
 * Background artwork — "computational naturalism".
 *
 * Each page gets a small composition of botanical specimens whose anatomy is
 * built from computational marks: stems that are measurement axes or scatter
 * plots, leaves that are histograms, Gaussian level sets or fields of binary
 * digits, branch points that are graph nodes carrying decision-tree splits,
 * ferns grown by an iterated function system, a seed head wired like a
 * two-layer network, grass that is a histogram over a sampled distribution.
 *
 * Everything is drawn as static SVG from a fixed seed, so a page always shows
 * the same drawing. Colour comes from CSS (currentColor / --art tokens), so
 * the artwork follows the theme without being redrawn.
 *
 * Purely decorative: the layer is aria-hidden and ignores the pointer.
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var PI = Math.PI;
  var PHI = (1 + Math.sqrt(5)) / 2;

  // ---------------------------------------------------------------------------
  // Seeded randomness (mulberry32) — same seed, same drawing.
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function f(n) { return Math.round(n * 10) / 10; }

  // ---------------------------------------------------------------------------
  // Sketch: accumulates marks and serialises them to one SVG string.
  // Line segments and dots are batched per class into single <path>s so even
  // thousands of marks stay cheap to render.
  function Sketch(w, h, seed) {
    this.w = w;
    this.h = h;
    this.rand = rng(seed);
    this.segs = {};
    this.dots = {};
    this.shapes = [];
  }

  Sketch.prototype.r = function (a, b) { return a + (b - a) * this.rand(); };
  Sketch.prototype.chance = function (p) { return this.rand() < p; };

  Sketch.prototype.seg = function (a, b, cls) {
    cls = cls || '';
    this.segs[cls] = (this.segs[cls] || '') + 'M' + f(a[0]) + ' ' + f(a[1]) + 'L' + f(b[0]) + ' ' + f(b[1]);
  };

  Sketch.prototype.path = function (pts, cls) {
    if (pts.length < 2) return;
    cls = cls || '';
    var d = 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join('L');
    this.segs[cls] = (this.segs[cls] || '') + d;
  };

  Sketch.prototype.dot = function (p, size, cls) {
    var key = f(size) + '|' + (cls || '');
    this.dots[key] = (this.dots[key] || '') + 'M' + f(p[0]) + ' ' + f(p[1]) + 'h0';
  };

  Sketch.prototype.node = function (p, r, cls) {
    this.shapes.push('<circle class="n ' + (cls || '') + '" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + f(r) + '"/>');
  };

  Sketch.prototype.text = function (p, str, size, opts) {
    opts = opts || {};
    var attrs = ' x="' + f(p[0]) + '" y="' + f(p[1]) + '" font-size="' + size + '"';
    if (opts.anchor) attrs += ' text-anchor="' + opts.anchor + '"';
    if (opts.rotate) attrs += ' transform="rotate(' + f(opts.rotate) + ' ' + f(p[0]) + ' ' + f(p[1]) + ')"';
    if (opts.cls) attrs += ' class="' + opts.cls + '"';
    this.shapes.push('<text' + attrs + '>' + str + '</text>');
  };

  Sketch.prototype.svg = function (cls) {
    var out = [];
    var k;
    for (k in this.segs) out.push('<path' + (k ? ' class="' + k + '"' : '') + ' d="' + this.segs[k] + '"/>');
    for (k in this.dots) {
      var parts = k.split('|');
      out.push('<path class="dots ' + parts[1] + '" stroke-width="' + parts[0] + '" d="' + this.dots[k] + '"/>');
    }
    return '<svg class="' + cls + '" viewBox="0 0 ' + this.w + ' ' + this.h + '" preserveAspectRatio="xMaxYMax meet" focusable="false">' +
      out.join('') + this.shapes.join('') + '</svg>';
  };

  // ---------------------------------------------------------------------------
  // Geometry helpers

  // Local coordinate frame: t runs along `ang`, u runs perpendicular to it.
  function frame(x, y, ang) {
    var c = Math.cos(ang), s = Math.sin(ang);
    return function (t, u) { return [x + c * t - s * u, y + s * t + c * u]; };
  }

  // Evenly spaced points along a polyline.
  function resample(pts, step) {
    var out = [pts[0]], carry = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      var d = step - carry;
      while (d <= len) {
        out.push([a[0] + dx * d / len, a[1] + dy * d / len]);
        d += step;
      }
      carry = len - (d - step);
    }
    return out;
  }

  function heading(pts, i) {
    var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  // Leaf half-width profile: 0 at base and tip, widest a little below middle.
  function profile(t) { return Math.pow(Math.sin(PI * Math.pow(t, 0.72)), 1.15); }

  function gauss(x, mu, sd) { var z = (x - mu) / sd; return Math.exp(-0.5 * z * z); }

  // ---------------------------------------------------------------------------
  // Stems

  // A stem drawn as a measurement axis: hairline with ticks, every fifth long.
  function axisStem(s, pts, opts) {
    opts = opts || {};
    s.path(pts);
    var marks = resample(pts, opts.step || 7);
    marks.forEach(function (p, i) {
      if (i === 0) return;
      var a = heading(marks, i) + PI / 2;
      var long = i % 5 === 0;
      var len = long ? 4.5 : 2;
      s.seg(p, [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len], long ? '' : 'f');
      if (long && opts.labels && s.chance(0.35)) {
        s.text([p[0] + Math.cos(a) * 8, p[1] + Math.sin(a) * 8 + 1.5], (i / 50).toFixed(1), 4.2, { cls: 'f' });
      }
    });
  }

  // A stem drawn as a scatter of samples along its path.
  function dotStem(s, pts, size) {
    resample(pts, 3.2).forEach(function (p) {
      var j = 0.5;
      s.dot([p[0] + s.r(-j, j), p[1] + s.r(-j, j)], (size || 1.1) * s.r(0.7, 1.15));
    });
  }

  // A gently curving segment that drifts back toward vertical.
  function curve(s, x, y, ang, len, wobble) {
    var steps = Math.max(4, Math.round(len / 5));
    var pts = [[x, y]], a = ang, curl = s.r(-0.025, 0.025);
    for (var i = 0; i < steps; i++) {
      a += curl + s.r(-wobble, wobble) + (-PI / 2 - a) * 0.025;
      x += Math.cos(a) * len / steps;
      y += Math.sin(a) * len / steps;
      pts.push([x, y]);
    }
    return pts;
  }

  // ---------------------------------------------------------------------------
  // Leaves (each built in a local frame from base (0,0) toward the tip)

  // Histogram leaf: one half is a histogram of the leaf's own width profile,
  // the other half its smooth density outline plus an inner level set.
  function histLeaf(s, x, y, ang, L, W) {
    var P = frame(x, y, ang), n = Math.max(6, Math.round(L / 3.2));
    var side = s.chance(0.5) ? 1 : -1;
    s.seg(P(0, 0), P(L, 0));
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n, hw = W * profile(t);
      s.seg(P(t * L, 0), P(t * L + hw * 0.25, side * hw), i % 2 ? 'f' : '');
    }
    var out = [], inner = [];
    for (var k = 0; k <= 26; k++) {
      var tt = k / 26, w = W * profile(tt);
      out.push(P(tt * L, -side * w));
      inner.push(P(tt * L, -side * w * 0.5));
    }
    s.path(out);
    s.path(inner, 'f d');
  }

  // Level-set leaf: nested outlines of a 2D Gaussian, mean marked as a dot.
  function contourLeaf(s, x, y, ang, L, W) {
    var P = frame(x, y, ang);
    s.seg(P(0, 0), P(L * 0.15, 0));
    [1, 0.64, 0.32].forEach(function (scale, j) {
      var pts = [];
      for (var k = 0; k <= 40; k++) {
        var t = k / 40, side = k <= 20 ? 1 : -1;
        var tt = side > 0 ? t * 2 : (1 - t) * 2;
        var len = L * (1 - (1 - scale) * 0.62);
        var off = L * (1 - scale) * 0.3;
        pts.push(P(off + tt * len, side * W * scale * profile(tt)));
      }
      s.path(pts, j === 0 ? '' : j === 1 ? 'f' : 'f d');
    });
    s.dot(P(L * 0.42, 0), 1.6, 'a');
  }

  // Binary leaf: a field of characters clipped to the leaf outline — digits
  // along the midrib, thinning to colons and points toward the margin.
  function asciiLeaf(s, x, y, ang, L, W) {
    var deg = ang * 180 / PI;
    var cells = [];
    for (var t = 3; t < L; t += 4.2) {
      var hw = W * profile(t / L);
      for (var u = -hw; u <= hw; u += 4.6) {
        var d = Math.abs(u) / (hw || 1);
        var ch = d < 0.3 ? (s.chance(0.5) ? '1' : '0') : d < 0.7 ? (s.chance(0.5) ? ':' : '+') : '·';
        cells.push('<text x="' + f(t) + '" y="' + f(u + 1.6) + '">' + ch + '</text>');
      }
    }
    s.shapes.push('<g class="glyphs" font-size="4.6" text-anchor="middle" transform="translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(deg) + ')">' + cells.join('') + '</g>');
  }

  // Weight-matrix fruit: a tiny bracketed matrix hanging from a node.
  function matrixFruit(s, p) {
    var rows = 3, cols = 2, cw = 11, rh = 6;
    var x = p[0] + 4, y = p[1] + 4;
    s.seg(p, [x, y + 2], 'f');
    var w = cols * cw + 4, h = rows * rh + 2;
    s.path([[x + 2, y], [x, y], [x, y + h], [x + 2, y + h]]);
    s.path([[x + w - 2, y], [x + w, y], [x + w, y + h], [x + w - 2, y + h]]);
    for (var i = 0; i < rows; i++) {
      for (var j = 0; j < cols; j++) {
        s.text([x + 3 + j * cw, y + 6 + i * rh], s.r(-1, 1).toFixed(2).replace('0.', '.'), 3.6);
      }
    }
  }

  function leaf(s, type, x, y, ang, L, W) {
    if (type === 'hist') histLeaf(s, x, y, ang, L, W);
    else if (type === 'contour') contourLeaf(s, x, y, ang, L, W);
    else asciiLeaf(s, x, y, ang, L, W);
  }

  function pick(s, types) { return types[Math.floor(s.rand() * types.length)]; }

  // Logarithmic (golden) spiral tendril, drawn as samples.
  // Starts at p, its centre lies `size` away along `ang`; curls inward.
  function tendril(s, p, ang, size, dir) {
    var b = Math.log(PHI) / (PI / 2);
    var c = [p[0] + Math.cos(ang) * size, p[1] + Math.sin(ang) * size];
    var pts = [];
    for (var th = 0; th < 3 * PI; th += 0.1) {
      var r = size * Math.exp(-b * th), a = ang + PI + dir * th;
      pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
    }
    resample(pts, 2.4).forEach(function (q, i) { s.dot(q, Math.max(0.5, 1 - i * 0.012)); });
  }

  // ---------------------------------------------------------------------------
  // Ground: a baseline carrying a rug plot of samples and their kernel
  // density estimate — the soil the plants grow from.
  function ground(s, y, x0, x1, centers, opts) {
    opts = opts || {};
    s.path([[x0, y], [x1, y]], 'f');
    var samples = [];
    for (var i = 0; i < (opts.n || 70); i++) {
      var c = centers[Math.floor(s.rand() * centers.length)];
      var v = c + (s.rand() + s.rand() + s.rand() - 1.5) * (opts.spread || 40);
      if (v > x0 && v < x1) samples.push(v);
    }
    samples.forEach(function (v) { s.seg([v, y + 1.5], [v, y + 4.5]); });
    var bw = opts.bandwidth || 14, kde = [], max = 0, k;
    for (var x = x0; x <= x1; x += 3) {
      var d = 0;
      for (k = 0; k < samples.length; k++) d += gauss(x, samples[k], bw);
      kde.push([x, d]);
      max = Math.max(max, d);
    }
    var hgt = opts.height || 26;
    s.path(kde.map(function (p) { return [p[0], y - (p[1] / max) * hgt]; }), 'f d');
    return samples;
  }

  function specimenLabel(s, p, lines, anchor) {
    lines.forEach(function (line, i) {
      s.text([p[0], p[1] + i * 7], line, i === 0 ? 5 : 4.4, { anchor: anchor || 'end', cls: i === 0 ? '' : 'f' });
    });
  }

  // ---------------------------------------------------------------------------
  // Branching growth: a decision tree that grew into a plant.
  function grow(s, x, y, ang, len, depth, ctx) {
    var pts = curve(s, x, y, ang, len, ctx.wobble);
    var end = pts[pts.length - 1];

    if (depth >= ctx.depth - 1) axisStem(s, pts, { labels: depth === ctx.depth });
    else if (depth >= 2) s.path(pts);
    else dotStem(s, pts, 1.05);

    // Leaves along the younger stems.
    if (depth <= 2) {
      for (var i = 2; i < pts.length - 1; i += 2) {
        if (!s.chance(ctx.leafiness)) continue;
        var h = heading(pts, i), side = (i / 2) % 2 ? 1 : -1;
        var L = s.r(13, 24) * (depth === 0 ? 0.8 : 1);
        leaf(s, pick(s, ctx.leaves), pts[i][0], pts[i][1], h + side * s.r(0.65, 1.05), L, L * s.r(0.28, 0.36));
      }
    }

    if (depth === 0) {
      ctx.tips.push(end);
      if (s.chance(0.55)) {
        var tl = s.r(16, 26);
        leaf(s, pick(s, ctx.leaves), end[0], end[1], heading(pts, pts.length - 1), tl, tl * 0.33);
      } else {
        s.node(end, 1.3, 'a');
      }
      return;
    }

    s.node(end, depth >= 3 ? 2.2 : 1.6);
    if (depth >= 3 && s.chance(0.55)) {
      var feat = Math.floor(s.r(1, 9));
      var thr = s.r(0.05, 0.95).toFixed(2).replace('0.', '.');
      s.text([end[0] + 5, end[1] + 1.5], 'x' + feat + ' ≤ ' + thr, 4.2, { cls: 'f' });
    }
    if (depth === 2 && s.chance(0.18)) matrixFruit(s, end);
    if (depth === 1 && s.chance(0.2)) tendril(s, end, heading(pts, pts.length - 1) + (s.chance(0.5) ? 0.9 : -0.9), 9, s.chance(0.5) ? 1 : -1);

    var k = s.chance(ctx.triple) ? 3 : 2;
    var spread = s.r(0.32, 0.55);
    var h0 = heading(pts, pts.length - 1);
    for (var j = 0; j < k; j++) {
      var off = (j - (k - 1) / 2) * (2 / Math.max(1, k - 1)) * spread;
      grow(s, end[0], end[1], h0 + off + s.r(-0.08, 0.08), len * s.r(0.66, 0.8), depth - 1, ctx);
    }
  }

  // Faint computational-graph edges between nearby tips of the canopy.
  function linkTips(s, tips, maxDist, perTip) {
    tips.forEach(function (a, i) {
      var near = tips
        .map(function (b, j) { return { j: j, d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; })
        .filter(function (o) { return o.j > i && o.d < maxDist; })
        .sort(function (p, q) { return p.d - q.d; })
        .slice(0, perTip);
      near.forEach(function (o) { s.seg(a, tips[o.j], 'f d'); });
    });
  }

  // ---------------------------------------------------------------------------
  // Specimens

  // Home — Arbor decisionis: a branching decision tree rising from a density.
  function arbor(seed) {
    var s = new Sketch(420, 900, seed);
    var gy = 862;
    ground(s, gy, 90, 420, [215, 265], { spread: 38, height: 22 });
    var ctx = { depth: 6, wobble: 0.05, leafiness: 0.42, triple: 0.12, tips: [], leaves: ['hist', 'ascii', 'contour', 'hist'] };
    grow(s, 215, gy, -PI / 2 - 0.02, 132, 6, ctx);
    linkTips(s, ctx.tips, 34, 1);
    specimenLabel(s, [408, gy + 16], ['fig. 01 — arbor decisionis', 'n = 214 · depth = 6 · gini'], 'end');
    return s.svg('piece piece-main');
  }

  // Experiences — Scandens temporalis: one long climbing stem measured like
  // a time axis, with a leaf at each node.
  function scandens(seed) {
    var s = new Sketch(380, 900, seed);
    var gy = 866;
    ground(s, gy, 180, 380, [300], { spread: 30, height: 18, n: 50 });
    var pts = [];
    for (var y = gy; y >= 120; y -= 6) {
      var t = (gy - y) / (gy - 120);
      pts.push([300 + Math.sin(t * PI * 2.4) * 22 * (0.4 + t) - t * 30, y]);
    }
    axisStem(s, pts, { step: 6, labels: true });
    var marks = resample(pts, 92);
    var types = ['ascii', 'contour', 'hist'];
    marks.forEach(function (p, i) {
      if (i === 0) return;
      var idx = Math.round(p[1]) ;
      var h = heading(pts, Math.max(1, Math.min(pts.length - 2, Math.round((gy - idx) / 6))));
      var side = i % 2 ? 1 : -1;
      s.node(p, 2.2, i === marks.length - 1 ? 'a' : '');
      s.text([p[0] + side * -7, p[1] + 1.5], 't' + (i - 1), 4.4, { anchor: side > 0 ? 'end' : 'start', cls: 'f' });
      var L = s.r(44, 62);
      leaf(s, types[(i - 1) % 3], p[0], p[1], h + side * s.r(0.85, 1.05), L, L * 0.32);
      if (i % 3 === 2) tendril(s, p, h - side * 0.9, 11, side);
      if (i % 4 === 0) {
        var ctx = { depth: 2, wobble: 0.06, leafiness: 0.5, triple: 0, tips: [], leaves: ['hist', 'ascii'] };
        grow(s, p[0], p[1], h - side * 0.7, 26, 2, ctx);
      }
    });
    var top = pts[pts.length - 1];
    for (var r = 0; r < 7; r++) {
      var a = -PI / 2 + (r - 3) * 0.32;
      var q = [top[0] + Math.cos(a) * 14, top[1] + Math.sin(a) * 14];
      s.seg(top, q, 'f');
      s.dot(q, 1.4);
    }
    specimenLabel(s, [368, gy + 16], ['fig. 02 — scandens temporalis', 'Δt = 92 · nodes = ' + (marks.length - 1)], 'end');
    return s.svg('piece piece-main');
  }

  // Projects — Filix iterata: ferns grown by Barnsley's iterated function
  // system, drawn as the point cloud itself.
  function filix(seed) {
    var s = new Sketch(420, 900, seed);
    var gy = 862;
    ground(s, gy, 120, 420, [300, 180], { spread: 34, height: 20 });

    function fern(bx, by, scale, lean, count, size) {
      var x = 0, y = 0, c = Math.cos(lean), sn = Math.sin(lean);
      for (var i = 0; i < count; i++) {
        var r = s.rand(), nx, ny;
        if (r < 0.01) { nx = 0; ny = 0.16 * y; }
        else if (r < 0.86) { nx = 0.85 * x + 0.04 * y; ny = -0.04 * x + 0.85 * y + 1.6; }
        else if (r < 0.93) { nx = 0.2 * x - 0.26 * y; ny = 0.23 * x + 0.22 * y + 1.6; }
        else { nx = -0.15 * x + 0.28 * y; ny = 0.26 * x + 0.24 * y + 0.44; }
        x = nx; y = ny;
        if (i < 20) continue;
        var px = x * scale, py = -y * scale;
        s.dot([bx + px * c - py * sn, by + px * sn + py * c], size);
      }
    }
    fern(300, gy, 50, -0.12, 7000, 0.85);
    fern(178, gy, 23, 0.2, 1800, 0.75);

    // A single unfurling crozier beside them.
    var croz = curve(s, 232, gy, -PI / 2 - 0.05, 60, 0.02);
    axisStem(s, croz, { step: 5 });
    tendril(s, croz[croz.length - 1], -PI / 2 + 0.6, 14, -1);

    // Affine maps, written as the specimen's annotation.
    var lx = 210, ly = 300;
    s.text([lx, ly], 'f(x) = Ax + b', 5);
    ['p₁ .01   A = [0 0; 0 .16]', 'p₂ .85   A = [.85 .04; −.04 .85]', 'p₃ .07   A = [.20 −.26; .23 .22]', 'p₄ .07   A = [−.15 .28; .26 .24]']
      .forEach(function (line, i) { s.text([lx, ly + 8 + i * 6.5], line, 4, { cls: 'f' }); });
    specimenLabel(s, [408, gy + 16], ['fig. 03 — filix iterata', 'iterations = 8 800 · IFS'], 'end');
    return s.svg('piece piece-main');
  }

  // Contact — Taraxacum dispersum: a seed head wired as a two-layer network,
  // releasing seeds along a descending trajectory.
  function taraxacum(seed) {
    var s = new Sketch(380, 900, seed);
    var gy = 866;
    ground(s, gy, 170, 380, [276], { spread: 26, height: 16, n: 45 });
    // Quadratic Bézier stem from the ground up to the head.
    var stem = [];
    for (var q = 0; q <= 60; q++) {
      var u = q / 60, v = 1 - u;
      stem.push([v * v * 276 + 2 * v * u * 296 + u * u * 236, v * v * gy + 2 * v * u * 640 + u * u * 500]);
    }
    dotStem(s, stem, 1.1);
    var c = stem[stem.length - 1];
    var R = 62, inner = [], outer = [];
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * PI * 2 + 0.2;
      inner.push([c[0] + Math.cos(a) * R * 0.38, c[1] + Math.sin(a) * R * 0.38]);
    }
    var missing = function (a) { var d = Math.atan2(Math.sin(a + 0.75), Math.cos(a + 0.75)); return Math.abs(d) < 0.55; };
    for (var k = 0; k < 34; k++) {
      var ang = k * (2 * PI / PHI / PHI) ;
      ang = ((ang % (2 * PI)) + 2 * PI) % (2 * PI);
      if (missing(ang)) continue;
      var rr = R * s.r(0.92, 1.06);
      outer.push({ p: [c[0] + Math.cos(ang) * rr, c[1] + Math.sin(ang) * rr], a: ang });
    }
    inner.forEach(function (p) { s.seg(c, p, 'f'); s.node(p, 1.5); });
    outer.forEach(function (o) {
      var near = inner.slice().sort(function (p, q) {
        return Math.hypot(p[0] - o.p[0], p[1] - o.p[1]) - Math.hypot(q[0] - o.p[0], q[1] - o.p[1]);
      });
      s.seg(near[0], o.p, 'f');
      if (s.chance(0.4)) s.seg(near[1], o.p, 'f d');
      for (var j = -2; j <= 2; j++) {
        var fa = o.a + j * 0.22;
        s.seg(o.p, [o.p[0] + Math.cos(fa) * 7, o.p[1] + Math.sin(fa) * 7], 'f');
      }
      s.dot(o.p, 1.4);
    });
    s.node(c, 3, 'a');

    // Released seeds follow a descending, gradient-like trajectory.
    var traj = [];
    var p = [c[0] + 30, c[1] - 62];
    for (var t = 0; t < 22; t++) {
      traj.push(p.slice());
      p = [p[0] - 4.2 + Math.sin(t * 0.7) * 4, p[1] - 9 + Math.cos(t * 0.5) * 3];
    }
    resample(traj, 4).forEach(function (q) { s.dot(q, 0.7, 'f'); });
    [2, 7, 12, 17, 21].forEach(function (t, n) {
      var q = traj[t], up = -PI / 2 + s.r(-0.3, 0.3);
      s.seg(q, [q[0] - Math.cos(up) * 8, q[1] - Math.sin(up) * 8]);
      for (var j = -2; j <= 2; j++) {
        var fa = up + j * 0.24;
        s.seg(q, [q[0] + Math.cos(fa) * 6, q[1] + Math.sin(fa) * 6], 'f');
      }
      s.dot([q[0] - Math.cos(up) * 8, q[1] - Math.sin(up) * 8], 1.3, n === 4 ? 'a' : '');
      if (n === 1) s.text([q[0] + 6, q[1] + 6], '−∇L', 4.4, { cls: 'f' });
    });
    specimenLabel(s, [368, gy + 16], ['fig. 04 — taraxacum dispersum', 'layers = 2 · p(seed | wind)'], 'end');
    return s.svg('piece piece-main');
  }

  // Bottom-left companion on every page: grass as a histogram over samples,
  // with a seedling or two. Varies by seed.
  function herba(seed) {
    var s = new Sketch(200, 220, seed);
    var gy = 200;
    s.path([[8, gy], [200, gy]], 'f');
    var c1 = s.r(50, 90), c2 = s.r(120, 170), bins = 30, counts = [], max = 0;
    for (var i = 0; i < bins; i++) counts.push(0);
    for (var n = 0; n < 260; n++) {
      var c = s.chance(0.6) ? c1 : c2;
      var v = c + (s.rand() + s.rand() + s.rand() - 1.5) * 46;
      var b = Math.floor((v - 10) / 6);
      if (b >= 0 && b < bins) { counts[b]++; max = Math.max(max, counts[b]); }
    }
    counts.forEach(function (cnt, i) {
      var x = 13 + i * 6, hgt = (cnt / max) * 58 + s.r(-3, 3);
      if (hgt < 2) return;
      var lean = s.r(-0.12, 0.12);
      var top = [x + Math.sin(lean) * hgt, gy - Math.cos(lean) * hgt];
      s.seg([x, gy], top, i % 3 ? 'f' : '');
      if (s.chance(0.25)) s.dot(top, 1.2);
    });
    var sx = s.r(60, 150);
    var sprout = curve(s, sx, gy, -PI / 2 + s.r(-0.15, 0.15), s.r(70, 95), 0.05);
    dotStem(s, sprout, 1);
    var tip = sprout[sprout.length - 1];
    leaf(s, 'ascii', tip[0], tip[1], heading(sprout, sprout.length - 1) - 0.7, 22, 7);
    leaf(s, 'hist', tip[0], tip[1], heading(sprout, sprout.length - 1) + 0.7, 18, 6);
    s.text([12, gy + 12], '∫ p(x) dx = 1', 4.4, { cls: 'f' });
    return s.svg('piece piece-ground');
  }

  // ---------------------------------------------------------------------------
  // Scenes per page. Drawn lazily the first time a page is shown, then kept.
  var SCENES = {
    home: function () { return arbor(11) + herba(101); },
    experiences: function () { return scandens(23) + herba(202); },
    projects: function () { return filix(37) + herba(303); },
    contact: function () { return taraxacum(41) + herba(404); }
  };

  var layer = document.getElementById('art');
  var built = {};

  function show(page) {
    if (!layer || !SCENES[page]) return;
    if (!built[page]) {
      var el = document.createElement('div');
      el.className = 'art-scene';
      el.dataset.scene = page;
      el.innerHTML = SCENES[page]();
      layer.appendChild(el);
      built[page] = el;
      void el.offsetWidth; // let the first fade-in transition run
    }
    Object.keys(built).forEach(function (id) {
      built[id].classList.toggle('is-active', id === page);
    });
  }

  window.Art = { show: show };
})();
