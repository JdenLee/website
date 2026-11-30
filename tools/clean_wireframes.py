#!/usr/bin/env python3
"""Clean tracing artifacts in the wireframe scene graphs, checked against the source PNGs.

Reads the original pack (wireframes-v3/scenes/<key>.json) and the reference PNGs
(docs/references/), writes corrected assets/scenes/<key>.json and .svg generated from
the same geometry, so canvas playback and the SVG fallback agree.

Corrections (each conservative; anything ambiguous is left alone):
  1. Rungs: short connectors (< 4 px) between two near-parallel traced lines that close a
     tiny cell (alternative route < 16 px). These come from thinning a doubled or thick
     stroke; both parallel lines are kept, only the rung is removed. Sharp tiny jogs left where a
     rung attached are straightened, and stubs (<= 5 px) left dangling are pruned with the
     extractor's own terminal rule.
  2. Spurs: short dead-end strokes (<= 8 px to a junction) whose part away from other wires
     has no line contrast in the PNG (mean < 3.25, the extractor's weak threshold).
  3. Isolated fragments: tiny components (< 10 px total) with no PNG contrast.
  4. Gaps: an open end is joined to a nearby wire (<= 6 px) only when the end points at it
     and the PNG shows continuous contrast across the gap (min >= 4, mean >= 7).
Colours, vertex positions and every other stroke are unchanged.

usage: python3 tools/clean_wireframes.py [scene-key ...]
requires: numpy, Pillow
"""
import json, math, sys, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = {'home-alpine-peaks': 'home-swiss-alps', 'experiences-canal-city': 'experiences-bruges',
       'projects-crater-lake': 'projects-crater-lake', 'contact-matterhorn-village': 'contact-matterhorn'}
WEAK = 3.25


def box(a, r):
    if a.ndim == 3:
        return np.stack([box(a[..., i], r) for i in range(a.shape[2])], axis=2)
    k = 2 * r + 1
    c = np.pad(np.pad(a, r, mode='edge').cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def contrast_map(key):
    im = np.asarray(Image.open(os.path.join(ROOT, 'docs/references', REF[key] + '.png')).convert('RGB')).astype(np.float32)
    pos = np.clip(im - box(box(im, 6), 6), 0, None).max(axis=2)
    m = pos.copy()                                   # tolerate sub-pixel centreline offset
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            m = np.maximum(m, np.roll(np.roll(pos, dy, 0), dx, 1))
    return m


class Graph:
    def __init__(self, g):
        self.src = g
        self.V = {v['id']: [v['px'], v['py']] for v in g['vertices']}
        self.E = {e['id']: [e['source'], e['target'], e['color']] for e in g['edges']}
        self.adj = {}
        for i, (a, b, _) in self.E.items():
            self.adj.setdefault(a, set()).add(i)
            self.adj.setdefault(b, set()).add(i)
        self.next_v = max(self.V) + 1
        self.next_e = max(self.E) + 1

    def deg(self, v): return len(self.adj.get(v, ()))
    def other(self, i, v): a, b, _ = self.E[i]; return b if a == v else a
    def length(self, i): a, b, _ = self.E[i]; return math.dist(self.V[a], self.V[b])

    def remove(self, i):
        a, b, _ = self.E.pop(i)
        self.adj[a].discard(i); self.adj[b].discard(i)

    def add(self, a, b, color):
        i = self.next_e; self.next_e += 1
        self.E[i] = [a, b, color]
        self.adj.setdefault(a, set()).add(i); self.adj.setdefault(b, set()).add(i)
        return i

    def route(self, a, b, skip, limit):
        """Shortest path length a→b avoiding edge `skip`, bounded by `limit` (Dijkstra)."""
        import heapq
        best = {a: 0.0}; q = [(0.0, a)]
        while q:
            d, v = heapq.heappop(q)
            if v == b: return d
            if d > best.get(v, 1e9) or d > limit: continue
            for i in self.adj[v]:
                if i == skip: continue
                u = self.other(i, v); nd = d + self.length(i)
                if nd < best.get(u, 1e9) and nd <= limit:
                    best[u] = nd; heapq.heappush(q, (nd, u))
        return None


def samples(p, q, step=0.5):
    n = max(1, int(math.dist(p, q) / step))
    return [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n + 1)]


