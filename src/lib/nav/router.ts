/**
 * Indoor routing on a 0.5 m walkability grid.
 * - 8-connected A* (no corner cutting) with an octile heuristic
 * - goal can be a point or a rectangle (a stall: any walkable cell touching it)
 * - result is string-pulled into a short polyline of turning points
 * Pure TypeScript, no DOM, so it runs in the browser and in node tests.
 */

export interface GridSpec {
  cell: number;
  x0: number;
  y0: number;
  cols: number;
  rows: number;
  rle: number[];
}

export interface Grid {
  cell: number;
  x0: number;
  y0: number;
  cols: number;
  rows: number;
  data: Uint8Array; // 1 = walkable
}

export type Pt = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

export function decodeGrid(g: GridSpec): Grid {
  const data = new Uint8Array(g.cols * g.rows);
  let i = 0;
  let v = 0;
  for (const n of g.rle) {
    if (v) data.fill(1, i, i + n);
    i += n;
    v ^= 1;
  }
  return { cell: g.cell, x0: g.x0, y0: g.y0, cols: g.cols, rows: g.rows, data };
}

export const toCell = (g: Grid, p: Pt) => ({
  c: Math.floor((p.x - g.x0) / g.cell),
  r: Math.floor((p.y - g.y0) / g.cell),
});
export const cellCenter = (g: Grid, r: number, c: number): Pt => ({
  x: g.x0 + (c + 0.5) * g.cell,
  y: g.y0 + (r + 0.5) * g.cell,
});
export const walkable = (g: Grid, r: number, c: number) =>
  r >= 0 && c >= 0 && r < g.rows && c < g.cols && g.data[r * g.cols + c] === 1;

export function isWalkablePoint(g: Grid, p: Pt) {
  const { r, c } = toCell(g, p);
  return walkable(g, r, c);
}

/** Nearest walkable cell to a point (spiral search). */
export function nearestWalkable(g: Grid, p: Pt, maxRadius = 60): { r: number; c: number } | null {
  const { r, c } = toCell(g, p);
  if (walkable(g, r, c)) return { r, c };
  for (let rad = 1; rad <= maxRadius; rad++) {
    let best: { r: number; c: number; d: number } | null = null;
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const rr = r + dr;
        const cc = c + dc;
        if (walkable(g, rr, cc)) {
          const d = dr * dr + dc * dc;
          if (!best || d < best.d) best = { r: rr, c: cc, d };
        }
      }
    }
    if (best) return { r: best.r, c: best.c };
  }
  return null;
}

/** Walkable cells hugging a rectangle (its "doorstep"). */
export function rectGoalCells(g: Grid, rect: Rect, ring = 2): Set<number> {
  const goals = new Set<number>();
  const c0 = Math.floor((rect.x - g.x0) / g.cell) - ring;
  const c1 = Math.ceil((rect.x + rect.w - g.x0) / g.cell) + ring;
  const r0 = Math.floor((rect.y - g.y0) / g.cell) - ring;
  const r1 = Math.ceil((rect.y + rect.h - g.y0) / g.cell) + ring;
  for (let r = r0; r < r1; r++)
    for (let c = c0; c < c1; c++) if (walkable(g, r, c)) goals.add(r * g.cols + c);
  return goals;
}

class MinHeap {
  private k: number[] = [];
  private p: number[] = [];
  get size() {
    return this.k.length;
  }
  push(key: number, pri: number) {
    const k = this.k;
    const p = this.p;
    k.push(key);
    p.push(pri);
    let i = k.length - 1;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (p[j] <= p[i]) break;
      [k[i], k[j]] = [k[j], k[i]];
      [p[i], p[j]] = [p[j], p[i]];
      i = j;
    }
  }
  pop(): number {
    const k = this.k;
    const p = this.p;
    const top = k[0];
    const lk = k.pop()!;
    const lp = p.pop()!;
    if (k.length) {
      k[0] = lk;
      p[0] = lp;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < k.length && p[l] < p[m]) m = l;
        if (r < k.length && p[r] < p[m]) m = r;
        if (m === i) break;
        [k[i], k[m]] = [k[m], k[i]];
        [p[i], p[m]] = [p[m], p[i]];
        i = m;
      }
    }
    return top;
  }
}

const SQ2 = Math.SQRT2;
const DIRS: [number, number, number][] = [
  [0, 1, 1], [1, 0, 1], [0, -1, 1], [-1, 0, 1],
  [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2],
];

export type Goal = { kind: "point"; p: Pt } | { kind: "rect"; rect: Rect };

