/*
 * Background artwork — computational doodles.
 *
 * Houseplants that look like they were discovered by accident while
 * plotting things in a notebook. The computational structure *is* the
 * plant, and the motion comes from that structure changing:
 *
 *   pothos     a line graph hanging from an axis; new data points arrive at
 *              the top and the vine (and its leaves) slide down as it grows
 *   cactus     a bar chart (arms are floating waterfall bars); values drift
 *   dandelion  a 2D scatter with its covariance ellipse; now and then an
 *              outlier detaches and drifts away, and the head slowly regrows
 *   willow     branches are loss curves (epochs ↓, loss →) that keep retraining
 *   lavender   florets are tiny violin plots whose distributions shift
 *   fern       fractal recursion; the deepest iteration fades in and out
 *   monstera   a heatmap leaf; missing values are the perforations
 *   bonsai     a decision tree that is slowly pruned and regrown; a sample
 *              occasionally travels root → leaf (an inference path)
 *
 * Rendered on one <canvas> at ≤30fps; paused when the tab is hidden; a single
 * still frame when the visitor prefers reduced motion. Signals are sums of
 * incommensurate slow sines, so nothing loops visibly. Colours come from the
 * --art / --art-accent CSS tokens. No text, numbers or glyphs.
 *
 * Public API: window.Art.show(pageId)
 */