def sample_cm(cm, pts):
    h, w = cm.shape
    return [float(cm[min(h - 1, max(0, int(y))), min(w - 1, max(0, int(x)))]) for x, y in pts]


def clean(key, write=True):
    g = json.load(open(os.path.join(ROOT, 'wireframes-v3/scenes', key + '.json')))
    cm = contrast_map(key)
    G = Graph(g)
    stats = {'rungs': 0, 'jogs': 0, 'stubs': 0, 'spurs': 0, 'fragments': 0, 'gaps': 0}

    # spatial index of edges (for "away from other wires" tests)
    def build_index():
        idx = {}
        for i, (a, b, _) in G.E.items():
            for x, y in samples(G.V[a], G.V[b], 2.0):
                idx.setdefault((int(x // 4), int(y // 4)), set()).add(i)
        return idx

    def near_other(pt, own, idx, r=2.0):
        cx, cy = int(pt[0] // 4), int(pt[1] // 4)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for i in idx.get((cx + dx, cy + dy), ()):
                    if i in own or i not in G.E: continue
                    a, b = G.V[G.E[i][0]], G.V[G.E[i][1]]
                    ax, ay = b[0] - a[0], b[1] - a[1]; L2 = ax * ax + ay * ay or 1
                    t = max(0, min(1, ((pt[0] - a[0]) * ax + (pt[1] - a[1]) * ay) / L2))
                    if math.dist(pt, (a[0] + ax * t, a[1] + ay * t)) < r: return True
        return False

    # 1. rungs ------------------------------------------------------------------
    rung_ends = set()
    changed = True
    while changed:
        changed = False
        for i in sorted(G.E, key=G.length):
            if G.length(i) >= 4: break
            a, b, _ = G.E[i]
            if G.deg(a) < 3 or G.deg(b) < 3: continue
            alt = G.route(a, b, i, 16)
            if alt is None: continue
            rung_ends.update((a, b)); G.remove(i); stats['rungs'] += 1; changed = True

    # 1a. jogs: where a rung attached, the remaining line often makes a sharp, tiny
    # detour (< 4 px legs, turn > 100 deg). Within 8 px of a removed rung, straighten it
    # (the straight segment takes the longer leg's colour).
    def near_rung(p):
        return any(math.dist(p, G.V[r]) <= 8 for r in rung_ends)
    straightened = True
    while straightened:
        straightened = False
        for v in list(G.adj):
            if G.deg(v) != 2: continue
            i, j = list(G.adj[v])
            a, b = G.other(i, v), G.other(j, v)
            if a == b or G.length(i) >= 4 or G.length(j) >= 4: continue
            if not near_rung(G.V[v]): continue
            u = (G.V[a][0] - G.V[v][0], G.V[a][1] - G.V[v][1]); w = (G.V[b][0] - G.V[v][0], G.V[b][1] - G.V[v][1])
            cos = (u[0] * w[0] + u[1] * w[1]) / ((math.hypot(*u) * math.hypot(*w)) or 1)
            if cos < -0.17: continue                     # turn of 100 deg or less: a real bend
            if any(G.other(k, a) == b for k in G.adj[a]): continue
            color = G.E[i][2] if G.length(i) >= G.length(j) else G.E[j][2]
            G.remove(i); G.remove(j); G.add(a, b, color)
            stats['jogs'] += 1; straightened = True

    # 1b. stubs exposed by rung removal: re-apply the extractor's own terminal
    # pruning (<= 5 px) to dead ends that were not dead ends in the original trace.
    orig_deg = {v: len(s) for v, s in Graph(g).adj.items()}
    pruned = True
    while pruned:
        pruned = False
        for v in [v for v in list(G.adj) if G.deg(v) == 1 and orig_deg.get(v, 0) >= 2]:
            if G.deg(v) != 1: continue
            es, w, prev, acc = [], v, None, 0.0
            while True:
                nxt = [i for i in G.adj[w] if i != prev]
                if len(nxt) != 1: break
                i = nxt[0]; es.append(i); acc += G.length(i); prev = i; w = G.other(i, w)
                if G.deg(w) != 2 or acc > 5: break
            if acc <= 5 and G.deg(w) >= 3:
                for i in es: G.remove(i)
                stats['stubs'] += 1; pruned = True

    # 2/3. spurs and fragments, judged on the part away from other wires ---------
    idx = build_index()
    def chain_from(v):
        out, prev = [], None
        while True:
            nxt = [i for i in G.adj[v] if i != prev]
            if len(nxt) != 1: break
            i = nxt[0]; out.append(i); prev = i; v = G.other(i, v)
            if G.deg(v) != 2: break
        return out, v
    for v in [v for v in list(G.adj) if G.deg(v) == 1]:
        if G.deg(v) != 1: continue
        es, end = chain_from(v)
        if G.deg(end) < 3: continue
        if sum(G.length(i) for i in es) > 8: continue
        own = set(es)
        pts = [p for i in es for p in samples(G.V[G.E[i][0]], G.V[G.E[i][1]])]
        free = [p for p in pts if not near_other(p, own, idx)]
        if len(free) < 4: continue                      # hugs another wire; leave it
        if np.mean(sample_cm(cm, free)) < WEAK:
            for i in es: G.remove(i)
            stats['spurs'] += 1
    # components
    seen = set()
    for v0 in list(G.adj):
        if v0 in seen or G.deg(v0) == 0: continue
        comp, stack = set(), [v0]
        while stack:
            v = stack.pop()
            if v in seen: continue
            seen.add(v)
            for i in G.adj[v]: comp.add(i); stack.append(G.other(i, v))
        tot = sum(G.length(i) for i in comp)
        if tot >= 10: continue
        pts = [p for i in comp for p in samples(G.V[G.E[i][0]], G.V[G.E[i][1]])]
        if np.mean(sample_cm(cm, pts)) < WEAK:
            for i in comp: G.remove(i)
            stats['fragments'] += 1

    # 4. gaps ----------------------------------------------------------------------
    grid = {}
    for v, p in G.V.items():
        if G.deg(v): grid.setdefault((int(p[0] // 6), int(p[1] // 6)), []).append(v)
    for v in [v for v in G.adj if G.deg(v) == 1]:
        if G.deg(v) != 1: continue
        (i,) = G.adj[v]
        o = G.other(i, v)
        # direction of the open end, averaged over a few px of its own stroke
        back, prev, w, acc = v, i, o, 0.0
        acc += G.length(i)
        while acc < 5 and G.deg(w) == 2:
            nxt = [j for j in G.adj[w] if j != prev][0]; prev = nxt; w = G.other(nxt, w); acc += G.length(nxt)
        dx, dy = G.V[v][0] - G.V[w][0], G.V[v][1] - G.V[w][1]; n = math.hypot(dx, dy) or 1; dx, dy = dx / n, dy / n
        # vertices of the end's own local chain are not targets
        local, prev, w, acc = {v, o}, i, o, G.length(i)
        while acc < 12 and G.deg(w) == 2:
            nxt = [j for j in G.adj[w] if j != prev][0]; prev = nxt; w = G.other(nxt, w); local.add(w); acc += G.length(nxt)
        best = None
        cx, cy = int(G.V[v][0] // 6), int(G.V[v][1] // 6)
        for gx in (-1, 0, 1):
            for gy in (-1, 0, 1):
                for u in grid.get((cx + gx, cy + gy), ()):
                    if u in local or not G.deg(u): continue
                    d = math.dist(G.V[v], G.V[u])
                    if d < 1.0 or d > 6: continue
                    ux, uy = (G.V[u][0] - G.V[v][0]) / d, (G.V[u][1] - G.V[v][1]) / d
                    if dx * ux + dy * uy < 0.8: continue
                    s = sample_cm(cm, samples(G.V[v], G.V[u]))
                    if min(s) < 4 or np.mean(s) < 7: continue
                    if best is None or d < best[0]: best = (d, u)
        if best:
            G.add(v, best[1], G.E[i][2]); stats['gaps'] += 1

    out = export(G, g)
    if write:
        json.dump(out, open(os.path.join(ROOT, 'assets/scenes', key + '.json'), 'w'), separators=(',', ':'))
        write_svg(key, out)
    return stats, out


def export(G, g):
    """Rebuild paths as maximal same-colour chains and renumber ids."""
    used = sorted({v for a, b, _ in G.E.values() for v in (a, b)})
    vid = {v: n for n, v in enumerate(used)}
    W, H = g['source']['width'], g['source']['height']
    verts = [{'id': vid[v], 'x': round(G.V[v][0] / W, 6), 'y': round(G.V[v][1] / H, 6), 'px': G.V[v][0], 'py': G.V[v][1]} for v in used]
    done, paths = set(), []
    def walk(v, i):
        seq, color = [], G.E[i][2]
        while True:
            done.add(i); seq.append((v, i)); v = G.other(i, v)
            if G.deg(v) != 2: break
            nxt = [j for j in G.adj[v] if j not in done]
            if not nxt or G.E[nxt[0]][2] != color: break
            i = nxt[0]
        return seq
    starts = [v for v in G.adj if G.deg(v) not in (0, 2)]
    for v in starts:
        for i in sorted(G.adj[v]):
            if i not in done: paths.append(walk(v, i))
    for i in sorted(G.E):                                # leftovers: closed loops / colour breaks
        if i not in done: paths.append(walk(G.E[i][0], i))
    edges, eid = [], 0
    for p, seq in enumerate(paths):
        for s, (v, i) in enumerate(seq):
            edges.append({'id': eid, 'source': vid[v], 'target': vid[G.other(i, v)], 'path': p, 'segment': s, 'color': G.E[i][2], 'opacity': 1.0}); eid += 1
    out = {k: g[k] for k in g if k not in ('vertices', 'edges')}
    out['cleanup'] = {'tool': 'tools/clean_wireframes.py', 'from': 'wireframes-v3/scenes/' + g['scene'] + '.json'}
    out['vertices'], out['edges'] = verts, edges
    return out


def write_svg(key, g):
    src = open(os.path.join(ROOT, 'wireframes-v3/scenes', key + '.svg')).read()
    head = src[:src.index('<path')]
    V = {v['id']: (v['px'], v['py']) for v in g['vertices']}
    paths = {}
    for e in g['edges']:
        paths.setdefault(e['path'], []).append(e)
    fmt = lambda n: ('%.2f' % n).rstrip('0').rstrip('.')
    lines = []
    for p, es in sorted(paths.items()):
        es.sort(key=lambda e: e['segment'])
        pts = [V[es[0]['source']]] + [V[e['target']] for e in es]
        d = 'M' + ' L'.join('%s %s' % (fmt(x), fmt(y)) for x, y in pts)
        L = sum(math.dist(pts[k], pts[k + 1]) for k in range(len(pts) - 1))
        lines.append('  <path id="p%d" d="%s" stroke="%s" data-length="%.2f" />' % (p, d, es[0]['color'], L))
    open(os.path.join(ROOT, 'assets/scenes', key + '.svg'), 'w').write(head + '\n'.join(lines).lstrip() + '\n  </g>\n</svg>\n')


if __name__ == '__main__':
    for k in sys.argv[1:] or REF:
        st, out = clean(k)
        print(k, st, 'edges', len(out['edges']), 'vertices', len(out['vertices']))
