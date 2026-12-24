/**
 * Turns the floor plan into a buildable expo: for every stall it works out which sides face an aisle,
 * what kind of booth it is (shell scheme, raw-space build, tent display, open space) and lays out
 * the pieces (panels, posts, fascia, furniture, displays) as plain instance lists for instanced meshes.
 * Pure data, no three.js objects, so it is cheap to compute once and easy to test.
 */
import type { Stall } from "@/lib/types";
import type { ExpoIndex } from "@/lib/expo";
import { isWalkablePoint, type Grid } from "@/lib/nav/router";

export type Side = "n" | "s" | "e" | "w"; // n = top edge (min y), s = bottom (max y), w = left (min x), e = right (max x)
export type Kind = "shell" | "raw" | "tent" | "open";

export interface Inst {
  x: number; // plan metres, centre
  y: number; // plan metres, centre
  z: number; // height of the centre above the floor
  sx: number;
  sy: number; // vertical size
  sz: number;
  rot: number; // rotation about the vertical axis, radians
  color: string;
}

export interface BoothInfo {
  id: string;
  kind: Kind;
  open: Side[];
  front: Side;
  wallH: number;
  frontMid: { x: number; y: number; len: number };
  color: string; // brand colour, unique against neighbours
  tower?: { x: number; y: number; h: number; size: number };
}

export interface ExpoBuild {
  booths: BoothInfo[];
  carpets: Inst[];
  panels: Inst[];
  graphics: Inst[];
  posts: Inst[];
  fascia: Inst[];
  headers: Inst[];
  counters: Inst[];
  seats: Inst[];
  tables: Inst[];
  plinths: Inst[];
  tape: Inst[];
  tentPosts: Inst[];
  tentRoofs: Inst[];
  greens: Inst[];
  lamps: Inst[];
  goods: Inst[];
  platforms: Inst[];
  trims: Inst[];
  towers: Inst[];
}

// Strong, clearly different brand colours. Neighbouring stands never share one.
const BRANDS = [
  "#c8102e", "#0057b8", "#00843d", "#ff8200", "#6d2077", "#00a3ad", "#ffb81c", "#d50078",
  "#3a5dae", "#7a9a01", "#9b2335", "#008c95", "#e35205", "#4b306a", "#1c7c54", "#b5862b",
  "#005eb8", "#a4123f", "#2d6e7e", "#f4a300",
];