(function () {
  'use strict';

  var PI = Math.PI, TAU = PI * 2;

  // ---------------------------------------------------------------------------
  // Randomness & signals

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(n, s) { var x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }

  // Slow quasi-periodic signal in ~[-1, 1]. Incommensurate frequencies, so it
  // never visibly repeats.
  function wave(r, speed) {
    var f1 = 0.6 + r() * 0.4, f2 = 1.3 + r() * 0.5, f3 = 2.9 + r() * 0.8;
    var p1 = r() * TAU, p2 = r() * TAU, p3 = r() * TAU;
    return function (t) {
      t *= speed;
      return (Math.sin(t * f1 + p1) + 0.55 * Math.sin(t * f2 * 1.414 + p2) + 0.3 * Math.sin(t * f3 * 0.618 + p3)) / 1.85;
    };
  }

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function gauss(x, mu, sd) { var z = (x - mu) / sd; return Math.exp(-0.5 * z * z); }

  // Fixed jitter table: a hand-drawn wobble that stays put between frames.
  var J = (function () { var r = rng(7), a = []; for (var i = 0; i < 1024; i++) a.push(r() * 2 - 1); return a; })();
  function jit(i) { return J[((i % 1024) + 1024) % 1024]; }

  // ---------------------------------------------------------------------------
  // Pen — thin wrappers over the 2D context

  var ctx, ink = '#999', accent = '#999', fade = 1, reduced = false;

  function trace(pts, o) {
    var w = o.wob || 0, s = o.seed || 0;
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var x = pts[i][0] + w * jit(s + i * 2), y = pts[i][1] + w * jit(s + i * 2 + 1);
      if (i === 0) ctx.moveTo(x, y);
      else if (o.smooth && i < pts.length - 1) {
        var nx = pts[i + 1][0] + w * jit(s + i * 2 + 2), ny = pts[i + 1][1] + w * jit(s + i * 2 + 3);
        ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      } else ctx.lineTo(x, y);
    }
  }

  // o: { a: alpha, w: width, wob: wobble, seed, smooth, dash, accent, sketch, fill, close }
  function line(pts, o) {
    o = o || {};
    if (pts.length < 2) return;
    var a = (o.a == null ? 1 : o.a) * fade;
    if (a <= 0.005) return;
    trace(pts, o);
    if (o.close) ctx.closePath();
    if (o.fill) {
      ctx.globalAlpha = o.fill * fade;
      ctx.fillStyle = o.accent ? accent : ink;
      ctx.fill();
    }
    ctx.globalAlpha = a;
    ctx.strokeStyle = o.accent ? accent : ink;
    ctx.lineWidth = o.w || 1;
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.stroke();
    if (o.dash) ctx.setLineDash([]);
    // Pencil feel: a second, fainter, slightly offset pass.
    if (o.sketch) {
      ctx.save();
      ctx.translate(0.7, -0.5);
      line(pts, { a: (o.a == null ? 1 : o.a) * 0.3, w: (o.w || 1) * 0.8, wob: (o.wob || 0.5) * 1.6, seed: (o.seed || 0) + 97, smooth: o.smooth, close: o.close, accent: o.accent });
      ctx.restore();
    }
  }

  function dot(p, r, o) {
    o = o || {};
    var a = (o.a == null ? 1 : o.a) * fade;
    if (a <= 0.005) return;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, TAU);
    if (o.hollow) { ctx.strokeStyle = o.accent ? accent : ink; ctx.lineWidth = o.w || 0.9; ctx.stroke(); }
    else { ctx.fillStyle = o.accent ? accent : ink; ctx.fill(); }
  }

  function box(x, y, w, h, o) {
    line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], Object.assign({ close: true }, o));
  }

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

  // A small leaf made of two curves meeting at the tip.
  function lens(p, ang, L, W, o) {
    var P = frame(p, ang), a = [], b = [];
    for (var i = 0; i <= 6; i++) {
      var t = i / 6, u = W * Math.sin(PI * Math.pow(t, 0.8)) * (1 - 0.25 * t);
      a.push(P(t * L, u));
      b.unshift(P(t * L, -u));
    }
    line(a.concat(b), Object.assign({ close: true, smooth: true, fill: 0.07 }, o));
  }

  // ---------------------------------------------------------------------------
  // Doodles. Each draws in local units around its own origin; y grows down.

  // Pothos × line graph. Hangs from an axis at the top. Data index s(t) grows
  // continuously: the newest point enters at the top and everything slides down.
  function pothos(seed, n, step, amp) {
    var r = rng(seed), period = 6 + r() * 4, dir = r() < 0.5 ? -1 : 1;
    function value(j) {
      return 0.6 * (hash(j, seed) * 2 - 1) + 0.4 * (hash(Math.floor(j / 3), seed + 1) * 2 - 1);
    }
    function V(u) { var j = Math.floor(u), f = u - j; return value(j) * (1 - f) + value(j + 1) * f; }
    function xAt(i, u) { return amp * u * Math.min(1, i / 2.2) + dir * i * i * 0.06; }

    return function (t) {
      // the axis it hangs from
      line([[-26, 0], [28, 0]], { a: 0.9, wob: 0.5, seed: seed, sketch: true });
      for (var k = -2; k <= 2; k++) line([[k * 11, 0], [k * 11 + 0.5, 4]], { a: 0.6 });

      var s = t / period, base = Math.floor(s), fs = s - base;
      var pts = [[0, 0]], marks = [];
      for (var m = 0; fs + m <= n; m++) {
        var i = fs + m, j = base - m;
        var p = [xAt(i, value(j)), i * step];
        pts.push(p);
        marks.push({ i: i, j: j, p: p });
      }
      pts.push([xAt(n, V(s - n)), n * step]);
      line(pts, { a: 0.95, wob: 0.4, seed: seed + 3, sketch: true });

      marks.forEach(function (mk) {
        var emerge = smooth(mk.i / 1.4), tail = smooth((n - mk.i) / 1.8);
        var a = emerge * tail;
        dot(mk.p, 1.7, { hollow: true, a: a });
        if (hash(mk.j, seed + 5) < 0.6) {
          var side = hash(mk.j, seed + 9) < 0.5 ? -1 : 1;
          var L = (9 + 8 * hash(mk.j, seed + 3)) * emerge;
          var ang = PI / 2 + side * (0.8 + 0.5 * hash(mk.j, seed + 11));
          var stalk = frame(mk.p, ang)(4 * emerge, 0);
          line([mk.p, stalk], { a: a * 0.8 });
          lens(stalk, ang + side * 0.15, L, L * 0.42, { a: a * 0.9, wob: 0.3, seed: mk.j });
        }
      });
    };
  }

  // Cactus × bar chart. Trunk = adjacent bars; arms = floating waterfall bars
  // joined by short horizontal bars. Each value drifts on its own.
  function cactus(seed) {
    var r = rng(seed);
    var bars = [
      [-15, 9, 0, 132], [-6, 9, 0, 156], [3, 9, 0, 149], [12, 8, 0, 118],
      [-45, 8, 54, 44], [-37, 8, 54, 58],
      [27, 8, 82, 34], [35, 7, 82, 26]
    ].map(function (b) { return { x: b[0], w: b[1], bottom: b[2], h: b[3], wv: wave(r, 0.11 + r() * 0.06) }; });
    var strays = [[-58, -6], [-52, -14], [49, -9], [61, -4], [-30, -3]];

    return function (t) {
      line([[-72, 0], [74, 0]], { a: 0.9, wob: 0.5, seed: seed, sketch: true });
      for (var x = -66; x <= 70; x += 13) line([[x, 0], [x, 3.5]], { a: 0.5 });

      // arm connectors (sideways bars)
      box(-29, -58, 14, 7, { a: 0.8, wob: 0.3, seed: seed + 1, fill: 0.06 });
      box(21, -86, 6, 7, { a: 0.8, wob: 0.3, seed: seed + 2, fill: 0.06 });

      bars.forEach(function (b, k) {
        var h = b.h * (1 + 0.09 * b.wv(t));
        var y0 = -b.bottom, y1 = -b.bottom - h;
        box(b.x, y1, b.w, h, { a: 0.9, wob: 0.35, seed: seed + 10 + k * 9, fill: 0.07 });
        // a few spines on the outermost edges
        if (k === 0 || k === 3 || k === 4 || k === 7) {
          var ex = k === 0 || k === 4 ? b.x : b.x + b.w, dx = k === 0 || k === 4 ? -3 : 3;
          for (var y = y0 - 10; y > y1 + 6; y -= 15) line([[ex, y], [ex + dx, y - 2]], { a: 0.5 });
        }
      });
      strays.forEach(function (p) { dot(p, 1.1, { a: 0.6 }); });
    };
  }

  // Dandelion × scatter plot, with its 2σ covariance ellipse. Outliers detach
  // now and then and drift off; their slots slowly refill.
  function dandelion(seed, H, R) {
    var r = rng(seed);
    var bend = (r() - 0.5) * 26;
    var head = [bend, -H];
    var pts = [];
    for (var i = 0; i < 58; i++) {
      var gx = (r() + r() + r() - 1.5) * 1.15, gy = (r() + r() + r() - 1.5) * 1.15;
      pts.push({ x: gx * R, y: gy * R * 0.9, hollow: r() < 0.35, wx: wave(r, 0.05), wy: wave(r, 0.05), gone: -1, back: -1 });
    }
    var seeds = [], nextSpawn = null;

    function pos(p, t) { return [head[0] + p.x + 2.6 * p.wx(t), head[1] + p.y + 2.6 * p.wy(t)]; }

    return function (t) {
      if (nextSpawn === null) nextSpawn = t + 4 + r() * 6;
      if (!reduced && t > nextSpawn) {
        // detach the point farthest from the centre that is still attached
        var best = -1, bd = -1;
        pts.forEach(function (p, k) {
          if (t < p.back) return;
          var d = Math.hypot(p.x, p.y) * (0.7 + 0.6 * r());
          if (d > bd) { bd = d; best = k; }
        });
        if (best >= 0) {
          var p = pts[best];
          p.gone = t; p.back = t + 40;
          seeds.push({ born: t, from: pos(p, t), ph: r() * TAU, dx: 1.6 + r() * 1.4, dy: -(1 + r() * 1.2) });
        }
        nextSpawn = t + 8 + r() * 14;
      }

      // stem and toothed leaves
      line(quad([0, 0], [bend * 1.6, -H * 0.5], [head[0], head[1] + R * 0.4], 14), { a: 0.9, wob: 0.5, seed: seed, smooth: true, sketch: true });
      [[-1, 30], [1, 24]].forEach(function (l, k) {
        var leaf = [[0, 0]];
        for (var q = 1; q <= 6; q++) leaf.push([l[0] * q * l[1] / 6, -q * 3.2 + (q % 2 ? -3 : 0)]);
        line(leaf, { a: 0.7, wob: 0.4, seed: seed + 20 + k });
      });

      // the scatter
      var vis = [];
      pts.forEach(function (p) {
        var a = 1;
        if (p.back > t) a = smooth((t - (p.back - 10)) / 10);
        if (a <= 0) return;
        var q = pos(p, t);
        vis.push(q);
        dot(q, p.hollow ? 1.6 : 1.15, { hollow: p.hollow, a: a });
      });

      // covariance ellipse of what's left
      if (vis.length > 3) {
        var mx = 0, my = 0;
        vis.forEach(function (q) { mx += q[0]; my += q[1]; });
        mx /= vis.length; my /= vis.length;
        var sxx = 0, syy = 0, sxy = 0;
        vis.forEach(function (q) { var dx = q[0] - mx, dy = q[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; });
        sxx /= vis.length; syy /= vis.length; sxy /= vis.length;
        var th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
        var mid = (sxx + syy) / 2, rad = Math.sqrt(Math.pow((sxx - syy) / 2, 2) + sxy * sxy);
        ctx.globalAlpha = 0.45 * fade;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 0.8;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.ellipse(mx, my, 2 * Math.sqrt(mid + rad), 2 * Math.sqrt(Math.max(0.1, mid - rad)), th, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        dot([mx, my], 1.6, { accent: true });
      }

      // drifting outliers
      seeds = seeds.filter(function (sd) { return t - sd.born < 36; });
      seeds.forEach(function (sd) {
        var age = t - sd.born;
        var p = [sd.from[0] + age * sd.dx + 7 * Math.sin(age * 0.35 + sd.ph), sd.from[1] + age * sd.dy - 4 * Math.sin(age * 0.27)];
        var a = smooth(age / 2) * (1 - smooth((age - 22) / 14));
        dot(p, 1.3, { a: a, accent: true });
        for (var k = -1; k <= 1; k++) line([p, [p[0] + k * 2.4, p[1] - 4.5]], { a: a * 0.6 });
      });
    };
  }

  // Willow × loss curves. Each branch is a loss curve turned on its side:
  // epochs run down, loss runs sideways, so the curve droops. They keep
  // "retraining" — τ and the mini-batch noise drift.
  function willow(seed) {
    var r = rng(seed);
    var limb = [];
    for (var i = 0; i <= 16; i++) { var u = i / 16; limb.push([-290 * u, 34 * u + 26 * Math.sin(PI * u)]); }
    var branches = [];
    for (var k = 0; k < 9; k++) {
      var u2 = 0.08 + 0.86 * (k / 8) + (r() - 0.5) * 0.05;
      var idx = Math.round(u2 * 16);
      branches.push({
        at: limb[idx], M: 14 + Math.floor(r() * 16), W: 26 + r() * 48, tau: 1.6 + r() * 2.6,
        step: 6.5 + r() * 2, dir: r() < 0.7 ? -1 : 1, wt: wave(r, 0.035), wn: wave(r, 0.06), ph: r() * TAU
      });
    }
    return function (t) {
      line(limb, { a: 1, w: 1.4, wob: 0.6, seed: seed, smooth: true, sketch: true });
      branches.forEach(function (b, k) {
        var tau = b.tau * (1 + 0.35 * b.wt(t));
        var pts = [];
        for (var e = 0; e <= b.M; e++) {
          var noise = 0.035 * Math.sin(e * 1.9 + b.ph + t * 0.05) * (1 + b.wn(t));
          var loss = Math.exp(-e / tau) + noise * (e > 0 ? 1 : 0);
          pts.push([b.at[0] + b.dir * b.W * (1 - loss), b.at[1] + e * b.step]);
        }
        line(pts, { a: 0.85, wob: 0.3, seed: seed + k * 31 });
        for (var e2 = 3; e2 < pts.length; e2 += 2) {
          var side = (e2 / 2) % 2 ? 1 : -1, p = pts[e2];
          line([p, [p[0] + side * 4.5, p[1] + 5]], { a: 0.55 });
        }
      });
    };
  }

  // Lavender × probability distributions. Florets are tiny violin plots whose
  // spread and centre shift.
  function lavender(seed) {
    var r = rng(seed);
    var stems = [];
    for (var k = 0; k < 4; k++) {
      var florets = [];
      for (var q = 0; q < 9; q++) florets.push({ wa: wave(r, 0.07), wm: wave(r, 0.05) });
      stems.push({ x: (k - 1.5) * 6 + (r() - 0.5) * 4, lean: (k - 1.5) * 0.12 + (r() - 0.5) * 0.08, h: 110 + r() * 55, florets: florets });
    }
    return function (t) {
      stems.forEach(function (st, k) {
        var P = frame([st.x, 0], -PI / 2 + st.lean);
        var pts = [];
        for (var i = 0; i <= 10; i++) pts.push(P(st.h * i / 10, 2.5 * Math.sin(i * 0.5 + k)));
        line(pts, { a: 0.9, wob: 0.4, seed: seed + k * 13, smooth: true });
        st.florets.forEach(function (fl, q) {
          var f = 0.56 + 0.44 * (q / 9);
          var c = st.h * f, A = 3.6 * (1 - 0.45 * q / 9) * (1 + 0.3 * fl.wa(t)), mu = 1.4 * fl.wm(t), sd = 2.4;
          var left = [], right = [];
          for (var v = -7; v <= 7; v += 1.4) {
            var g = A * gauss(v, mu, sd);
            right.push(P(c + v, g));
            left.unshift(P(c + v, -g));
          }
          line(right.concat(left), { a: 0.75, close: true, fill: 0.1, w: 0.8 });
        });
      });
      // grassy leaves at the base
      [[-16, -26], [-6, -34], [9, -30], [18, -22]].forEach(function (l, k) {
        line(quad([0, 0], [l[0] * 0.4, l[1] * 0.7], l, 6), { a: 0.6, wob: 0.3, seed: seed + 50 + k });
      });
    };
  }

  // Fern × fractal recursion. The same rule at three scales; the curl and the
  // deepest iteration drift, so the frond slowly breathes in and out of detail.
  function fern(seed) {
    var r = rng(seed), wc = wave(r, 0.05), wd = wave(r, 0.04);

    function frond(p, ang, len, depth, curl, id, a) {
      var n = depth === 2 ? 16 : depth === 1 ? 8 : 5;
      var seg = len / n, pts = [p], x = p[0], y = p[1], h = ang;
      for (var i = 0; i < n; i++) {
        h += curl * (1 + 3 * Math.pow(i / n, 3));
        x += Math.cos(h) * seg; y += Math.sin(h) * seg;
        pts.push([x, y]);
      }
      line(pts, { a: a, wob: depth === 2 ? 0.4 : 0.15, seed: id, smooth: depth === 2, sketch: depth === 2, w: depth === 0 ? 0.7 : 1 });
      if (depth === 0) return;
      for (var k = 1; k < n - 1; k++) {
        var side = k % 2 ? 1 : -1;
        var cl = len * (depth === 2 ? 0.3 : 0.34) * (1 - 0.8 * k / n) * (0.75 + 0.5 * hash(id * 31 + k, seed));
        if (cl < 3) continue;
        var q = pts[k], q2 = pts[k + 1];
        var hd = Math.atan2(q2[1] - q[1], q2[0] - q[0]);
        var childA = depth === 2 ? a : a * iter;
        frond(q, hd + side * (1.15 + 0.15 * hash(k, id)), cl, depth - 1, side * 0.035, id * 31 + k, childA);
      }
    }
    var iter = 1;
    return function (t) {
      iter = 0.35 + 0.65 * smooth(0.5 + 0.8 * wd(t));
      var curl = 0.045 + 0.02 * wc(t);
      frond([0, 0], -PI / 2 + 0.22, 190, 2, -curl, 3, 0.9);
      frond([-26, 0], -PI / 2 - 0.55, 100, 2, curl * 1.2, 5, 0.65);
      // an unrolled fiddlehead
      var sp = [];
      for (var th = 0; th < 3.4 * PI; th += 0.25) {
        var rr = 14 * Math.exp(-0.3 * th);
        sp.push([52 + Math.cos(th + 0.4) * rr, -50 + Math.sin(th + 0.4) * rr]);
      }
      line([[40, 0], [50, -22], [52 + Math.cos(0.4) * 14, -50 + Math.sin(0.4) * 14]], { a: 0.7, smooth: true });
      line(sp, { a: 0.7, smooth: true });
    };
  }

  // Monstera × heatmap. A grid of cells clipped to a leaf; missing values form
  // the slits and holes; heat drifts slowly across the leaf.
  function monstera(seed) {
    var r = rng(seed), L = 210, W = 80, cell = 9;
    function hw(u) {
      var x = (u / L - 0.42) / 0.58;
      return x >= 1 || x <= -1 ? 0 : W * Math.pow(1 - x * x, 0.62);
    }
    var slits = [0.2, 0.34, 0.48, 0.62, 0.76].map(function (s) { return s * L; });
    var cells = [];
    for (var u = -0.12 * L; u < L; u += cell) {
      for (var v = -W; v < W; v += cell) {
        var cu = u + cell / 2, cv = v + cell / 2, h = hw(cu);
        if (Math.abs(cv) > h - 2 || h < 6) continue;
        if (cu < 4 && Math.abs(cv) < 6) continue; // the sinus at the base
        var av = Math.abs(cv), missing = false;
        slits.forEach(function (s, k) {
          var sOff = (k % 2 ? 4 : -3);
          if (av > 0.42 * h && Math.abs(cu - (s + sOff + 0.45 * (av - 0.42 * h))) < cell * 0.95) missing = true;
          if (av > 0.14 * h && av < 0.3 * h && Math.abs(cu - (s + 0.07 * L)) < cell * 0.6 && hash(k, Math.sign(cv)) < 0.75) missing = true;
        });
        if (hash(cu * 3.1 + cv, seed) < 0.03) missing = true; // a stray NaN
        if (!missing) cells.push({ u: cu, v: cv, ph: r() * TAU });
      }
    }
    var leafBase = [-120, -6], ang = PI - 0.32;

    return function (t) {
      line(quad([6, 70], [-60, 64], leafBase, 12), { a: 0.9, wob: 0.6, seed: seed, smooth: true, sketch: true });
      ctx.save();
      ctx.translate(leafBase[0], leafBase[1]);
      ctx.rotate(ang);
      line([[0, 0], [L * 0.96, 0]], { a: 0.7, wob: 0.4, seed: seed + 6 });
      ctx.fillStyle = ink;
      cells.forEach(function (c) {
        var val = 0.5 + 0.5 * (0.55 * Math.sin(c.u * 0.03 + t * 0.11 + c.ph * 0.25) + 0.45 * Math.sin(c.v * 0.05 - t * 0.08 + c.u * 0.01));
        ctx.globalAlpha = (0.1 + 0.55 * val * val) * fade;
        ctx.fillRect(c.u - cell / 2 + 1, c.v - cell / 2 + 1, cell - 2, cell - 2);
      });
      ctx.restore();
    };
  }

  // Bonsai × decision tree. Young splits are slowly pruned and regrown; now
  // and then a sample travels root → leaf and lights up its leaf node.
  function bonsai(seed) {
    var r = rng(seed), nodes = [];

    function build(parent, dx, dy, depth) {
      var node = { parent: parent, dx: dx, dy: dy, depth: depth, kids: [], wv: wave(r, 0.025 + r() * 0.02), pos: null, g: 1 };
      nodes.push(node);
      if (depth > 0) {
        var ang = Math.atan2(dy, dx), len = Math.hypot(dx, dy) * (0.66 + r() * 0.12);
        var spread = 0.5 + r() * 0.35;
        [-1, 1].forEach(function (side) {
          // bonsai: branches flatten toward horizontal pads
          var a = ang + side * spread;
          a = a + (-PI / 2 - a) * -0.18;
          node.kids.push(build(node, Math.cos(a) * len, Math.sin(a) * len, depth - 1));
        });
      }
      return node;
    }
    var root = build(null, -14, -56, 5);
    var trunk = [[0, -20], [10, -34], [-8, -52], [-14, -76]];
    var pulse = null, nextPulse = null, lit = null;

    function layout(n, from, g) {
      n.g = n.parent && n.depth <= 2 ? clamp(1.25 + 1.7 * n.wv(tNow), 0, 1) : 1;
      var gg = g * n.g;
      n.from = from;
      n.pos = [from[0] + n.dx * gg, from[1] + n.dy * gg];
      n.alpha = gg;
      n.kids.forEach(function (k) { layout(k, n.pos, gg); });
    }
    var tNow = 0;

    function drawNode(n) {
      if (n.alpha < 0.03) return;
      line([n.from, n.pos], { a: n.alpha * 0.9, w: 0.6 + n.depth * 0.25, wob: 0.3, seed: seed + nodes.indexOf(n) * 7, sketch: n.depth >= 3 });
      if (n.kids.length) {
        dot(n.pos, 1.8, { hollow: true, a: n.alpha });
        n.kids.forEach(drawNode);
      } else {
        // leaf node: a small cluster of boxes, like a tree diagram's leaves
        for (var k = 0; k < 3; k++) {
          var x = n.pos[0] - 6 + k * 4.5 + jit(k + nodes.indexOf(n)) * 1.5, y = n.pos[1] - 4 - (k === 1 ? 3 : 0);
          var isLit = lit && lit.node === n;
          var la = isLit ? 1 - smooth((tNow - lit.at) / 3) : 0;
          box(x, y, 4, 4, { a: n.alpha * 0.8, w: 0.7, fill: 0.12 + 0.5 * la, accent: la > 0.05 });
        }
      }
    }

    return function (t) {
      tNow = t;
      // pot
      box(-62, -20, 124, 16, { a: 0.85, wob: 0.6, seed: seed, sketch: true, fill: 0.04 });
      line([[-48, -4], [-44, 0]], { a: 0.7 });
      line([[48, -4], [44, 0]], { a: 0.7 });
      line(trunk, { a: 1, w: 2.2, wob: 0.7, seed: seed + 1, smooth: true, sketch: true });

      layout(root, trunk[trunk.length - 1], 1);
      drawNode(root);

      // inference path
      if (nextPulse === null) nextPulse = t + 3 + r() * 4;
      if (!reduced && !pulse && t > nextPulse) {
        var path = [root], n = root;
        while (n.kids.length) {
          var open = n.kids.filter(function (k) { return k.g > 0.85; });
          if (!open.length) break;
          n = open[Math.floor(r() * open.length)];
          path.push(n);
        }
        if (!n.kids.length) pulse = { path: path, at: t };
        nextPulse = t + 8 + r() * 9;
      }
      if (pulse) {
        var e = (t - pulse.at) / 0.8, i = Math.floor(e);
        if (i >= pulse.path.length - 1) {
          lit = { node: pulse.path[pulse.path.length - 1], at: t };
          pulse = null;
        } else {
          var a = pulse.path[i].pos, b = pulse.path[i + 1].pos, f = smooth(e - i);
          dot([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], 2, { accent: true });
        }
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Scenes: where each doodle grows from. `at` is the viewport corner the
  // offsets are measured from (in px at scale 1). `wide` doodles are skipped
  // on narrow screens.
  var SCENES = {
    home: [
      { make: function () { return pothos(3, 13, 21, 15); }, at: 'tr', x: 210, y: 0, wide: true },
      { make: function () { return pothos(5, 8, 19, 11); }, at: 'tr', x: 140, y: 0, wide: true },
      { make: function () { return dandelion(9, 190, 30); }, at: 'br', x: 150, y: 48 },
      { make: function () { return cactus(13); }, at: 'bl', x: 96, y: 40, wide: true }
    ],
    experiences: [
      { make: function () { return willow(21); }, at: 'tr', x: 0, y: 96 },
      { make: function () { return lavender(23); }, at: 'bl', x: 92, y: 36, wide: true }
    ],
    projects: [
      { make: function () { return monstera(31); }, at: 'br', x: 0, y: 330 },
      { make: function () { return fern(33); }, at: 'bl', x: 78, y: 30, wide: true }
    ],
    contact: [
      { make: function () { return bonsai(41); }, at: 'br', x: 190, y: 44 },
      { make: function () { return pothos(43, 9, 20, 12); }, at: 'tr', x: 170, y: 0, wide: true }
    ]
  };

  // ---------------------------------------------------------------------------
  // Renderer

  var layer = document.getElementById('art');
  if (!layer) { window.Art = { show: function () {} }; return; }

  var canvas = document.createElement('canvas');
  layer.appendChild(canvas);
  ctx = canvas.getContext('2d');

  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced = motion.matches;

  var built = {}, current = null, previous = null, switchedAt = 0;
  var vw = 0, vh = 0, dpr = 1, last = 0, running = false;
  var T0 = 60 + Math.random() * 600; // start mid-experiment, different each visit

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ink = cs.getPropertyValue('--art').trim() || ink;
    accent = cs.getPropertyValue('--art-accent').trim() || accent;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = layer.clientWidth;
    vh = layer.clientHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
  }

  function scene(page) {
    if (!built[page]) {
      built[page] = SCENES[page].map(function (d) { return { cfg: d, draw: d.make() }; });
    }
    return built[page];
  }

  function drawScene(items, alpha, t) {
    if (!items || alpha <= 0) return;
    var k = clamp(Math.min(vw / 1440, vh / 900), 0.62, 1.15);
    var narrow = vw < 720;
    items.forEach(function (it) {
      var c = it.cfg;
      if (narrow && c.wide) return;
      var x = c.at[1] === 'l' ? c.x * k : vw - c.x * k;
      var y = c.at[0] === 't' ? c.y * k : vh - c.y * k;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      fade = alpha;
      it.draw(t);
      ctx.restore();
    });
  }

  function render(now) {
    var t = reduced ? 300 : now / 1000 + T0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    var p = reduced ? 1 : smooth((now - switchedAt) / 900);
    if (previous && p < 1) drawScene(built[previous], 1 - p, t);
    drawScene(current && built[current], p, t);
  }

  function loop(now) {
    if (reduced) { running = false; return; }
    requestAnimationFrame(loop);
    if (now - last < 33) return; // ~30fps is plenty for slow motion
    last = now;
    render(now);
  }

  function start() {
    if (reduced) { render(performance.now()); return; }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  function show(page) {
    if (!SCENES[page] || page === current) return;
    scene(page);
    previous = current;
    current = page;
    switchedAt = performance.now();
    start();
  }

  readColors();
  resize();
  window.addEventListener('resize', function () { resize(); if (reduced) render(performance.now()); });
  new MutationObserver(function () { readColors(); if (reduced) render(performance.now()); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  var onMotion = function () { reduced = motion.matches; start(); };
  if (motion.addEventListener) motion.addEventListener('change', onMotion);
  else if (motion.addListener) motion.addListener(onMotion);

  window.Art = { show: show };
})();
