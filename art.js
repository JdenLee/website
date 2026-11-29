/*
 * Background artwork — a computational Alpine landscape.
 *
 * A memory of standing above a Swiss Alpine valley, reconstructed from the
 * marks of a data notebook. The same small vocabulary is used everywhere:
 *
 *   sky        clouds are mixture-of-Gaussians density curves over a short
 *              dashed baseline, filled with samples drawn under the curve
 *   far range  a faded line graph (snowy peaks) with sparse data markers;
 *              snow is a sprinkling of ASCII / points under the ridge
 *   valley     two steep walls meeting in a V: line-graph ridges, rocky
 *              slopes as hanging elevation bars, dashed contour lines
 *   near hills nested contour lines and a scatter of points (forest)
 *   meadow     a plotted curve with a rug of small vertical bars (grass)
 *   figure     a tiny person on the right-hand knoll, made of a few marks
 *
 * Animation animates the data, not the picture: ridge values fluctuate a
 * pixel or two, bars change height, contour levels drift, cloud
 * distributions shift, snow marks slowly appear and disappear. The
 * silhouette never changes. Signals are slow sines with incommensurate
 * frequencies, so nothing visibly loops.
 *
 * One <canvas> covers the viewport; the landscape is drawn in viewport
 * coordinates, its layers run past the edges, and a soft horizontal mask
 * thins it behind the content column. ~24fps, paused when the tab is
 * hidden, a single still frame under prefers-reduced-motion. Colours come
 * from the --land-* CSS tokens (per theme).
 *
 * Tuning: composition lives in LAND (control points in viewport fractions),
 * marks in the draw functions, colours/opacity in styles.css.
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var PI = Math.PI, TAU = PI * 2;

  // ---------------------------------------------------------------------------
  // Noise & helpers

  function hash(n, s) { var x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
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
  // Cosine interpolation through hand-placed control points [x, y] (fractions).
  function profile(cps, x) {
    for (var i = 0; i < cps.length - 1; i++) {
      var a = cps[i], b = cps[i + 1];
      if (x <= b[0]) {
        var f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), u = (1 - Math.cos(f * PI)) / 2;
        return a[1] + (b[1] - a[1]) * u;
      }
    }
    return cps[cps.length - 1][1];
  }
  // A slow, never-quite-repeating wobble for vertex i.
  function wob(i, s, t) {
    var f = 0.12 + 0.25 * hash(i, s + 3), p = hash(i, s + 5) * TAU;
    return Math.sin(t * f + p) * (0.65 + 0.35 * Math.sin(t * f * 0.37 + p * 2.1));
  }

  // ---------------------------------------------------------------------------
  // Composition. x, y are fractions of the viewport. Hand-placed control points
  // carry the character of the place; noise only adds rock and irregularity.

  var LAND = {
    far: {
      seed: 11, rough: 0.016, freq: 9, spacing: 7,
      cps: [[-0.05, 0.50], [0.08, 0.45], [0.17, 0.48], [0.27, 0.41], [0.34, 0.44], [0.43, 0.355],
            [0.5, 0.40], [0.57, 0.375], [0.64, 0.43], [0.72, 0.39], [0.81, 0.445], [0.9, 0.40], [1.05, 0.46]]
    },
    left: {
      seed: 23, rough: 0.022, freq: 14, spacing: 6, rocky: true,
      cps: [[-0.05, 0.2], [0.03, 0.24], [0.07, 0.22], [0.13, 0.31], [0.19, 0.34], [0.25, 0.45],
            [0.32, 0.52], [0.39, 0.64], [0.45, 0.74], [0.53, 0.86]]
    },
    right: {
      seed: 37, rough: 0.024, freq: 13, spacing: 6, rocky: true,
      cps: [[0.47, 0.88], [0.54, 0.77], [0.6, 0.66], [0.66, 0.56], [0.71, 0.43], [0.76, 0.36],
            [0.81, 0.3], [0.85, 0.24], [0.89, 0.27], [0.94, 0.19], [1.05, 0.23]]
    },
    nearLeft: {
      seed: 41, rough: 0.01, freq: 6, spacing: 8,
      cps: [[-0.05, 0.66], [0.06, 0.63], [0.15, 0.69], [0.26, 0.76], [0.36, 0.86], [0.44, 0.95]]
    },
    nearRight: {
      seed: 43, rough: 0.01, freq: 6, spacing: 8,
      cps: [[0.58, 0.96], [0.66, 0.86], [0.74, 0.79], [0.83, 0.75], [0.92, 0.73], [1.05, 0.76]]
    },
    meadow: {
      seed: 53, rough: 0.006, freq: 5, spacing: 5,
      cps: [[-0.05, 0.965], [0.2, 0.95], [0.42, 0.975], [0.62, 0.955], [0.76, 0.915], [0.86, 0.885],
            [0.92, 0.895], [1.05, 0.91]]
    }
  };

  var CLOUDS = [
    { x: 0.13, y: 0.19, w: 1.0, seed: 61 },
    { x: 0.79, y: 0.1, w: 1.25, seed: 67 },
    { x: 0.95, y: 0.36, w: 0.7, seed: 71 }
  ];
  var FIGURE_X = 0.872;

  // ---------------------------------------------------------------------------
  // Geometry built on resize

  var W = 0, H = 0, ridges = {}, clouds = [];

  function buildRidge(def) {
    var x0 = def.cps[0][0] * W, x1 = def.cps[def.cps.length - 1][0] * W;
    var v = [], i = 0;
    for (var x = x0; x <= x1; i++) {
      var xn = x / W;
      var y = profile(def.cps, xn) + def.rough * fbm(xn * def.freq, def.seed, 5);
      if (def.rocky) y -= def.rough * 0.8 * (1 - Math.abs(2 * vnoise(xn * def.freq * 2.7, def.seed + 9) - 1));
      v.push({ x: x, y: y * H, i: i });
      x += def.spacing * (0.55 + 0.9 * hash(i, def.seed));
    }
    return { def: def, v: v };
  }

  function buildSnow(r, n, snowline, depth, s) {
    var marks = [], tries = 0;
    while (marks.length < n && tries++ < n * 20) {
      var k = Math.floor(hash(tries, s) * r.v.length), vx = r.v[k];
      if (vx.y > snowline * H) continue;
      var u = hash(tries, s + 1);
      marks.push({
        k: k, dx: (hash(tries, s + 2) - 0.5) * 6, d: depth * H * u * u + 2,
        ch: ['.', '.', ':', '·', '\'', '*', '^'][Math.floor(hash(tries, s + 3) * 7)],
        f: 0.03 + 0.05 * hash(tries, s + 4), p: hash(tries, s + 5) * TAU
      });
    }
    return marks;
  }

  function build() {
    Object.keys(LAND).forEach(function (k) { ridges[k] = buildRidge(LAND[k]); });
    ridges.far.snow = buildSnow(ridges.far, Math.round(W / 6), 0.6, 0.06, 101);
    ridges.left.snow = buildSnow(ridges.left, Math.round(W / 22), 0.33, 0.05, 103);
    ridges.right.snow = buildSnow(ridges.right, Math.round(W / 22), 0.31, 0.05, 107);
    clouds = CLOUDS.map(function (c) {
      var comps = [];
      for (var j = 0; j < 4; j++) {
        comps.push({ mu: (hash(j, c.seed) - 0.5) * 120 * c.w, sd: (18 + 20 * hash(j, c.seed + 1)) * c.w, w: 0.5 + 0.5 * hash(j, c.seed + 2) });
      }
      var pts = [];
      for (var q = 0; q < 70 * c.w; q++) pts.push({ c: Math.floor(hash(q, c.seed + 3) * 4), u: hash(q, c.seed + 4), g: (hash(q, c.seed + 5) + hash(q, c.seed + 6) + hash(q, c.seed + 7) - 1.5) * 1.4 });
      return { cx: c.x, cy: c.y, w: c.w, seed: c.seed, comps: comps, pts: pts };
    });
  }

  // ---------------------------------------------------------------------------
  // Drawing

  var ctx, col = {}, dark = true, reduced = false;

  function yAt(r, k, t) { var v = r.v[k]; return v.y + 1.3 * wob(v.i, r.def.seed, t); }

  function strokePath(pts, color, a, w, dash) {
    if (pts.length < 2) return;
    ctx.globalAlpha = a;
    ctx.strokeStyle = color;
    ctx.lineWidth = w * col.weight;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    if (dash) ctx.setLineDash([]);
  }

  // Erase whatever lies behind a layer (depth). Erasing rather than painting
  // the background colour keeps the canvas transparent, so no seams or bands.
  function occlude(pts) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], H + 10);
    pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.lineTo(pts[pts.length - 1][0], H + 10);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function ridgePts(r, t) { return r.v.map(function (v, k) { return [v.x, yAt(r, k, t)]; }); }

  // Line graph: the ridge, with hollow markers on an irregular subset of vertices.
  function lineGraph(r, pts, color, a, w, markEvery) {
    strokePath(pts, color, a, w);
    if (!dark) strokePath(pts.map(function (p) { return [p[0] + 0.7, p[1] - 0.5]; }), color, a * 0.3, w * 0.7); // pencil
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8 * col.weight;
    ctx.beginPath();
    r.v.forEach(function (v, k) {
      if (hash(v.i, r.def.seed + 13) < markEvery) {
        ctx.moveTo(pts[k][0] + 1.6, pts[k][1]);
        ctx.arc(pts[k][0], pts[k][1], 1.6, 0, TAU);
      }
    });
    ctx.stroke();
  }

  // Snow: ASCII on the dark "notebook", fine points on the light "paper".
  function snow(r, t, a) {
    if (!r.snow) return;
    ctx.fillStyle = col.snow;
    ctx.font = '9px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    r.snow.forEach(function (m) {
      var vis = smooth(0.55 + 1.3 * Math.sin(t * m.f + m.p)); // some marks come and go
      if (vis < 0.03) return;
      var x = r.v[m.k].x + m.dx, y = yAt(r, m.k, t) + m.d;
      ctx.globalAlpha = a * vis * (1 - 0.5 * m.d / (0.06 * H + 2));
      if (dark) ctx.fillText(m.ch, x, y + 3);
      else { ctx.beginPath(); ctx.arc(x, y, m.ch === '*' || m.ch === '^' ? 1.1 : 0.7, 0, TAU); ctx.fill(); }
    });
  }

  // Rocky slope: elevation bars hanging from the ridge; lengths are data.
  function elevationBars(r, pts, t, color, a) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8 * col.weight;
    ctx.beginPath();
    r.v.forEach(function (v, k) {
      if (k % 2) return;
      var base = 0.012 + 0.07 * Math.pow(vnoise(v.x / W * 22, r.def.seed + 21), 1.6);
      var len = H * base * (1 + 0.18 * wob(v.i, r.def.seed + 31, t));
      var gap = 3 + 3 * hash(v.i, r.def.seed + 33);
      ctx.moveTo(pts[k][0], pts[k][1] + gap);
      ctx.lineTo(pts[k][0], pts[k][1] + gap + len);
    });
    ctx.stroke();
  }

  // Contour lines: smoothed copies of the ridge at drifting levels below it.
  function contours(r, pts, t, color, a, levels, gap) {
    for (var c = 1; c <= levels; c++) {
      var off = gap * H * c + 4 * Math.sin(t * (0.05 + 0.02 * c) + c * 1.7);
      var line = [];
      for (var k = 0; k < pts.length; k += 3) {
        var k2 = Math.min(pts.length - 1, k + 3);
        line.push([pts[k][0], (pts[k][1] + pts[k2][1]) / 2 + off + 3 * Math.sin(k * 0.21 + c)]);
      }
      strokePath(line, color, a * (1 - c / (levels + 1.5)), 0.8, [2.5, 3.5]);
    }
  }

  // Forest on the near hills: a scatter of points under the ridge.
  function scatter(r, pts, t, color, a, n, depth) {
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var q = 0; q < n; q++) {
      var k = Math.floor(hash(q, r.def.seed + 41) * pts.length);
      var u = hash(q, r.def.seed + 43);
      var x = pts[k][0] + (hash(q, r.def.seed + 45) - 0.5) * 10 + 1.2 * Math.sin(t * 0.07 + q);
      var y = pts[k][1] + 6 + depth * H * u * u;
      ctx.moveTo(x + 1, y);
      ctx.arc(x, y, 0.9 + 0.5 * hash(q, r.def.seed + 47), 0, TAU);
    }
    ctx.fill();
  }

  // Meadow: plotted curve plus a rug of small vertical bars (grass), a few flowers.
  function meadow(r, pts, t) {
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = col.meadow;
    ctx.lineWidth = 0.8 * col.weight;
    ctx.beginPath();
    r.v.forEach(function (v, k) {
      var h = 2 + 9 * Math.pow(vnoise(v.x / W * 30, 77), 2) * (1 + 0.3 * wob(v.i, 79, t));
      ctx.moveTo(pts[k][0], pts[k][1] - 1.5);
      ctx.lineTo(pts[k][0] + 0.6 * Math.sin(v.i), pts[k][1] - 1.5 - h);
    });
    ctx.stroke();
    strokePath(pts, col.meadow, 0.9, 1);
    ctx.fillStyle = col.snow;
    r.v.forEach(function (v, k) {
      if (hash(v.i, 83) > 0.06) return;
      ctx.globalAlpha = 0.7 * smooth(0.6 + Math.sin(t * 0.04 + v.i));
      ctx.beginPath();
      ctx.arc(pts[k][0], pts[k][1] - 6 - 6 * hash(v.i, 85), 1.1, 0, TAU);
      ctx.fill();
    });
  }

  // Clouds: mixture-of-Gaussians density over a dashed baseline, samples under it.
  function cloud(c, t) {
    var cx = c.cx * W, cy = c.cy * H, half = 120 * c.w;
    var comps = c.comps.map(function (m, j) {
      return {
        mu: m.mu + 12 * c.w * Math.sin(t * (0.03 + 0.01 * j) + j * 2 + c.seed),
        sd: m.sd * (1 + 0.15 * Math.sin(t * 0.025 + j * 1.3)),
        w: m.w * (1 + 0.25 * Math.sin(t * 0.02 + j * 2.7 + c.seed))
      };
    });
    function dens(x) { var d = 0; comps.forEach(function (m) { d += m.w * gauss(x, m.mu, m.sd); }); return d; }
    var curve = [], peak = 0;
    for (var x = -half; x <= half; x += 4) { var d = dens(x); peak = Math.max(peak, d); curve.push([x, d]); }
    var hgt = 34 * c.w;
    strokePath([[cx - half * 0.8, cy], [cx + half * 0.8, cy]], col.sky, 0.35, 0.8, [2, 4]);
    strokePath(curve.map(function (p) { return [cx + p[0], cy - hgt * p[1] / peak]; }), col.sky, 0.6, 0.9);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = col.sky;
    ctx.beginPath();
    c.pts.forEach(function (p) {
      var m = comps[p.c], x = m.mu + m.sd * p.g;
      var y = cy - p.u * hgt * dens(x) / peak;
      ctx.moveTo(cx + x + 0.9, y);
      ctx.arc(cx + x, y, 0.9, 0, TAU);
    });
    ctx.fill();
  }

  // The small figure overlooking the valley, built from a few marks.
  function figure(r, pts) {
    var x = FIGURE_X * W, k = 0;
    while (k < r.v.length - 1 && r.v[k].x < x) k++;
    var y = pts[k][1] - 1.5, s = clamp(H / 900, 0.8, 1.2);
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = col.figure;
    ctx.fillStyle = col.figure;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(x - 2 * s, y); ctx.lineTo(x - 0.6 * s, y - 7 * s);      // legs
    ctx.moveTo(x + 1.6 * s, y); ctx.lineTo(x + 0.4 * s, y - 7 * s);
    ctx.moveTo(x, y - 7 * s); ctx.lineTo(x, y - 15 * s);               // body
    ctx.moveTo(x, y - 13 * s); ctx.lineTo(x - 3 * s, y - 9 * s);       // arm
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - 18 * s, 2.2 * s, 0, TAU);                            // head
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x + 0.8 * s, y - 14.5 * s, 2.6 * s, 5 * s);          // backpack
  }

  function render(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    clouds.forEach(function (c) { cloud(c, t); });

    var far = ridges.far, fp = ridgePts(far, t);
    occlude(fp);
    lineGraph(far, fp, col.far, 0.6, 0.9, 0.08);
    snow(far, t, 0.75);

    ['left', 'right'].forEach(function (k) {
      var r = ridges[k], p = ridgePts(r, t);
      occlude(p);
      contours(r, p, t, col.mid, 0.5, 3, 0.055);
      elevationBars(r, p, t, col.mid, 0.45);
      lineGraph(r, p, col.mid, 0.85, 1.1, 0.12);
      snow(r, t, 0.85);
    });

    ['nearLeft', 'nearRight'].forEach(function (k) {
      var r = ridges[k], p = ridgePts(r, t);
      occlude(p);
      contours(r, p, t, col.near, 0.55, 2, 0.035);
      scatter(r, p, t, col.near, 0.6, Math.round(W / 9), 0.09);
      lineGraph(r, p, col.near, 0.8, 1, 0.05);
    });

    var m = ridges.meadow, mp = ridgePts(m, t);
    occlude(mp);
    meadow(m, mp, t);
    figure(m, mp);

    // Thin the landscape behind the reading column so text stays clear.
    if (mask) {
      var span = mask.r - mask.l + 320, edge = 160 / span;
      var g = ctx.createLinearGradient(mask.l - 160, 0, mask.r + 160, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(edge, 'rgba(0,0,0,' + col.maskStrength + ')');
      g.addColorStop(1 - edge, 'rgba(0,0,0,' + col.maskStrength + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g;
      ctx.fillRect(mask.l - 160, 0, span, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // ---------------------------------------------------------------------------
  // Runtime

  var layer = document.getElementById('art');
  if (!layer) { window.Art = { show: function () {} }; return; }
  var canvas = document.createElement('canvas');
  layer.appendChild(canvas);
  ctx = canvas.getContext('2d');

  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced = motion.matches;
  var dpr = 1, mask = null, last = 0, running = false;
  var T0 = 100 + Math.random() * 1000; // a different moment on each visit

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, fb) { return cs.getPropertyValue(name).trim() || fb; }
    dark = document.documentElement.getAttribute('data-theme') !== 'light';
    col = {
      sky: v('--land-sky', '#9a93b0'), far: v('--land-far', '#7f8fa8'),
      mid: v('--land-mid', '#8a948c'), near: v('--land-near', '#7d9083'), meadow: v('--land-meadow', '#8fa67f'),
      snow: v('--land-snow', '#e6e2d3'), figure: v('--land-figure', '#d8d6cf'),
      weight: parseFloat(v('--land-weight', '1')) || 1,
      maskStrength: parseFloat(v('--land-mask', '0.6')) || 0.6
    };
  }

  function measure() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = layer.clientWidth;
    H = layer.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    var content = document.querySelector('.content');
    if (content && W > 720) {
      var rc = content.getBoundingClientRect(), mid = rc.left + rc.width / 2, half = Math.min(rc.width / 2, 330);
      mask = { l: mid - half, r: mid + half };
    } else mask = null;
    build();
  }

  function now() { return reduced ? 400 : performance.now() / 1000 + T0; }

  function loop(ts) {
    if (reduced) { running = false; return; }
    requestAnimationFrame(loop);
    if (ts - last < 41) return; // ~24fps; the motion is slow
    last = ts;
    render(now());
  }

  function start() {
    if (reduced) { render(now()); return; }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  readColors();
  measure();
  window.addEventListener('resize', function () { measure(); render(now()); });
  new MutationObserver(function () { readColors(); render(now()); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  var onMotion = function () { reduced = motion.matches; start(); };
  if (motion.addEventListener) motion.addEventListener('change', onMotion);
  else if (motion.addListener) motion.addListener(onMotion);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { render(now()); });

  // The same landscape sits behind every page; showing a page just keeps it running.
  window.Art = { show: function () { start(); } };
})();
