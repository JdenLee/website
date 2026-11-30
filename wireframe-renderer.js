/* Canvas playback for wireframe-graph@1, using source-pixel coordinates.
 * From wireframes-v3/. Site change: mount(canvas, { fit }) accepts an optional
 * fit(width, height, key) -> { scale, offsetX, offsetY } (default: contain). */
(() => {
  "use strict";

  const CYCLE = 16;
  const TAU = Math.PI * 2;
  const MORPH_DURATION = 1080;
  const GRID = 56;
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const smooth = (n) => n * n * (3 - 2 * n);
  const lerp = (a, b, n) => a + (b - a) * n;

  function prepare(graph) {
    const { width, height } = graph.source;
    const vertices = graph.vertices.map(({ px, py }) => {
      const anchor = clamp(Math.min(px, py, width - px, height - py) / 60);
      return { x: px, y: py, anchor, phaseX: px / 225 + py / 310, phaseY: px / 285 - py / 155 };
    });
    const groups = new Map();
    const paths = new Map();
    const colorValues = new Map();
    for (const edge of graph.edges) {
      const style = edge.color;
      if (!groups.has(style)) groups.set(style, []);
      groups.get(style).push(edge);
      if (!colorValues.has(style)) {
        colorValues.set(style, style.slice(1).match(/../g).map((value) => parseInt(value, 16)));
      }
      if (!paths.has(edge.path)) paths.set(edge.path, []);
      paths.get(edge.path).push(edge);
    }
    const trails = [];
    for (const [id, edges] of paths) {
      edges.sort((a, b) => a.segment - b.segment);
      const lengths = [0];
      for (const edge of edges) {
        const a = vertices[edge.source];
        const b = vertices[edge.target];
        lengths.push(lengths.at(-1) + Math.hypot(b.x - a.x, b.y - a.y));
      }
      const length = lengths.at(-1);
      if (length < 24) continue;
      const hash = (Math.imul(id + 1, 2654435761) >>> 0) / 4294967296;
      const channel = edges[0].color.slice(1).match(/../g);
      const light = channel.map((value) => Math.round(parseInt(value, 16) * 0.65 + 77)).join(",");
      trails.push({ edges, lengths, length, phase: hash, light });
    }
    trails.sort((a, b) => a.phase - b.phase);
    return {
      width, height, vertices, groups, colorValues, trails: trails.slice(0, 34),
      x: new Float32Array(vertices.length), y: new Float32Array(vertices.length),
    };
  }

  function segment(ax, ay, bx, by, color) {
    const length = Math.hypot(bx - ax, by - ay);
    return { ax, ay, bx, by, color, length, x: (ax + bx) / 2, y: (ay + by) / 2,
      ux: (bx - ax) / (length || 1), uy: (by - ay) / (length || 1) };
  }

  function sceneSegments(scene, displaced = false) {
    const segments = [];
    for (const [style, edges] of scene.groups) {
      const color = scene.colorValues.get(style);
      for (const { source, target } of edges) {
        const a = scene.vertices[source];
        const b = scene.vertices[target];
        const ax = displaced ? scene.x[source] : a.x;
        const ay = displaced ? scene.y[source] : a.y;
        const bx = displaced ? scene.x[target] : b.x;
        const by = displaced ? scene.y[target] : b.y;
        // Collinear samples keep long strokes from dominating local matching.
        const pieces = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 42));
        for (let index = 0; index < pieces; index++) {
          const start = index / pieces;
          const end = (index + 1) / pieces;
          segments.push(segment(lerp(ax, bx, start), lerp(ay, by, start),
            lerp(ax, bx, end), lerp(ay, by, end), color));
        }
      }
    }
    return segments;
  }

  function midpoint(line) {
    return { ax: line.x, ay: line.y, bx: line.x, by: line.y, color: line.color };
  }

  function pairSegments(source, target) {
    const grid = new Map();
    const used = new Uint8Array(target.length);
    for (let index = 0; index < target.length; index++) {
      const line = target[index];
      const key = `${Math.floor(line.x / GRID)},${Math.floor(line.y / GRID)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(index);
    }
    const pairs = [];
    const ordered = source.slice().sort((a, b) => b.length - a.length);
    for (const a of ordered) {
      const column = Math.floor(a.x / GRID);
      const row = Math.floor(a.y / GRID);
      let best = -1;
      let bestScore = 132 ** 2;
      let reverse = false;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const bucket = grid.get(`${column + dx},${row + dy}`);
          if (!bucket) continue;
          for (const index of bucket) {
            if (used[index]) continue;
            const b = target[index];
            const distance = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
            if (distance >= bestScore) continue;
            const angle = a.ux * b.ux + a.uy * b.uy;
            const score = distance + 5400 * (1 - Math.abs(angle)) + 4 * (a.length - b.length) ** 2;
            if (score < bestScore) {
              best = index;
              bestScore = score;
              reverse = angle < 0;
            }
          }
        }
      }
      const delay = clamp(a.x / 1672) * 0.36;
      if (best < 0) {
        pairs.push({ a, b: midpoint(a), delay, kind: "shrink" });
        continue;
      }
      used[best] = 1;
      const b = target[best];
      const oriented = reverse
        ? { ax: b.bx, ay: b.by, bx: b.ax, by: b.ay, color: b.color }
        : b;
      pairs.push({ a, b: oriented, delay, kind: "move" });
    }
    for (let index = 0; index < target.length; index++) {
      if (used[index]) continue;
      const b = target[index];
      pairs.push({ a: midpoint(b), b, delay: clamp(b.x / 1672) * 0.36, kind: "grow" });
    }
    return pairs;
  }

  function morphSegments(pairs, progress) {
    const lines = [];
    for (const { a, b, delay, kind } of pairs) {
      // Sweep across the image so some recognizable structure stays in view.
      const offset = kind === "grow" ? 0.13 : 0;
      const span = kind === "move" ? 0.64 : 0.50;
      const t = smooth(clamp((progress - delay - offset) / span));
      if ((kind === "grow" && t === 0) || (kind === "shrink" && t === 1)) continue;
      const color = a.color.map((value, i) => Math.round(lerp(value, b.color[i], t)));
      lines.push(segment(lerp(a.ax, b.ax, t), lerp(a.ay, b.ay, t),
        lerp(a.bx, b.bx, t), lerp(a.by, b.by, t), color));
    }
    return lines;
  }

  function drawMorph(ctx, lines, scale, offsetX, offsetY, ratio) {
    const groups = new Map();
    for (const line of lines) {
      if (line.length < 0.05) continue;
      const style = line.color.join(",");
      if (!groups.has(style)) groups.set(style, []);
      groups.get(style).push(line);
    }
    ctx.save();
    ctx.setTransform(scale * ratio, 0, 0, scale * ratio, offsetX * ratio, offsetY * ratio);
    ctx.lineWidth = 1.15;
    ctx.lineCap = "round";
    for (const [style, group] of groups) {
      ctx.strokeStyle = `rgb(${style})`;
      ctx.beginPath();
      for (const { ax, ay, bx, by } of group) {
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTrail(ctx, scene, trail, time, opacity) {
    const phase = ((time / 8 + trail.phase) % 1);
    if (phase > 0.74) return;
    const progress = phase / 0.74;
    const span = Math.min(42, trail.length * 0.38);
    const front = (trail.length + span) * progress;
    const start = Math.max(0, front - span);
    const end = Math.min(trail.length, front);
    if (end <= start) return;

    const envelope = Math.pow(Math.sin(Math.PI * progress), 0.8);
    ctx.strokeStyle = `rgba(${trail.light},${0.67 * envelope * opacity})`;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    for (let index = 0; index < trail.edges.length; index++) {
      const a = trail.lengths[index];
      const b = trail.lengths[index + 1];
      if (b <= start || a >= end || b === a) continue;
      const { source, target } = trail.edges[index];
      const t0 = (Math.max(start, a) - a) / (b - a);
      const t1 = (Math.min(end, b) - a) / (b - a);
      const ax = scene.x[source];
      const ay = scene.y[source];
      const dx = scene.x[target] - ax;
      const dy = scene.y[target] - ay;
      ctx.moveTo(ax + dx * t0, ay + dy * t0);
      ctx.lineTo(ax + dx * t1, ay + dy * t1);
    }
    ctx.stroke();
  }

  function drawScene(ctx, scene, time, ambient, scale, offsetX, offsetY, ratio) {
    const phase = time * TAU / CYCLE;
    scene.vertices.forEach((vertex, index) => {
      const { x, y, anchor, phaseX, phaseY } = vertex;
      scene.x[index] = x + ambient * anchor * 2.6 * Math.sin(phase + phaseX);
      scene.y[index] = y + ambient * anchor * 3.1 * Math.sin(2 * phase + phaseY);
    });

    ctx.save();
    ctx.setTransform(scale * ratio, 0, 0, scale * ratio, offsetX * ratio, offsetY * ratio);
    ctx.lineWidth = 1.15;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [color, edges] of scene.groups) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (const { source, target } of edges) {
        ctx.moveTo(scene.x[source], scene.y[source]);
        ctx.lineTo(scene.x[target], scene.y[target]);
      }
      ctx.stroke();
    }
    if (ambient > 0) {
      for (const trail of scene.trails) drawTrail(ctx, scene, trail, time, ambient);
    }
    ctx.restore();
  }

  function mount(canvas, options = {}) {
    const ctx = canvas.getContext("2d");
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = new Map();
    let active;
    let lastScene;
    let lastLines;
    let width = 1;
    let height = 1;
    let ratio = 1;
    let frame;
    let paused = false;
    let ambient = true;
    let transition;
    let arrived = -Infinity;
    const startTime = performance.now();

    function draw(now) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scene = scenes.get(active);
      if (!scene) return;
      const motion = !paused && !preference.matches;
      const fitted = options.fit ? options.fit(width, height, active) : null;
      const scale = fitted ? fitted.scale : Math.min(width / 1672, height / 941);
      const offsetX = fitted ? fitted.offsetX : (width - 1672 * scale) / 2;
      const offsetY = fitted ? fitted.offsetY : (height - 941 * scale) / 2;
      if (transition) {
        const progress = clamp((now - transition.start) / MORPH_DURATION);
        if (progress < 1) {
          lastLines = morphSegments(transition.pairs, progress);
          drawMorph(ctx, lastLines, scale, offsetX, offsetY, ratio);
          schedule();
          return;
        }
        transition = undefined;
        arrived = now;
      }
      lastScene = scene;
      lastLines = undefined;
      const amount = motion && ambient ? smooth(clamp((now - arrived) / 350)) : 0;
      drawScene(ctx, scene, (now - startTime) / 1000, amount, scale, offsetX, offsetY, ratio);
      if (motion && ambient) schedule();
    }

    function schedule() {
      if (frame !== undefined) return;
      frame = requestAnimationFrame((now) => {
        frame = undefined;
        draw(now);
      });
    }

    function resize() {
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      schedule();
    }

    function setScene(key, graph) {
      if (graph && !scenes.has(key)) scenes.set(key, prepare(graph));
      if (!scenes.has(key)) throw new Error(`Wireframe graph missing for ${key}`);
      if (key === active) return;
      if (!paused && !preference.matches && (lastLines || lastScene)) {
        const from = lastLines || sceneSegments(lastScene, true);
        const target = scenes.get(key);
        target.rest ||= sceneSegments(target);
        const pairs = pairSegments(from, target.rest);
        transition = { pairs, start: performance.now() };
      } else {
        transition = undefined;
      }
      active = key;
      schedule();
    }

    function setMotion(enabled) {
      paused = !enabled;
      if (paused || preference.matches) transition = undefined;
      schedule();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const preferenceChanged = () => setMotion(!paused);
    preference.addEventListener("change", preferenceChanged);
    resize();
    return {
      setScene,
      setMotion,
      setAmbient(enabled) {
        ambient = enabled;
        schedule();
      },
      destroy() {
        observer.disconnect();
        preference.removeEventListener("change", preferenceChanged);
        if (frame !== undefined) cancelAnimationFrame(frame);
      },
    };
  }

  window.WireframeRenderer = { mount };
})();
