/*
 * Background artwork — "computational naturalism", houseplant edition.
 *
 * Each page shows a potted houseplant fused with one recognisable piece of
 * data-science / machine-learning imagery:
 *
 *   home         Monstera climbing a moss pole drawn as a chart's y-axis,
 *                planted in a pot banded with a bar chart.
 *   experiences  Pothos vine climbing a chart grid as a training curve
 *                (leaves at each data point), a dashed validation curve beside it.
 *   projects     Snake plant whose leaves are histogram bars under a fitted
 *                bell curve; the pot carries a scatter plot + regression line.
 *   contact      Pilea whose round leaves are the output nodes of a neural
 *                network wired to hidden nodes along the stem; the pot
 *                carries a confusion matrix.
 *   every page   A small cactus in the bottom-left corner, its pot marked
 *                with a small chart.
 *
 * No text or numbers. Drawn as static SVG from fixed seeds; colour comes from
 * CSS (currentColor / --art tokens) so it follows the theme.
 * Purely decorative: aria-hidden, ignores the pointer.
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var PI = Math.PI;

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
  // Open strokes are batched per class into single <path>s.
  function Sketch(w, h, seed) {
    this.w = w;
    this.h = h;
    this.rand = rng(seed);
    this.strokes = {};
    this.shapes = [];
  }

  Sketch.prototype.r = function (a, b) { return a + (b - a) * this.rand(); };

  function d(pts, closed) {
    return 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join('L') + (closed ? 'Z' : '');
  }

  // Open polyline (batched).
  Sketch.prototype.line = function (pts, cls) {
    cls = cls || '';
    this.strokes[cls] = (this.strokes[cls] || '') + d(pts);
  };

  // Closed shape; its class decides the fill (see styles.css).
  Sketch.prototype.shape = function (pts, cls) {
    this.shapes.push('<path class="' + (cls || '') + '" d="' + d(pts, true) + '"/>');
  };

  Sketch.prototype.circle = function (p, r, cls) {
    this.shapes.push('<circle class="' + (cls || '') + '" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + f(r) + '"/>');
  };

  Sketch.prototype.svg = function (cls) {
    var out = [];
    for (var k in this.strokes) out.push('<path' + (k ? ' class="' + k + '"' : '') + ' d="' + this.strokes[k] + '"/>');
    return '<svg class="' + cls + '" viewBox="0 0 ' + this.w + ' ' + this.h + '" preserveAspectRatio="xMaxYMax meet" focusable="false">' +
      this.shapes.join('') + out.join('') + '</svg>';
  };

  // ---------------------------------------------------------------------------
  // Geometry helpers

  // Local frame: t runs along `ang`, u perpendicular to it.
  function frame(p, ang) {
    var c = Math.cos(ang), s = Math.sin(ang);
    return function (t, u) { return [p[0] + c * t - s * u, p[1] + s * t + c * u]; };
  }

  function quad(a, c, b, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, v = 1 - t;
      pts.push([v * v * a[0] + 2 * v * t * c[0] + t * t * b[0], v * v * a[1] + 2 * v * t * c[1] + t * t * b[1]]);
    }
    return pts;
  }

  function ellipse(c, rx, ry, n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * 2 * PI;
      pts.push([c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry]);
    }
    return pts;
  }

  function gauss(x, mu, sd) { var z = (x - mu) / sd; return Math.exp(-0.5 * z * z); }

  // ---------------------------------------------------------------------------
  // Pots

  // Tapered pot with a rim. Returns geometry so callers can decorate the body.
  function pot(s, cx, top, topW, botW, h) {
    var rimH = Math.min(16, h * 0.16);
    var rw = topW / 2 + 5;
    s.shape([[cx - rw, top], [cx + rw, top], [cx + rw, top + rimH], [cx - rw, top + rimH]], 'pot');
    var y0 = top + rimH, y1 = top + h;
    s.shape([[cx - topW / 2, y0], [cx + topW / 2, y0], [cx + botW / 2, y1], [cx - botW / 2, y1]], 'pot');
    // saucer + floor line
    s.line([[cx - botW / 2 - 10, y1 + 4], [cx + botW / 2 + 10, y1 + 4]]);
    s.line([[cx - botW / 2 - 40, y1 + 9], [cx + botW / 2 + 40, y1 + 9]], 'f');
    return {
      cx: cx, top: top, soil: top + 3, y0: y0, y1: y1,
      halfAt: function (y) { var t = (y - y0) / (y1 - y0); return topW / 2 + (botW - topW) / 2 * t; }
    };
  }

  // Soil: a scattering of small points just inside the rim.
  function soil(s, P, w, n) {
    for (var i = 0; i < n; i++) {
      s.circle([P.cx + s.r(-w, w), P.soil + s.r(-2, 2)], s.r(0.6, 1.2), 'dot');
    }
  }

  // Pot decorations — each a small, recognisable chart.
  function potBars(s, P, n) {
    var y1 = P.y1 - 10, hmax = (P.y1 - P.y0) - 20;
    var half = P.halfAt(y1) - 10, bw = (2 * half) / n;
    s.line([[P.cx - half, y1], [P.cx + half, y1]]);
    for (var i = 0; i < n; i++) {
      var h = hmax * (0.3 + 0.7 * gauss(i, n * 0.62, n * 0.3)) * s.r(0.85, 1);
      var x = P.cx - half + i * bw + bw * 0.18;
      s.shape([[x, y1], [x, y1 - h], [x + bw * 0.64, y1 - h], [x + bw * 0.64, y1]], 'bar');
    }
  }

  function potScatter(s, P) {
    var y1 = P.y1 - 10, y0 = P.y0 + 8, half = P.halfAt(y1) - 10;
    var x0 = P.cx - half, x1 = P.cx + half;
    s.line([[x0, y0], [x0, y1], [x1, y1]]); // axes
    var n = Math.round(half / 3);
    for (var i = 0; i < n; i++) {
      var t = s.rand(), x = x0 + 5 + t * (x1 - x0 - 10);
      var y = y1 - 5 - t * (y1 - y0 - 10) + s.r(-0.12, 0.12) * (y1 - y0);
      s.circle([x, y], half > 30 ? 1.5 : 1, 'dot');
    }
    s.line([[x0 + 3, y1 - 3], [x1 - 3, y0 + 4]], 'accent'); // regression line
  }

  function potMatrix(s, P, k) {
    var size = Math.min(P.y1 - P.y0 - 14, 2 * P.halfAt(P.y1) - 24);
    var cell = size / k, x0 = P.cx - size / 2, y0 = P.y0 + (P.y1 - P.y0 - size) / 2;
    for (var i = 0; i < k; i++) {
      for (var j = 0; j < k; j++) {
        var strength = i === j ? 0.55 + s.r(0, 0.3) : s.r(0.04, 0.18);
        var x = x0 + j * cell, y = y0 + i * cell;
        s.shapes.push('<rect class="cell" x="' + f(x + 0.6) + '" y="' + f(y + 0.6) + '" width="' + f(cell - 1.2) + '" height="' + f(cell - 1.2) + '" fill-opacity="' + strength.toFixed(2) + '"/>');
      }
    }
  }

  function potCurve(s, P) {
    var y1 = P.y1 - 9, half = P.halfAt(y1) - 8, hgt = (P.y1 - P.y0) - 18;
    var pts = [];
    for (var i = 0; i <= 30; i++) {
      var x = -half + (2 * half) * i / 30;
      pts.push([P.cx + x, y1 - hgt * gauss(x, 0, half * 0.36)]);
    }
    s.line([[P.cx - half, y1], [P.cx + half, y1]]);
    s.line(pts, 'accent');
  }

  // ---------------------------------------------------------------------------
  // Leaves

  // Monstera: heart-based leaf with fenestration slits cut into the margin,
  // small holes near the midrib, and side veins.
  function monsteraLeaf(s, base, ang, L, W, slits) {
    var P = frame(base, ang);
    var hw = function (t) {
      var x = (t - 0.42) / 0.58;
      return x >= 1 || x <= -1 ? 0 : W * Math.pow(1 - x * x, 0.62);
    };
    var cuts = [];
    for (var k = 0; k < slits; k++) cuts.push(0.16 + (0.7 * k) / slits + s.r(-0.02, 0.02));

    function side(sign) {
      var pts = [], t = -0.13, next = 0;
      while (t <= 1) {
        if (next < cuts.length && t >= cuts[next]) {
          var c = cuts[next++], depth = s.r(0.45, 0.6);
          pts.push(P(c * L, sign * hw(c)));
          pts.push(P((c + 0.05) * L, sign * hw(c) * depth));
          pts.push(P((c + 0.065) * L, sign * hw(c) * (depth + 0.05)));
          pts.push(P((c + 0.04) * L, sign * hw(c + 0.04)));
          t = c + 0.065;
          continue;
        }
        pts.push(P(t * L, sign * hw(t)));
        t += 0.025;
      }
      return pts;
    }

    var right = side(1), left = side(-1).reverse();
    s.shape([P(0.02 * L, 0)].concat(right, [P(L, 0)], left), 'leaf');
    s.line([P(0, 0), P(0.97 * L, 0)]); // midrib
    cuts.forEach(function (c) {
      [-1, 1].forEach(function (sign) {
        s.line([P((c - 0.03) * L, 0), P((c + 0.0) * L, sign * hw(c) * 0.4)], 'f');
        if (c > 0.25 && c < 0.8) {
          s.shape(ellipse(P((c + 0.02) * L, sign * hw(c) * 0.24), W * 0.045, W * 0.03, 10), 'hole');
        }
      });
    });
  }

  // Heart-shaped leaf (pothos): cordate base, pointed tip, curved veins.
  function heartLeaf(s, base, ang, L, W) {
    var P = frame(base, ang);
    var hw = function (t) {
      var x = (t - 0.36) / 0.64;
      return x >= 1 || x <= -1 ? 0 : W * Math.pow(1 - x * x, 0.75) * (1 - 0.35 * Math.max(0, t - 0.5));
    };
    var right = [], left = [];
    for (var t = -0.12; t <= 1.0001; t += 0.04) {
      right.push(P(t * L, hw(t)));
      left.unshift(P(t * L, -hw(t)));
    }
    s.shape([P(0.03 * L, 0)].concat(right, [P(L, 0)], left), 'leaf');
    s.line([P(0, 0), P(0.92 * L, 0)]);
    [-1, 1].forEach(function (sign) {
      s.line([P(0.05 * L, 0), P(0.3 * L, sign * W * 0.5), P(0.62 * L, sign * W * 0.42)], 'f');
    });
  }

  // Snake-plant leaf as a histogram bar: tall, flat-sided, pointed tip,
  // with the plant's horizontal banding.
  function swordLeaf(s, x, base, w, h, lean) {
    var tip = [x + w / 2 + lean, base - h];
    var shoulder = base - h + w * 0.9;
    s.shape([[x, base], [x + lean * 0.8, shoulder], tip, [x + w + lean * 0.8, shoulder], [x + w, base]], 'leaf');
    for (var y = base - 10; y > shoulder + 4; y -= 11) {
      var xo = lean * 0.8 * (base - y) / (base - shoulder), wave = s.r(-2, 2);
      s.line([[x + xo + 2, y + wave], [x + xo + w * 0.5, y - 2 + wave], [x + xo + w - 2, y + wave]], 'f');
    }
  }

  // Pilea leaf: round coin leaf with a peltate centre and radiating veins.
  function coinLeaf(s, c, r) {
    s.shape(ellipse(c, r, r * 0.92, 28), 'leaf');
    for (var i = 0; i < 7; i++) {
      var a = (i / 7) * 2 * PI + 0.3;
      s.line([c, [c[0] + Math.cos(a) * r * 0.82, c[1] + Math.sin(a) * r * 0.76]], 'f');
    }
    s.circle(c, 1.8, 'node');
  }

  // ---------------------------------------------------------------------------
  // Scenes

  // Home — Monstera climbing a y-axis moss pole; bar-chart pot.
  function monstera(seed) {
    var s = new Sketch(420, 900, seed);
    var P = pot(s, 235, 742, 140, 108, 118);
    potBars(s, P, 9);

    // Moss pole = y-axis: ticks and an arrowhead.
    var px = 236, pTop = 268;
    s.line([[px, P.soil], [px, pTop]]);
    s.line([[px - 5, pTop + 8], [px, pTop], [px + 5, pTop + 8]]);
    for (var y = P.soil - 22, i = 0; y > pTop + 20; y -= 22, i++) {
      s.line([[px - (i % 4 === 3 ? 8 : 4), y], [px, y]]);
    }

    // Petioles from the soil and the pole out to each leaf.
    var leaves = [
      { b: [150, 590], a: PI - 0.55, L: 130, W: 54, n: 5, from: [228, P.soil], c: [190, 690] },
      { b: [300, 560], a: 0.15, L: 112, W: 47, n: 4, from: [244, P.soil], c: [292, 660] },
      { b: [180, 455], a: PI + 0.35, L: 112, W: 46, n: 4, from: [px, 560], c: [205, 500] },
      { b: [290, 405], a: -0.45, L: 100, W: 42, n: 4, from: [px, 470], c: [272, 445] },
      { b: [218, 336], a: -PI / 2 - 0.95, L: 58, W: 24, n: 2, from: [px, 392], c: [222, 366] }
    ];
    leaves.forEach(function (l) {
      s.line(quad(l.from, l.c, l.b, 16));
      monsteraLeaf(s, l.b, l.a, l.L, l.W, l.n);
    });
    // Aerial roots holding the pole.
    s.line(quad([px, 560], [px - 10, 590], [px - 3, 620], 8), 'f');
    s.line(quad([px, 470], [px + 10, 500], [px + 2, 528], 8), 'f');
    soil(s, P, 58, 22);
    return s.svg('piece piece-main');
  }

  // Experiences — Pothos climbing a chart grid as a training curve.
  function pothos(seed) {
    var s = new Sketch(400, 900, seed);
    var P = pot(s, 176, 770, 104, 80, 96);
    potCurve(s, P);

    // Chart: axes with ticks and a faint grid (the trellis).
    var x0 = 140, x1 = 392, y0 = 735, y1 = 300;
    s.line([[x0, y1], [x0, y0], [x1, y0]]);
    for (var gx = x0 + 42; gx <= x1; gx += 42) {
      s.line([[gx, y0], [gx, y0 + 4]]);
      s.line([[gx, y0], [gx, y1]], 'f d');
    }
    for (var gy = y0 - 48; gy >= y1; gy -= 48) {
      s.line([[x0 - 4, gy], [x0, gy]]);
      s.line([[x0, gy], [x1, gy]], 'f d');
    }

    // Training curve (the vine) and validation curve (dashed).
    var n = 11, train = [], val = [];
    for (var i = 0; i < n; i++) {
      var x = x0 + 8 + (i / (n - 1)) * (x1 - x0 - 16);
      var acc = 1 - Math.exp(-i / 2.6);
      train.push([x, y0 - 30 - acc * 360 + (i ? s.r(-9, 9) : 0)]);
      val.push([x, y0 - 30 - acc * 315 + (i ? s.r(-12, 12) : 0)]);
    }
    s.line(quad([P.cx - 6, P.soil], [x0 - 10, y0 - 10], train[0], 10));
    s.line(train);
    s.line(val, 'd');
    val.forEach(function (p) { s.circle(p, 1.3, 'dot'); });

    // Leaves alternate above and below the curve, perpendicular to it.
    train.forEach(function (p, k) {
      var q = train[Math.min(n - 1, k + 1)], o = train[Math.max(0, k - 1)];
      var heading = Math.atan2(q[1] - o[1], q[0] - o[0]);
      var side = k % 2 ? 1 : -1;
      var L = s.r(24, 30);
      heartLeaf(s, p, heading + side * s.r(1.2, 1.45), L, L * 0.42);
      s.circle(p, 2.3, 'node');
    });
    // A runner trailing past the last point.
    var last = train[n - 1];
    var end = [last[0] - 4, last[1] + 120];
    s.line(quad(last, [last[0] + 8, last[1] + 60], end, 10));
    heartLeaf(s, end, PI / 2 + 0.3, 26, 11);
    soil(s, P, 42, 14);
    return s.svg('piece piece-main');
  }

  // Projects — Snake plant whose leaves are histogram bars under a bell curve.
  function snakePlant(seed) {
    var s = new Sketch(420, 900, seed);
    var P = pot(s, 250, 742, 172, 136, 120);
    potScatter(s, P);

    var n = 9, bw = 17, gap = 2.5, hmax = 400;
    var start = P.cx - (n * bw + (n - 1) * gap) / 2;
    var mu = (n - 1) / 2, sd = 2.1;
    for (var i = 0; i < n; i++) {
      var h = hmax * gauss(i, mu, sd) * s.r(0.9, 1.04) + 40;
      var lean = (i - mu) * 2.2;
      swordLeaf(s, start + i * (bw + gap), P.soil, bw, h, lean);
    }
    // Fitted normal curve over the bars.
    var curve = [];
    for (var k = 0; k <= 60; k++) {
      var xi = -1.2 + (n + 0.4) * k / 60;
      curve.push([start + xi * (bw + gap) + bw / 2 + (xi - mu) * 2.2, P.soil - 40 - hmax * 1.05 * gauss(xi, mu, sd) - 18]);
    }
    s.line(curve, 'accent');
    soil(s, P, 78, 26);
    return s.svg('piece piece-main');
  }

  // Contact — Pilea as a neural network: hidden nodes along the stem,
  // round leaves as the output layer, roots as the inputs.
  function pilea(seed) {
    var s = new Sketch(400, 900, seed);
    var P = pot(s, 236, 772, 118, 94, 100);
    potMatrix(s, P, 3);

    var hidden = [];
    for (var i = 0; i < 5; i++) hidden.push([236 + Math.sin(i * 1.3) * 3, P.soil - 40 - i * 52]);
    s.line([[236, P.soil]].concat(hidden));

    var cx = 236, cy = 540, leaves = [];
    for (var k = 0; k < 9; k++) {
      var a = PI + 0.12 + (k / 8) * (PI - 0.24);
      leaves.push({ c: [cx + Math.cos(a) * 130 * s.r(0.94, 1.04), cy + Math.sin(a) * 175 * s.r(0.92, 1.02)], r: s.r(15, 21) });
    }

    // Which hidden node each leaf's petiole grows from: nearest by height.
    leaves.forEach(function (l) {
      var best = 0;
      hidden.forEach(function (h, j) { if (Math.abs(h[1] - l.c[1] - 30) < Math.abs(hidden[best][1] - l.c[1] - 30)) best = j; });
      l.own = best;
    });
    // Dense-layer connections (faint), then the real petioles.
    leaves.forEach(function (l) {
      hidden.forEach(function (h, j) { if (j !== l.own) s.line([h, l.c], 'f'); });
    });
    leaves.forEach(function (l) {
      var h = hidden[l.own];
      s.line(quad(h, [(h[0] + l.c[0]) / 2, Math.min(h[1], l.c[1]) - 16], l.c, 12));
      coinLeaf(s, l.c, l.r);
    });
    hidden.forEach(function (h) { s.circle(h, 3.2, 'node'); });

    // Input layer: three nodes in the soil, wired to the first hidden node.
    [-34, 0, 34].forEach(function (dx) {
      var p = [236 + dx, P.soil + 9];
      s.line([p, hidden[0]], 'f');
      s.circle(p, 2.6, 'node');
    });
    soil(s, P, 50, 16);
    return s.svg('piece piece-main');
  }

  // Bottom-left companion: a small cactus; the pot's chart varies per page.
  function cactus(seed, mark) {
    var s = new Sketch(200, 240, seed);
    var P = pot(s, 96, 168, 64, 50, 56);
    if (mark === 'bars') potBars(s, P, 5);
    else if (mark === 'curve') potCurve(s, P);
    else if (mark === 'scatter') potScatter(s, P);
    else potMatrix(s, P, 2);

    function column(x, yb, w, h) {
      var pts = [[x - w / 2, yb]];
      for (var i = 0; i <= 12; i++) {
        var a = PI + (i / 12) * PI;
        pts.push([x + Math.cos(a) * w / 2, yb - h + w / 2 + Math.sin(a) * w / 2]);
      }
      pts.push([x + w / 2, yb]);
      s.shape(pts, 'leaf');
      [-0.22, 0.22].forEach(function (o) { s.line([[x + o * w, yb], [x + o * w, yb - h + w * 0.5]], 'f'); });
      for (var y = yb - 8; y > yb - h + w * 0.4; y -= 9) {
        [-0.5, 0, 0.5].forEach(function (o) {
          var p = [x + o * w * 0.9, y + (o ? 4 : 0)];
          s.line([[p[0] - 1.4, p[1] - 1.4], [p[0] + 1.4, p[1] + 1.4]], 'f');
          s.line([[p[0] - 1.4, p[1] + 1.4], [p[0] + 1.4, p[1] - 1.4]], 'f');
        });
      }
    }
    column(96, P.soil, 26, 104);
    s.line([[84, P.soil - 52], [66, P.soil - 54], [62, P.soil - 64]]);
    column(62, P.soil - 64, 15, 36);
    s.line([[108, P.soil - 66], [126, P.soil - 70]]);
    column(126, P.soil - 70, 14, 30);
    return s.svg('piece piece-ground');
  }

  // ---------------------------------------------------------------------------
  var SCENES = {
    home: function () { return monstera(11) + cactus(101, 'curve'); },
    experiences: function () { return pothos(23) + cactus(202, 'bars'); },
    projects: function () { return snakePlant(37) + cactus(303, 'matrix'); },
    contact: function () { return pilea(41) + cactus(404, 'scatter'); }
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
      void el.offsetWidth; // let the first fade-in run
    }
    Object.keys(built).forEach(function (id) {
      built[id].classList.toggle('is-active', id === page);
    });
  }

  window.Art = { show: show };
})();