const CARPETS = ["#3c4048", "#34466b", "#5b3a3f", "#2f4f45", "#4a4a50", "#29384f", "#6a5a48"];
const GOODS = ["#d9cbb3", "#8e9aa8", "#b8b0a3", "#e6e1d8", "#9b8b78"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

function mix(hex: string, to: string, t: number) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const ch = (v: number, s: number) => (v >> s) & 255;
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, "0")}`;
}

function sideOpen(g: Grid, s: Stall, side: Side): number {
  const off = 0.7;
  let ok = 0;
  let n = 0;
  const along = side === "n" || side === "s" ? s.w : s.h;
  for (let t = 0.4; t < along - 0.3; t += 0.5) {
    const p =
      side === "n" ? { x: s.x + t, y: s.y - off } :
      side === "s" ? { x: s.x + t, y: s.y + s.h + off } :
      side === "w" ? { x: s.x - off, y: s.y + t } :
      { x: s.x + s.w + off, y: s.y + t };
    n++;
    if (isWalkablePoint(g, p)) ok++;
  }
  return n ? ok / n : 0;
}

function sideGeom(s: Stall, side: Side) {
  switch (side) {
    case "n": return { x: s.x + s.w / 2, y: s.y, len: s.w, rot: 0, nx: 0, ny: -1 };
    case "s": return { x: s.x + s.w / 2, y: s.y + s.h, len: s.w, rot: 0, nx: 0, ny: 1 };
    case "w": return { x: s.x, y: s.y + s.h / 2, len: s.h, rot: Math.PI / 2, nx: -1, ny: 0 };
    case "e": return { x: s.x + s.w, y: s.y + s.h / 2, len: s.h, rot: Math.PI / 2, nx: 1, ny: 0 };
  }
}

export function buildExpo(stalls: Stall[], ix: ExpoIndex, g: Grid): ExpoBuild {
  const out: ExpoBuild = {
    booths: [], carpets: [], panels: [], graphics: [], posts: [], fascia: [], headers: [], counters: [], seats: [],
    tables: [], plinths: [], tape: [], tentPosts: [], tentRoofs: [], greens: [], lamps: [], goods: [],
    platforms: [], trims: [], towers: [],
  };
  const SIDES: Side[] = ["n", "s", "w", "e"];
  const brandOf = assignBrands(stalls, ix);

  for (const s of stalls) {
    const r = hash(s.id);
    const ex = ix.exOf(s);
    const sector = ex?.sectors[0] ?? null;
    const secColor = ix.sectorOf(s)?.color ?? "#64748b";
    const scores = SIDES.map((sd) => ({ sd, v: sideOpen(g, s, sd) }));
    let open = scores.filter((x) => x.v >= 0.45).map((x) => x.sd);
    if (!open.length) open = [scores.sort((a, b) => b.v - a.v)[0].sd];
    const lenOf = (sd: Side) => (sd === "n" || sd === "s" ? s.w : s.h);
    const front = [...open].sort((a, b) => lenOf(b) - lenOf(a))[0];

    let kind: Kind;
    if (s.status === "available") kind = "open";
    else if (sector === "tents-structures" && s.area >= 18) kind = "tent";
    else if (s.area >= 40) kind = "raw";
    else kind = "shell";

    const wallH = kind === "raw" ? 3.6 : 2.5;
    const fg = sideGeom(s, front);
    void secColor;
    const brand = brandOf.get(s.id) ?? BRANDS[0];
    const booth: BoothInfo = { id: s.id, kind, open, front, wallH, frontMid: { x: fg.x, y: fg.y, len: fg.len }, color: brand };
    out.booths.push(booth);

    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;

    if (kind === "open") {
      const t = 0.08;
      out.tape.push(
        { x: cx, y: s.y + t / 2, z: 0.012, sx: s.w, sy: 0.01, sz: t, rot: 0, color: "#f2c200" },
        { x: cx, y: s.y + s.h - t / 2, z: 0.012, sx: s.w, sy: 0.01, sz: t, rot: 0, color: "#f2c200" },
        { x: s.x + t / 2, y: cy, z: 0.012, sx: t, sy: 0.01, sz: s.h, rot: 0, color: "#f2c200" },
        { x: s.x + s.w - t / 2, y: cy, z: 0.012, sx: t, sy: 0.01, sz: s.h, rot: 0, color: "#f2c200" },
      );
      continue;
    }

    // raised booth floor with a light edge, inset so a strip of hall floor shows between neighbours
    const g0 = 0.14;
    out.trims.push({ x: cx, y: cy, z: 0.04, sx: s.w - g0 * 2, sy: 0.08, sz: s.h - g0 * 2, rot: 0, color: "#ecebe6" });
    const carpet = mix(brand, "#16171b", kind === "shell" ? 0.45 : 0.55);
    out.platforms.push({ x: cx, y: cy, z: 0.09, sx: s.w - g0 * 2 - 0.12, sy: 0.04, sz: s.h - g0 * 2 - 0.12, rot: 0, color: carpet });
    void CARPETS;

    // walls on closed sides
    const closed = SIDES.filter((sd) => !open.includes(sd));
    const back = closed.length ? closed.sort((a, b) => lenOf(b) - lenOf(a))[0] : null;
    if (kind !== "tent") {
      for (const sd of SIDES) {
        if (open.includes(sd)) continue;
        const sg = sideGeom(s, sd);
        const inset = 0.04;
        const px = sg.x - sg.nx * inset;
        const py = sg.y - sg.ny * inset;
        out.panels.push({
          x: px, y: py, z: wallH / 2, sx: sg.len - 0.02, sy: wallH, sz: 0.06, rot: sg.rot,
          color: kind === "raw" ? brand : "#f3f2ee",
        });
        if (sd === back) {
          const gw = Math.min(sg.len * 0.8, kind === "raw" ? 9 : 2.6);
          out.graphics.push({
            x: px - sg.nx * 0.05, y: py - sg.ny * 0.05, z: kind === "raw" ? 1.9 : 1.55, sx: gw, sy: kind === "raw" ? 2.4 : 1.3, sz: 0.02, rot: sg.rot,
            color: kind === "raw" ? "#f7f6f2" : mix(brand, "#ffffff", 0.15),
          });
        }
        if (kind === "shell") {
          const n = Math.max(1, Math.round(sg.len));
          for (let k = 0; k <= n; k++) {
            const t = -sg.len / 2 + (sg.len * k) / n;
            const ox = sg.rot ? 0 : t;
            const oy = sg.rot ? t : 0;
            out.posts.push({ x: px + ox, y: py + oy, z: wallH / 2, sx: 0.05, sy: wallH + 0.02, sz: 0.05, rot: 0, color: "#c9ccd1" });
          }
        }
      }
    }

    // fascia / header sign
    if (kind === "shell") {
      for (const sd of open) {
        const sg = sideGeom(s, sd);
        out.fascia.push({ x: sg.x - sg.nx * 0.03, y: sg.y - sg.ny * 0.03, z: wallH - 0.15, sx: sg.len, sy: 0.32, sz: 0.04, rot: sg.rot, color: brand });
        // corner posts on the open side
        for (const t of [-sg.len / 2, sg.len / 2]) {
          out.posts.push({ x: sg.x - sg.nx * 0.03 + (sg.rot ? 0 : t), y: sg.y - sg.ny * 0.03 + (sg.rot ? t : 0), z: wallH / 2, sx: 0.05, sy: wallH, sz: 0.05, rot: 0, color: "#c9ccd1" });
        }
      }
    } else if (kind === "raw") {
      const len = Math.min(fg.len * 0.6, 8);
      out.headers.push({ x: fg.x - fg.nx * 1.2, y: fg.y - fg.ny * 1.2, z: 4.6, sx: len, sy: 1.0, sz: 0.25, rot: fg.rot, color: brand });
      // island and peninsula stands get a branded tower so they read as one stand from anywhere
      if (open.length >= 3) {
        const size = Math.min(2.2, Math.min(s.w, s.h) * 0.22);
        const tx = cx - fg.nx * 0 + (-fg.nx) * Math.min(s.w, s.h) * 0.18;
        const ty = cy + (-fg.ny) * Math.min(s.w, s.h) * 0.18;
        booth.tower = { x: tx, y: ty, h: 5.4, size };
        out.towers.push({ x: tx, y: ty, z: 2.7, sx: size, sy: 5.4, sz: size, rot: 0, color: brand });
        out.trims.push({ x: tx, y: ty, z: 5.45, sx: size + 0.1, sy: 0.1, sz: size + 0.1, rot: 0, color: "#ffffff" });
      }
      out.posts.push(
        { x: fg.x - fg.nx * 1.2 + (fg.rot ? 0 : -len / 2 + 0.2), y: fg.y - fg.ny * 1.2 + (fg.rot ? -len / 2 + 0.2 : 0), z: 2.05, sx: 0.12, sy: 4.1, sz: 0.12, rot: 0, color: "#9aa0a8" },
        { x: fg.x - fg.nx * 1.2 + (fg.rot ? 0 : len / 2 - 0.2), y: fg.y - fg.ny * 1.2 + (fg.rot ? len / 2 - 0.2 : 0), z: 2.05, sx: 0.12, sy: 4.1, sz: 0.12, rot: 0, color: "#9aa0a8" },
      );
    }

    // inside: reception counter near the front, a table with seats, product displays along the back
    const inward = { x: -fg.nx, y: -fg.ny };
    const depth = fg.rot ? s.w : s.h;
    const counterAt = { x: fg.x + inward.x * Math.min(0.9, depth * 0.3), y: fg.y + inward.y * Math.min(0.9, depth * 0.3) };
    const cOff = (r - 0.5) * fg.len * 0.4;
    out.counters.push({
      x: counterAt.x + (fg.rot ? 0 : cOff), y: counterAt.y + (fg.rot ? cOff : 0), z: 0.5,
      sx: fg.rot ? 0.55 : 1.1, sy: 1.0, sz: fg.rot ? 1.1 : 0.55, rot: 0, color: "#f5f4f0",
    });
    if (s.area >= 9) {
      const tAt = { x: cx + inward.x * depth * 0.12 - (fg.rot ? 0 : cOff), y: cy + inward.y * depth * 0.12 - (fg.rot ? cOff : 0) };
      out.tables.push({ x: tAt.x, y: tAt.y, z: 0.74, sx: 0.8, sy: 0.04, sz: 0.8, rot: 0, color: "#ece9e2" });
      out.tables.push({ x: tAt.x, y: tAt.y, z: 0.37, sx: 0.08, sy: 0.74, sz: 0.08, rot: 0, color: "#2b2d33" });
      const nSeats = kind === "raw" ? 4 : 2;
      for (let k = 0; k < nSeats; k++) {
        const a = (k / nSeats) * Math.PI * 2 + r;
        out.seats.push({ x: tAt.x + Math.cos(a) * 0.65, y: tAt.y + Math.sin(a) * 0.65, z: 0.23, sx: 0.44, sy: 0.46, sz: 0.44, rot: -a, color: kind === "raw" ? brand : "#2b2d33" });
        out.seats.push({ x: tAt.x + Math.cos(a) * 0.86, y: tAt.y + Math.sin(a) * 0.86, z: 0.68, sx: 0.06, sy: 0.5, sz: 0.42, rot: -a, color: kind === "raw" ? brand : "#2b2d33" });
      }
    }

    // sector-specific displays
    const backAt = { x: cx - inward.x * 0 + inward.x * depth * 0.32, y: cy + inward.y * depth * 0.32 };
    const along = fg.len;
    const nItems = Math.max(1, Math.min(6, Math.floor(along / 2)));
    for (let k = 0; k < nItems; k++) {
      const t = -along / 2 + (along * (k + 0.5)) / nItems;
      const ix2 = backAt.x + (fg.rot ? 0 : t * 0.85);
      const iy2 = backAt.y + (fg.rot ? t * 0.85 : 0);
      const hh = 0.6 + hash(s.id + k) * 0.5;
      switch (sector) {
        case "flowers-decor":
          out.plinths.push({ x: ix2, y: iy2, z: hh / 2, sx: 0.6, sy: hh, sz: 0.6, rot: 0, color: "#f1efe9" });
          for (let q = 0; q < 4; q++) {
            const a = q * 1.7 + k;
            out.greens.push({ x: ix2 + Math.cos(a) * 0.18, y: iy2 + Math.sin(a) * 0.18, z: hh + 0.25 + (q % 2) * 0.12, sx: 0.32, sy: 0.32, sz: 0.32, rot: 0, color: q % 2 ? "#3f7d4f" : ["#d94f7a", "#f2b134", "#f6f1ea", "#c63b4a"][(k + q) % 4] });
          }
          break;
        case "lighting-sfx":
          out.lamps.push({ x: ix2, y: iy2, z: 2.0 - (k % 2) * 0.35, sx: 0.36, sy: 0.36, sz: 0.36, rot: 0, color: ["#fff3c4", "#ffe08a", "#ffd0a8"][k % 3] });
          out.plinths.push({ x: ix2, y: iy2, z: 0.45, sx: 0.5, sy: 0.9, sz: 0.5, rot: 0, color: "#2b2d33" });
          break;
        case "carpets-flooring":
          out.goods.push({ x: ix2, y: iy2, z: 0.6, sx: 1.4, sy: 1.2, sz: 0.25, rot: fg.rot, color: ["#8c3b2f", "#2f4b6e", "#a7834d", "#5e2a4a"][k % 4] });
          break;
        case "cooling":
          out.goods.push({ x: ix2, y: iy2, z: 0.65, sx: 0.6, sy: 1.3, sz: 0.5, rot: fg.rot, color: "#eef1f4" });
          break;
        case "furniture":
          out.seats.push({ x: ix2, y: iy2, z: 0.25, sx: 1.6, sy: 0.5, sz: 0.8, rot: fg.rot, color: ["#6d4c3d", "#384a5c", "#8a7a64"][k % 3] });
          break;
        default:
          out.plinths.push({ x: ix2, y: iy2, z: hh / 2, sx: 0.55, sy: hh, sz: 0.55, rot: 0, color: "#f1efe9" });
          out.goods.push({ x: ix2, y: iy2, z: hh + 0.18, sx: 0.35, sy: 0.36, sz: 0.35, rot: r * 3, color: GOODS[(k + Math.floor(r * 5)) % GOODS.length] });
      }
    }

    // a real tent for tent and structure exhibitors
    if (kind === "tent") {
      const span = Math.min(s.w, s.h) - 1.2;
      const lengthT = Math.max(s.w, s.h) - 1.2;
      const alongX = s.w >= s.h;
      const eave = 2.6;
      const ridge = Math.min(2.2, span * 0.35);
      out.tentRoofs.push({ x: cx, y: cy, z: eave, sx: lengthT, sy: ridge, sz: span, rot: alongX ? 0 : Math.PI / 2, color: "#fbfaf6" });
      const hx = (alongX ? lengthT : span) / 2;
      const hy = (alongX ? span : lengthT) / 2;
      const nBays = Math.max(1, Math.round((alongX ? lengthT : lengthT) / 3));
      for (let k = 0; k <= nBays; k++) {
        const t = -1 + (2 * k) / nBays;
        if (alongX) {
          out.tentPosts.push({ x: cx + t * hx, y: cy - hy, z: eave / 2, sx: 0.09, sy: eave, sz: 0.09, rot: 0, color: "#d7dade" });
          out.tentPosts.push({ x: cx + t * hx, y: cy + hy, z: eave / 2, sx: 0.09, sy: eave, sz: 0.09, rot: 0, color: "#d7dade" });
        } else {
          out.tentPosts.push({ x: cx - hx, y: cy + t * hy, z: eave / 2, sx: 0.09, sy: eave, sz: 0.09, rot: 0, color: "#d7dade" });
          out.tentPosts.push({ x: cx + hx, y: cy + t * hy, z: eave / 2, sx: 0.09, sy: eave, sz: 0.09, rot: 0, color: "#d7dade" });
        }
      }
      // brand sign at the tent's front
      out.headers.push({ x: fg.x - fg.nx * 0.5, y: fg.y - fg.ny * 0.5, z: 3.4, sx: Math.min(fg.len * 0.5, 5), sy: 0.7, sz: 0.12, rot: fg.rot, color: brand });
      // coloured valance along both eaves
      const vx = alongX ? lengthT : span;
      const vy = alongX ? span : lengthT;
      if (alongX) {
        out.headers.push({ x: cx, y: cy - hy, z: eave - 0.15, sx: vx, sy: 0.32, sz: 0.04, rot: 0, color: brand });
        out.headers.push({ x: cx, y: cy + hy, z: eave - 0.15, sx: vx, sy: 0.32, sz: 0.04, rot: 0, color: brand });
      } else {
        out.headers.push({ x: cx - hx, y: cy, z: eave - 0.15, sx: 0.04, sy: 0.32, sz: vy, rot: 0, color: brand });
        out.headers.push({ x: cx + hx, y: cy, z: eave - 0.15, sx: 0.04, sy: 0.32, sz: vy, rot: 0, color: brand });
      }
    }
  }
  return out;
}

/** One brand colour per exhibitor; touching stands of different exhibitors always get different colours. */
function assignBrands(stalls: Stall[], ix: ExpoIndex) {
  const key = (s: Stall) => ix.exOf(s)?.id ?? `stall-${s.id}`;
  const groups = new Map<string, Stall[]>();
  for (const s of stalls) {
    if (s.status === "available") continue;
    const k = key(s);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(s);
  }
  const touch = (a: Stall, b: Stall) =>
    a.x - 2.5 < b.x + b.w && b.x - 2.5 < a.x + a.w && a.y - 2.5 < b.y + b.h && b.y - 2.5 < a.y + a.h;
  const keys = [...groups.keys()].sort((a, b) => hash(a) - hash(b));
  const color = new Map<string, number>();
  for (const k of keys) {
    const mine = groups.get(k)!;
    const used = new Set<number>();
    for (const [ok, ci] of color) {
      if (groups.get(ok)!.some((o) => mine.some((m) => touch(m, o)))) used.add(ci);
    }
    let ci = Math.floor(hash(k) * BRANDS.length);
    for (let t = 0; t < BRANDS.length && used.has(ci); t++) ci = (ci + 7) % BRANDS.length;
    color.set(k, ci);
  }
  const out = new Map<string, string>();
  for (const s of stalls) if (s.status !== "available") out.set(s.id, BRANDS[color.get(key(s))!]);
  return out;
}

/** Walkable spots for visitor figures, spread over the aisles (deterministic). */
export function visitorSpots(g: Grid, count: number) {
  const pts: { x: number; y: number; r: number; c: number }[] = [];
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let tries = 0;
  while (pts.length < count && tries < count * 60) {
    tries++;
    const c = Math.floor(rnd() * g.cols);
    const rr = Math.floor(rnd() * g.rows);
    if (!g.data[rr * g.cols + c]) continue;
    // keep clear of walls/stalls: all neighbours walkable
    let ok = true;
    for (let dr = -2; dr <= 2 && ok; dr++) for (let dc = -2; dc <= 2; dc++) if (!g.data[(rr + dr) * g.cols + c + dc]) { ok = false; break; }
    if (!ok) continue;
    pts.push({ x: g.x0 + (c + 0.5) * g.cell, y: g.y0 + (rr + 0.5) * g.cell, r: rnd() * Math.PI * 2, c: Math.floor(rnd() * 1000) });
  }
  return pts;
}