export interface RouteResult {
  points: Pt[]; // smoothed polyline in metres
  cells: number; // raw path length in cells
  distance: number; // metres
}

export function findRoute(g: Grid, from: Pt, goal: Goal): RouteResult | null {
  const s = nearestWalkable(g, from);
  if (!s) return null;
  let goals: Set<number>;
  let hx: number;
  let hy: number;
  let hw = 0;
  let hh = 0;
  if (goal.kind === "point") {
    const t = nearestWalkable(g, goal.p);
    if (!t) return null;
    goals = new Set([t.r * g.cols + t.c]);
    hx = t.c;
    hy = t.r;
  } else {
    goals = rectGoalCells(g, goal.rect);
    if (goals.size === 0) goals = rectGoalCells(g, goal.rect, 8);
    if (goals.size === 0) return null;
    hx = (goal.rect.x - g.x0) / g.cell;
    hy = (goal.rect.y - g.y0) / g.cell;
    hw = goal.rect.w / g.cell;
    hh = goal.rect.h / g.cell;
  }
  const h = (r: number, c: number) => {
    const dx = Math.max(hx - c, 0, c - (hx + hw));
    const dy = Math.max(hy - r, 0, r - (hy + hh));
    const mn = Math.min(dx, dy);
    return (SQ2 - 1) * mn + Math.max(dx, dy);
  };

  const N = g.cols * g.rows;
  const gScore = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const start = s.r * g.cols + s.c;
  gScore[start] = 0;
  const open = new MinHeap();
  open.push(start, h(s.r, s.c));
  let end = -1;
  while (open.size) {
    const cur = open.pop();
    if (closed[cur]) continue;
    if (goals.has(cur)) {
      end = cur;
      break;
    }
    closed[cur] = 1;
    const r = (cur / g.cols) | 0;
    const c = cur - r * g.cols;
    for (const [dr, dc, cost] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (!walkable(g, nr, nc)) continue;
      if (dr && dc && (!walkable(g, r + dr, c) || !walkable(g, r, c + dc))) continue;
      const n = nr * g.cols + nc;
      if (closed[n]) continue;
      const ng = gScore[cur] + cost;
      if (ng < gScore[n]) {
        gScore[n] = ng;
        came[n] = cur;
        open.push(n, ng + h(nr, nc));
      }
    }
  }
  if (end < 0) return null;
  const path: number[] = [];
  for (let k = end; k !== -1; k = came[k]) path.push(k);
  path.reverse();
  const raw = path.map((k) => {
    const r = (k / g.cols) | 0;
    return cellCenter(g, r, k - r * g.cols);
  });
  const pts = smooth(g, raw);
  if (goal.kind === "point") pts.push({ ...goal.p });
  pts.unshift({ ...from });
  const clean = dedupe(pts);
  return { points: clean, cells: path.length, distance: polylineLength(clean) };
}

function dedupe(pts: Pt[]) {
  const out: Pt[] = [];
  for (const p of pts) {
    const l = out[out.length - 1];
    if (!l || Math.hypot(l.x - p.x, l.y - p.y) > 0.05) out.push(p);
  }
  return out;
}

/** Grid line-of-sight using a conservative supercover walk. */
export function lineOfSight(g: Grid, a: Pt, b: Pt): boolean {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(dist / (g.cell * 0.25)));
  const pad = g.cell * 0.35;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    for (const [ox, oy] of [[0, 0], [pad, pad], [-pad, pad], [pad, -pad], [-pad, -pad]]) {
      if (!isWalkablePoint(g, { x: x + ox, y: y + oy })) return false;
    }
  }
  return true;
}

export function smooth(g: Grid, pts: Pt[]): Pt[] {
  if (pts.length <= 2) return pts.slice();
  const out: Pt[] = [pts[0]];
  let anchor = 0;
  while (anchor < pts.length - 1) {
    let next = anchor + 1;
    for (let j = pts.length - 1; j > anchor + 1; j--) {
      if (lineOfSight(g, pts[anchor], pts[j])) {
        next = j;
        break;
      }
    }
    out.push(pts[next]);
    anchor = next;
  }
  return out;
}

export function polylineLength(pts: Pt[]) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

/** Point at distance `d` along a polyline, with heading (radians, plan coords). */
export function pointAlong(pts: Pt[], d: number): { p: Pt; heading: number } {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + L >= d || i === pts.length - 1) {
      const t = L === 0 ? 0 : Math.min(1, Math.max(0, (d - acc) / L));
      return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, heading: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    acc += L;
  }
  return { p: pts[pts.length - 1] ?? { x: 0, y: 0 }, heading: 0 };
}
