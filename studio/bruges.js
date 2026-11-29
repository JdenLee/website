/*
 * Bruges — Rozenhoedkaai. Artwork-first proof of concept.
 *
 * The major geometry below is traced by hand from a photograph
 * (docs/references/bruges-rozenhoedkaai.jpg, Ank Kumar, CC BY-SA 4.0), in
 * that photo's pixel space (1280 × 853, waterline y = 768). Nothing in the
 * TRACE section is generated: outlines, gables, chimneys, windows, the
 * belfry's tiers, the boat and the swan are authored point by point.
 *
 * Procedural code only adds secondary computational texture inside the
 * traced shapes (brick dashes, roof-tile dot rows, timber studs, stone
 * courses), the water (horizontal signals), and reflections, which are the
 * traced outlines resampled into mirrored vertical data streaks.
 *
 * Output is a flat list of primitives (lines, segs, points, rects) in the
 * same vocabulary as art.js, so the scene can later join the shared
 * transition pools. Standalone preview: studio/bruges.html.
 *
 * window.Bruges = { build(W, H, opts) -> scene, draw(ctx, scene, t, theme) }
 */
(function () {
  'use strict';

  var REF_W = 1280, YW = 768;

  // ---------------------------------------------------------------------------
  // TRACE — authored from the photograph. Coordinates in photo pixels.
  // Polylines are [[x, y], ...]; windows are [x0, y0, x1, y1].

  var T = {
    // far-left brick house, cut by the frame
    farLeft: {
      outline: [[0, 42], [20, 72], [41, 112], [62, 160], [80, 180], [101, 200], [101, 776]],
      roofLine: [[0, 96], [30, 148], [52, 182]],
      windows: [[22, 265, 47, 302], [22, 305, 47, 375], [18, 440, 46, 480], [18, 485, 46, 566]],
      skin: [[0, 60], [100, 200], [100, 775], [0, 775]], mat: 'brick'
    },
    // brick house behind, with its small chimney
    behind: {
      outline: [[105, 425], [105, 252], [120, 236], [143, 205], [143, 180], [160, 180], [160, 205], [172, 212], [268, 212], [268, 286]],
      eave: [[166, 283], [256, 280]],
      windows: [[122, 290, 162, 336], [120, 368, 166, 422]],
      skin: [[105, 252], [166, 210], [166, 425], [105, 425]], mat: 'brick',
      roof: [[166, 212], [268, 212], [256, 280], [166, 283]]
    },
    // the Perrot house: chimney stack, two timber gables, bay windows
    perrot: {
      chimney: [[312, 200], [312, 92], [306, 92], [306, 84], [370, 84], [370, 92], [365, 92], [365, 268]],
      roofL: [[250, 282], [290, 222], [312, 196]],
      ridge: [[365, 132], [430, 128], [478, 124]],
      gable1: [[436, 262], [452, 230], [470, 192], [482, 152], [493, 106], [503, 150], [513, 200], [522, 248], [530, 292]],
      gable1in: [[446, 262], [470, 205], [493, 126], [516, 210], [523, 285]],
      roofMid: [[512, 172], [548, 166], [580, 160]],
      gable2: [[538, 346], [550, 300], [562, 246], [572, 200], [580, 160], [590, 204], [600, 250], [612, 300], [626, 348]],
      gable2in: [[548, 342], [567, 260], [580, 180], [597, 262], [617, 342]],
      facadeL: [[360, 268], [360, 762]],
      facadeR: [[622, 348], [622, 640]],
      floors: [[[362, 300], [436, 300]], [[430, 404], [610, 412]], [[422, 522], [606, 530]], [[426, 642], [600, 646]]],
      posts: [[[512, 300], [512, 760]], [[527, 300], [527, 760]], [[424, 300], [424, 760]]],
      windows: [[478, 232, 495, 270], [560, 268, 598, 326], [450, 325, 502, 392], [540, 362, 596, 426], [440, 432, 493, 503], [535, 458, 588, 528], [428, 550, 482, 632], [518, 566, 583, 641]],
      arches: [[432, 686, 462, 750], [498, 692, 530, 750], [548, 702, 580, 750]],
      sign: [515, 672, 540, 710],
      skin: [[360, 268], [436, 262], [436, 300], [622, 348], [622, 640], [600, 762], [360, 762]], mat: 'timber',
      gableSkins: [[[436, 262], [493, 106], [530, 292]], [[538, 346], [580, 160], [626, 348]]],
      roofs: [[[250, 282], [312, 196], [312, 268]], [[365, 132], [478, 124], [436, 262], [365, 268]], [[512, 172], [580, 160], [538, 346], [530, 292]]]
    },
    // the low brick house at the water's edge, with red shutters
    lowHouse: {
      outline: [[88, 430], [140, 404], [195, 383], [260, 418], [325, 462], [392, 520], [395, 772]],
      gableWall: [[90, 430], [90, 772]],
      corner: [[240, 562], [240, 772]],
      eave: [[90, 556], [240, 564], [392, 520]],
      windows: [[282, 552, 310, 630], [348, 566, 378, 636], [173, 443, 188, 488]],
      shutters: [[165, 588, 185, 700], [228, 598, 258, 702]],
      arch: [186, 590, 225, 702],
      skin: [[90, 556], [240, 564], [392, 520], [395, 772], [90, 772]], mat: 'brick',
      roof: [[88, 430], [195, 383], [392, 520], [240, 564], [90, 556]]
    },
    // the stepped-gable brick building in the centre
    centre: {
      gable: [[580, 132], [600, 132], [600, 152], [612, 152], [612, 176], [624, 176], [624, 200], [636, 200], [636, 224], [648, 224], [648, 250], [662, 250], [662, 274], [676, 274], [676, 298], [700, 302]],
      ridge: [[700, 302], [700, 240], [745, 214]],
      dormers: [[[742, 238], [742, 206], [756, 206], [756, 246]], [[778, 252], [790, 240], [806, 244], [806, 282]], [[818, 300], [834, 322], [846, 346]]],
      eave: [[700, 302], [846, 346]],
      facadeL: [[600, 330], [600, 642]],
      facadeR: [[846, 346], [846, 762]],
      corner: [[700, 302], [700, 762]],
      windows: [[628, 338, 665, 386], [625, 410, 665, 490], [630, 545, 667, 630],
        [712, 342, 726, 390], [737, 345, 750, 392], [762, 348, 775, 394], [789, 352, 801, 396], [814, 356, 826, 398],
        [712, 425, 726, 500], [737, 428, 750, 502], [762, 432, 775, 504], [789, 436, 801, 506], [814, 440, 826, 508],
        [712, 552, 726, 620], [737, 555, 750, 622], [789, 560, 801, 624], [814, 562, 826, 626],
        [712, 660, 726, 716], [737, 662, 750, 718], [814, 666, 826, 720]],
      archTop: [[625, 545], [632, 528], [646, 522], [660, 528], [667, 545]],
      balcony: [[593, 642], [676, 642], [676, 672], [593, 672]],
      skin: [[600, 330], [700, 302], [846, 346], [846, 762], [600, 762]], mat: 'brick',
      roof: [[690, 300], [700, 240], [745, 214], [846, 346]]
    },
    // the Belfry
    belfry: {
      body: [[852, 500], [852, 300], [978, 300], [978, 500]],
      pinnacles: [[[849, 300], [849, 242], [856, 214], [863, 242], [863, 300]], [[965, 300], [965, 242], [972, 214], [979, 242], [979, 300]], [[927, 300], [927, 256], [933, 236], [939, 256], [939, 300]], [[889, 300], [889, 262], [894, 246], [899, 262], [899, 300]]],
      gallery: [[[848, 304], [982, 304]], [[848, 314], [982, 314]]],
      octagon: [[868, 300], [868, 82], [958, 82], [958, 300]],
      facets: [[[886, 86], [886, 300]], [[940, 86], [940, 300]]],
      courses: [[[868, 200], [958, 200]], [[868, 248], [958, 248]], [[868, 112], [958, 112]]],
      turrets: [[[866, 82], [866, 60], [872, 52], [878, 60], [878, 82]], [[948, 82], [948, 60], [954, 52], [960, 60], [960, 82]]],
      flag: [[911, 54], [911, 24]],
      windows: [[889, 122, 904, 172], [919, 122, 934, 172], [946, 126, 955, 170], [876, 334, 895, 396], [900, 334, 918, 396], [945, 340, 962, 394], [866, 440, 880, 472], [900, 446, 914, 472]],
      clocks: [[893, 220, 11], [950, 218, 8]],
      skin: [[852, 82], [978, 82], [978, 500], [852, 500]], mat: 'stone'
    },
    // houses to the right of the belfry, receding along the canal
    right: {
      r1: [[848, 750], [848, 560], [845, 506], [870, 503], [870, 470], [897, 470], [897, 502], [935, 500], [1000, 588], [1020, 608]],
      r1eave: [[848, 560], [1000, 610]],
      r2: [[950, 650], [950, 500], [1000, 452], [1004, 436], [1030, 436], [1030, 472], [1100, 560], [1100, 752]],
      r3: [[1100, 560], [1106, 532], [1130, 528], [1146, 556], [1162, 548], [1176, 560], [1196, 545], [1222, 560], [1252, 552], [1280, 572]],
      r3walls: [[[1130, 545], [1130, 742]], [[1162, 556], [1162, 742]], [[1196, 552], [1196, 742]], [[1240, 556], [1240, 742]]],
      windows: [[852, 620, 872, 665], [880, 622, 898, 662], [980, 510, 1000, 538], [1040, 568, 1066, 598], [1040, 627, 1068, 670], [1062, 690, 1075, 740],
        [1108, 590, 1120, 615], [1140, 592, 1152, 618], [1172, 595, 1184, 620], [1210, 598, 1222, 622], [1108, 640, 1120, 668], [1172, 645, 1184, 672]],
      skins: [[[848, 560], [1000, 610], [1000, 750], [848, 750]], [[950, 500], [1000, 452], [1100, 560], [1100, 750], [950, 750]]],
      roofs: [[[845, 506], [935, 500], [1020, 608], [848, 560]]]
    },
    boat: {
      hull: [[664, 746], [670, 764], [690, 776], [760, 779], [796, 774], [804, 758], [800, 746]],
      gunwale: [[664, 746], [700, 744], [800, 746]],
      stripe: [[668, 756], [800, 757]],
      people: [[702, 736], [716, 733], [731, 735], [746, 733], [761, 735], [776, 734], [789, 737]]
    },
    swan: [[1088, 812], [1104, 818], [1130, 820], [1152, 815], [1160, 806], [1153, 800], [1155, 788], [1159, 780], [1152, 779]],
    quay: [[[0, 776], [400, 776]], [[600, 762], [850, 762]], [[850, 752], [1280, 752]]],
    tree: { base: [1262, 702], top: [1236, 380] },
    ivy: [[840, 650, 1050, 760]]
  };

  // ---------------------------------------------------------------------------
  // Palette (faded, per theme)

  var PALETTE = {
    dark: { bg: '#161616', brick: '#c49473', brick2: '#d6b67a', timber: '#e6dcc0', stone: '#dcd6c6', roof: '#a98fb8', glass: '#c8ad72', lit: '#f2cd78',
      water: '#6b97c8', water2: '#7f9fd0', teal: '#6ea8a4', sage: '#86a77c', moss: '#7fa05e', ivory: '#ece6d3', sky: '#8f95bf' },
    light: { bg: '#f4f2ec', brick: '#a0694a', brick2: '#a8812f', timber: '#7d6c4c', stone: '#6f6a5e', roof: '#7d6cb8', glass: '#9a7a3a', lit: '#c48a20',
      water: '#4677ad', water2: '#5f82b8', teal: '#3c8480', sage: '#628a5a', moss: '#5a7d40', ivory: '#5d5446', sky: '#9599c2' }
  };

  // ---------------------------------------------------------------------------
  // Helpers

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function inPoly(x, y, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function bbox(poly) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    poly.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    return [x0, y0, x1, y1];
  }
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
  // Build: trace → primitives (in photo space; mapped at draw time)

  function build() {
    var r = rng(1729);
    var S = { lines: [], segs: [], points: [], rects: [], water: [], refl: [], boat: [] };
    function line(pts, c, a, o) { S.lines.push({ p: pts, c: c, a: a, w: (o && o.w) || 1, dash: o && o.dash, marks: o && o.marks }); }
    function seg(x0, y0, x1, y1, c, a, w) { S.segs.push([x0, y0, x1, y1, c, a, w || 0.8]); }
    function pt(x, y, c, a, rad) { S.points.push([x, y, c, a, rad || 0.8]); }
    function win(wd, c, lit, mullions) { S.rects.push({ r: wd, c: c, lit: lit, m: mullions }); }
    function wins(list, c, litP, mull) { list.forEach(function (wd) { win(wd, c, r() < litP, mull); }); }

    // Texture inside traced skins — the only procedural detail on buildings.
    function texture(poly, mat, c) {
      var b = bbox(poly), x, y, n, k;
      if (mat === 'brick') {                       // sparse brick-course dashes
        n = Math.round((b[2] - b[0]) * (b[3] - b[1]) / 260);
        for (k = 0; k < n; k++) {
          x = b[0] + r() * (b[2] - b[0]); y = b[1] + r() * (b[3] - b[1]);
          y = Math.round(y / 5) * 5;
          if (inPoly(x, y, poly)) seg(x, y, x + 2 + r() * 4, y, c, 0.18 + r() * 0.14, 0.7);
        }
      } else if (mat === 'timber') {               // vertical studs, a few braces
        for (x = b[0] + 4; x < b[2]; x += 7 + r() * 3) {
          var top = null, bot = null;
          for (y = b[1]; y <= b[3]; y += 3) { if (inPoly(x, y, poly)) { if (top === null) top = y; bot = y; } }
          if (top !== null && bot - top > 12 && r() < 0.75) seg(x, top + 2, x, top + (bot - top) * (0.4 + 0.6 * r()), c, 0.2, 0.7);
        }
      } else if (mat === 'stone') {                // dotted stone courses
        for (y = b[1] + 6; y < b[3]; y += 9) {
          for (x = b[0]; x < b[2]; x += 4 + r() * 3) if (inPoly(x, y, poly) && r() < 0.7) pt(x, y, c, 0.28, 0.55);
        }
      } else if (mat === 'roof') {                 // rows of tile dots
        for (y = b[1] + 4; y < b[3]; y += 6) {
          for (x = b[0] + (y % 12 ? 0 : 3); x < b[2]; x += 6) if (inPoly(x, y, poly) && r() < 0.8) pt(x, y, c, 0.32, 0.6);
        }
      }
    }

    // far-left house
    line(T.farLeft.outline, 'brick', 0.9, { marks: true });
    line(T.farLeft.roofLine, 'roof', 0.5, { dash: true });
    texture(T.farLeft.skin, 'brick', 'brick');
    wins(T.farLeft.windows, 'glass', 0.3, true);

    // behind house
    line(T.behind.outline, 'brick', 0.85, { marks: true });
    line(T.behind.eave, 'brick', 0.5);
    texture(T.behind.skin, 'brick', 'brick');
    texture(T.behind.roof, 'roof', 'roof');
    wins(T.behind.windows, 'glass', 0.3, true);

    // the Perrot house
    var P = T.perrot;
    line(P.chimney, 'brick', 0.95, { marks: true });
    texture([[312, 92], [365, 92], [365, 268], [312, 268]], 'brick', 'brick');
    line(P.roofL, 'roof', 0.7);
    line(P.ridge, 'roof', 0.7);
    line(P.roofMid, 'roof', 0.6);
    P.roofs.forEach(function (rf) { texture(rf, 'roof', 'roof'); });
    line(P.gable1, 'timber', 1, { w: 1.1, marks: true });
    line(P.gable1in, 'timber', 0.55);
    line(P.gable2, 'timber', 1, { w: 1.1, marks: true });
    line(P.gable2in, 'timber', 0.55);
    P.gableSkins.forEach(function (g) { texture(g, 'timber', 'timber'); });
    line(P.facadeL, 'timber', 0.8);
    line(P.facadeR, 'timber', 0.8);
    P.floors.forEach(function (f) { line(f, 'timber', 0.6); });
    P.posts.forEach(function (f) { line(f, 'timber', 0.4, { dash: true }); });
    texture(P.skin, 'timber', 'timber');
    wins(P.windows, 'glass', 0.25, true);
    P.arches.forEach(function (a) {
      var cx = (a[0] + a[2]) / 2, rw = (a[2] - a[0]) / 2, arc = [[a[0], a[3]]];
      for (var th = Math.PI; th >= 0; th -= Math.PI / 10) arc.push([cx + Math.cos(th) * rw, a[1] + rw - Math.sin(th) * rw]);
      arc.push([a[2], a[3]]);
      line(arc, 'timber', 0.7);
    });
    win(P.sign, 'brick2', false, false);

    // low house
    var L = T.lowHouse;
    line(L.outline, 'brick', 0.9, { marks: true });
    line(L.gableWall, 'brick', 0.8);
    line(L.corner, 'brick', 0.6);
    line(L.eave, 'brick', 0.6);
    texture(L.skin, 'brick', 'brick');
    texture(L.roof, 'roof', 'roof');
    wins(L.windows, 'glass', 0.5, true);
    L.shutters.forEach(function (s) { win(s, 'brick', false, false); });
    win(L.arch, 'timber', false, false);

    // centre stepped-gable building
    var C = T.centre;
    line(C.gable, 'brick2', 1, { w: 1.1, marks: true });
    line(C.ridge, 'brick2', 0.8);
    C.dormers.forEach(function (d) { line(d, 'brick2', 0.8); });
    line(C.eave, 'brick2', 0.7);
    line(C.facadeL, 'brick2', 0.8);
    line(C.facadeR, 'brick2', 0.8);
    line(C.corner, 'brick2', 0.6);
    texture(C.skin, 'brick', 'brick2');
    texture(C.roof, 'roof', 'roof');
    wins(C.windows, 'glass', 0.15, false);
    line(C.archTop, 'brick2', 0.7);
    line(C.balcony, 'timber', 0.7);
    for (var bx = 597; bx < 676; bx += 6) seg(bx, 645, bx, 670, 'timber', 0.35, 0.6);

    // belfry
    var B = T.belfry;
    line(B.body, 'stone', 1, { w: 1.1 });
    B.pinnacles.forEach(function (p) { line(p, 'stone', 0.95, { marks: true }); });
    B.gallery.forEach(function (g) { line(g, 'stone', 0.8); });
    for (var gx = 852; gx < 980; gx += 5) seg(gx, 304, gx, 314, 'stone', 0.4, 0.6);
    line(B.octagon, 'stone', 1, { w: 1.1 });
    B.facets.forEach(function (f) { line(f, 'stone', 0.45); });
    B.courses.forEach(function (f) { line(f, 'stone', 0.4, { dash: true }); });
    B.turrets.forEach(function (f) { line(f, 'stone', 0.95, { marks: true }); });
    var bat = [[866, 82]];
    for (var ax = 866; ax < 960; ax += 8) bat.push([ax, 74], [ax + 4, 74], [ax + 4, 82], [ax + 8, 82]);
    line(bat, 'stone', 0.85);
    line(B.flag, 'stone', 0.9);
    pt(911, 22, 'lit', 0.9, 1.3);
    texture(B.skin, 'stone', 'stone');
    wins(B.windows, 'glass', 0.15, false);
    B.clocks.forEach(function (c) {
      var ring = [];
      for (var th = 0; th <= Math.PI * 2 + 0.01; th += Math.PI / 12) ring.push([c[0] + Math.cos(th) * c[2], c[1] + Math.sin(th) * c[2]]);
      line(ring, 'lit', 0.85);
      seg(c[0], c[1], c[0], c[1] - c[2] * 0.7, 'lit', 0.8, 0.8);
      seg(c[0], c[1], c[0] + c[2] * 0.5, c[1], 'lit', 0.8, 0.8);
    });

    // right-hand houses
    var R = T.right;
    line(R.r1, 'brick', 0.85, { marks: true });
    line(R.r1eave, 'brick', 0.5);
    line(R.r2, 'brick2', 0.9, { marks: true });
    line(R.r3, 'brick', 0.75, { marks: true });
    R.r3walls.forEach(function (w) { line(w, 'brick', 0.45, { dash: true }); });
    R.skins.forEach(function (s, i) { texture(s, 'brick', i ? 'brick2' : 'brick'); });
    R.roofs.forEach(function (s) { texture(s, 'roof', 'roof'); });
    wins(R.windows, 'glass', 0.25, false);

    // the bare tree on the right: a little recursion (secondary detail)
    (function tree(x, y, ang, len, d) {
      var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      seg(x, y, x2, y2, 'sage', 0.55 - (4 - d) * 0.08, 0.5 + d * 0.3);
      if (d === 0) { pt(x2, y2, 'sage', 0.5, 0.6); return; }
      var n = d > 2 ? 2 : 3;
      for (var i = 0; i < n; i++) tree(x2, y2, ang + (i - (n - 1) / 2) * (0.45 + r() * 0.25) + (r() - 0.5) * 0.2, len * (0.62 + r() * 0.12), d - 1);
    })(T.tree.base[0], T.tree.base[1], -Math.PI / 2 - 0.08, 95, 4);

    // ivy at the waterline
    T.ivy.forEach(function (box) {
      for (var k = 0; k < 420; k++) {
        var x = box[0] + r() * (box[2] - box[0]), y = box[1] + r() * (box[3] - box[1]);
        if (y > box[1] + 30 * Math.sin((x - box[0]) / 40) + 20) pt(x, y, r() < 0.6 ? 'moss' : 'sage', 0.45, 0.8);
      }
    });

    // quay edges
    T.quay.forEach(function (q) { line(q, 'stone', 0.55); });

    // boat and swan (animated group)
    var Bo = T.boat;
    S.boat.push({ p: Bo.hull, c: 'ivory', a: 0.95 }, { p: Bo.gunwale, c: 'ivory', a: 0.9 }, { p: Bo.stripe, c: 'brick', a: 0.6 });
    S.boatPeople = Bo.people;
    S.swan = T.swan;

    // ------------------------------------------------------------------------
    // Reflections: the traced outlines, resampled and mirrored below the
    // waterline as short vertical streaks. Lit windows reflect brighter.
    S.lines.forEach(function (ln) {
      along(ln.p, 5).forEach(function (q) {
        if (q[1] > YW - 2 || q[1] < YW - 760) return;
        var ry = YW + (YW - q[1]) * 0.82 + 3;
        if (ry > YW + 240) return;
        S.refl.push({ x: q[0], y: ry, len: 4 + r() * 9, c: ln.c, a: ln.a * 0.55 * (1 - (ry - YW) / 260), ph: r() * 6.28 });
      });
    });
    S.rects.forEach(function (w) {
      var cx = (w.r[0] + w.r[2]) / 2, ry = YW + (YW - w.r[3]) * 0.82 + 3;
      if (ry > YW + 240) return;
      for (var k = 0; k < 3; k++) S.refl.push({ x: cx + (k - 1) * 3, y: ry + r() * 8, len: 6 + r() * 10, c: w.lit ? 'lit' : 'glass', a: (w.lit ? 0.55 : 0.25) * (1 - (ry - YW) / 260), ph: r() * 6.28 });
    });

    // water: horizontal signals of varied length and strength
    for (var y = YW + 6; y < YW + 260; y += 4 + r() * 9) {
      var x = -40 + r() * 80;
      while (x < REF_W + 40) {
        var len = 20 + r() * 170;
        if (r() < 0.6) S.water.push({ x0: x, x1: x + len, y: y, c: r() < 0.6 ? 'water' : r() < 0.5 ? 'water2' : 'teal', a: 0.15 + r() * 0.3, ph: r() * 6.28 });
        x += len + 30 + r() * 150;
      }
    }
    return S;
  }

  // ---------------------------------------------------------------------------
  // Draw (photo space → viewport via fit = { s, ox, oy })

  function draw(ctx, S, fit, t, theme) {
    var pal = PALETTE[theme], s = fit.s, ox = fit.ox, oy = fit.oy;
    function X(x) { return ox + x * s; }
    function Y(y) { return oy + y * s; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var gain = theme === 'dark' ? 1 : 0.95;

    // water signals (animated phase)
    S.water.forEach(function (w) {
      ctx.globalAlpha = w.a * gain * (0.75 + 0.25 * Math.sin(t * 0.6 + w.ph));
      ctx.strokeStyle = pal[w.c];
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (var x = w.x0; x <= w.x1; x += 8) {
        var y = w.y + 0.9 * Math.sin(x * 0.04 + t * 0.7 + w.ph);
        if (x === w.x0) ctx.moveTo(X(x), Y(y)); else ctx.lineTo(X(x), Y(y));
      }
      ctx.stroke();
    });

    // reflections (resampled each frame by a travelling ripple)
    S.refl.forEach(function (q) {
      var dx = 1.8 * Math.sin(q.y * 0.09 + t * 0.8 + q.ph), stretch = 1 + 0.25 * Math.sin(t * 0.5 + q.ph);
      ctx.globalAlpha = Math.max(0, q.a * gain);
      ctx.strokeStyle = pal[q.c];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X(q.x + dx), Y(q.y));
      ctx.lineTo(X(q.x + dx), Y(q.y + q.len * stretch));
      ctx.stroke();
    });

    // segments (texture, tree, railings)
    S.segs.forEach(function (sg) {
      ctx.globalAlpha = sg[5] * gain;
      ctx.strokeStyle = pal[sg[4]];
      ctx.lineWidth = sg[6];
      ctx.beginPath(); ctx.moveTo(X(sg[0]), Y(sg[1])); ctx.lineTo(X(sg[2]), Y(sg[3])); ctx.stroke();
    });

    // points
    S.points.forEach(function (p) {
      ctx.globalAlpha = p[3] * gain;
      ctx.fillStyle = pal[p[2]];
      ctx.fillRect(X(p[0]) - p[4], Y(p[1]) - p[4], p[4] * 2, p[4] * 2);
    });

    // windows: a matrix cell each; lit ones softly filled and breathing
    S.rects.forEach(function (w, i) {
      var x0 = X(w.r[0]), y0 = Y(w.r[1]), x1 = X(w.r[2]), y1 = Y(w.r[3]);
      if (w.lit) {
        ctx.globalAlpha = (0.13 + 0.05 * Math.sin(t * 0.15 + i)) * gain;
        ctx.fillStyle = pal.lit;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      ctx.globalAlpha = (w.lit ? 0.85 : 0.6) * gain;
      ctx.strokeStyle = w.lit ? pal.lit : pal[w.c];
      ctx.lineWidth = 0.8;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      if (w.m && x1 - x0 > 14) {
        ctx.globalAlpha *= 0.6;
        ctx.beginPath();
        ctx.moveTo((x0 + x1) / 2, y0); ctx.lineTo((x0 + x1) / 2, y1);
        ctx.moveTo(x0, (y0 + y1) / 2); ctx.lineTo(x1, (y0 + y1) / 2);
        ctx.stroke();
      }
    });

    // outlines: line graphs, some with vertex markers
    S.lines.forEach(function (ln) {
      ctx.globalAlpha = ln.a * gain;
      ctx.strokeStyle = pal[ln.c];
      ctx.lineWidth = ln.w;
      ctx.setLineDash(ln.dash ? [2.5, 3.5] : []);
      ctx.beginPath();
      ln.p.forEach(function (q, i) { if (i) ctx.lineTo(X(q[0]), Y(q[1])); else ctx.moveTo(X(q[0]), Y(q[1])); });
      ctx.stroke();
      ctx.setLineDash([]);
      if (ln.marks) {
        ctx.globalAlpha = ln.a * 0.8 * gain;
        ctx.beginPath();
        ln.p.forEach(function (q) { ctx.moveTo(X(q[0]) + 1.4, Y(q[1])); ctx.arc(X(q[0]), Y(q[1]), 1.4, 0, Math.PI * 2); });
        ctx.stroke();
      }
    });

    // boat (drifts a little) and swan
    var bdx = 6 * Math.sin(t * 0.05), bdy = 0.8 * Math.sin(t * 0.6);
    S.boat.forEach(function (b) {
      ctx.globalAlpha = b.a * gain; ctx.strokeStyle = pal[b.c]; ctx.lineWidth = 1;
      ctx.beginPath();
      b.p.forEach(function (q, i) { if (i) ctx.lineTo(X(q[0] + bdx), Y(q[1] + bdy)); else ctx.moveTo(X(q[0] + bdx), Y(q[1] + bdy)); });
      ctx.stroke();
    });
    ctx.fillStyle = pal.ivory;
    S.boatPeople.forEach(function (q) { ctx.globalAlpha = 0.85 * gain; ctx.beginPath(); ctx.arc(X(q[0] + bdx), Y(q[1] + bdy), 1.6 * s, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 0.25 * gain; ctx.strokeStyle = pal.ivory;
    ctx.beginPath();
    for (var k = 0; k < 6; k++) { var rx = 670 + k * 22 + bdx, ry = 790 + (k % 2) * 4; ctx.moveTo(X(rx), Y(ry)); ctx.lineTo(X(rx), Y(ry + 8)); }
    ctx.stroke();
    ctx.globalAlpha = 0.9 * gain; ctx.strokeStyle = pal.ivory; ctx.lineWidth = 1;
    ctx.beginPath();
    S.swan.forEach(function (q, i) { var sx = q[0] - 4 * Math.sin(t * 0.04); if (i) ctx.lineTo(X(sx), Y(q[1])); else ctx.moveTo(X(sx), Y(q[1])); });
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  window.Bruges = { build: build, draw: draw, PALETTE: PALETTE, REF_W: REF_W, YW: YW };
})();
