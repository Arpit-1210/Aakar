"use client";
import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { Stall, Point } from "@/lib/types";
import type { ExpoIndex } from "@/lib/expo";
import { AVAILABLE_COLOR } from "@/lib/expo";
import { venue } from "@/lib/venue";

export interface MapHandle {
  focusBox: (x: number, y: number, w: number, h: number, pad?: number) => void;
  focusPoints: (pts: Point[], pad?: number) => void;
  reset: () => void;
  zoomBy: (f: number) => void;
}

interface Props {
  stalls: Stall[];
  ix: ExpoIndex;
  selectedId: string | null;
  matchIds: Set<string> | null; // null = no filter
  route: Point[] | null;
  here: Point | null;
  dest: Point | null;
  onStallTap: (id: string) => void;
  onAmenityTap?: (id: string) => void;
  onEmptyTap?: (p: Point) => void;
}

type View = { x: number; y: number; w: number; h: number };

const [BX0, BY0, BX1, BY1] = venue.bounds;
const FULL: View = { x: BX0 - 4, y: BY0 - 34, w: BX1 - BX0 + 8, h: BY1 - BY0 + 44 };

const KIND_STYLE: Record<string, { fill: string; text: string; tag: string }> = {
  washroom: { fill: "#5ec4cf", text: "#0b3b40", tag: "WC" },
  food: { fill: "#f6a04d", text: "#3d1d00", tag: "FOOD" },
  storage: { fill: "#d9ecf5", text: "#24465a", tag: "STORE" },
  office: { fill: "#5ec4cf", text: "#0b3b40", tag: "OFFICE" },
  service: { fill: "#cfcfcf", text: "#333", tag: "" },
};

function fitView(box: View, aspect: number): View {
  // expand box to container aspect (aspect = width/height)
  let { x, y, w, h } = box;
  if (w / h > aspect) {
    const nh = w / aspect;
    y -= (nh - h) / 2;
    h = nh;
  } else {
    const nw = h * aspect;
    x -= (nw - w) / 2;
    w = nw;
  }
  return { x, y, w, h };
}

const StallLayer = memo(function StallLayer({
  stalls,
  ix,
  selectedId,
  matchIds,
  detail,
}: {
  stalls: Stall[];
  ix: ExpoIndex;
  selectedId: string | null;
  matchIds: Set<string> | null;
  detail: 0 | 1 | 2;
}) {
  return (
    <g>
      {stalls.map((s) => {
        const sec = ix.sectorOf(s);
        const ex = ix.exOf(s);
        const avail = s.status === "available";
        const matched = !matchIds || matchIds.has(s.id);
        const selected = s.id === selectedId;
        const base = avail ? AVAILABLE_COLOR : sec?.color ?? "#94a3b8";
        const fill = selected ? "#b4234b" : matchIds && matched ? base : avail ? "#fff3a8" : `${base}33`;
        const minSide = Math.min(s.w, s.h);
        const numSize = Math.min(1.25, Math.max(0.55, minSide * 0.28));
        const vertical = s.h > s.w * 1.6 && s.w < 4.5;
        const name = ex?.name ?? "";
        const maxChars = Math.floor(((vertical ? s.h : s.w) * 0.9) / (numSize * 0.55));
        const label = name.length > maxChars ? name.slice(0, Math.max(3, maxChars - 1)) + "…" : name;
        const cx = s.x + s.w / 2;
        const cy = s.y + s.h / 2;
        return (
          <g key={s.id} data-stall={s.id} opacity={matched ? 1 : 0.28} style={{ cursor: "pointer" }}>
            <rect
              x={s.x}
              y={s.y}
              width={s.w}
              height={s.h}
              fill={fill}
              stroke={selected ? "#8f1a3a" : "#6b7080"}
              strokeWidth={selected ? 0.35 : matchIds && matched ? 0.22 : 0.1}
              strokeDasharray={avail && !selected ? "0.5 0.3" : undefined}
            />
            {s.premium && !selected && <path d={`M${s.x + s.w - 1.1} ${s.y + s.h} L${s.x + s.w} ${s.y + s.h - 1.1} L${s.x + s.w} ${s.y + s.h} Z`} fill="#b4234b" />}
            {detail >= 1 && (
              <text
                x={cx}
                y={detail >= 2 && label ? (vertical ? cy : s.y + Math.min(s.h * 0.35, numSize * 1.6)) : cy}
                fontSize={numSize}
                textAnchor="middle"
                dominantBaseline="central"
                className="stallno"
                fill={selected ? "#ffffff" : "#14182b"}
                transform={vertical && detail >= 2 && label ? `rotate(-90 ${cx} ${cy}) translate(0 ${-numSize * 0.7})` : undefined}
                pointerEvents="none"
              >
                {s.numbers[0]}
              </text>
            )}
            {detail >= 2 && label && (
              <text
                x={cx}
                y={vertical ? cy : s.y + Math.min(s.h * 0.35, numSize * 1.6) + numSize * 1.15}
                fontSize={numSize * 0.62}
                textAnchor="middle"
                dominantBaseline="central"
                fill={selected ? "#fbe6ec" : "#3d4252"}
                fontWeight={600}
                transform={vertical ? `rotate(-90 ${cx} ${cy}) translate(0 ${numSize * 0.55})` : undefined}
                pointerEvents="none"
              >
                {label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
});

const StaticLayer = memo(function StaticLayer({ detail }: { detail: 0 | 1 | 2 }) {
  return (
    <g pointerEvents="none">
      {Object.entries(venue.regions).map(([k, [x0, y0, x1, y1]]) => (
        <rect key={k} x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={k === "reg" ? "#e3efe6" : "#fbfbf9"} />
      ))}
      <rect x={BX0 - 50} y={BY0 - 50} width={BX1 - BX0 + 100} height={BY1 - BY0 + 100} fill="url(#grid10)" />
      {detail >= 1 && <rect x={BX0} y={BY0} width={BX1 - BX0} height={BY1 - BY0} fill="url(#grid1)" />}
      {/* SFX demo zone */}
      <rect x={39.6} y={71.8} width={51} height={35.1} fill="#d6ecfa" opacity={0.7} />
      {venue.halls.map((h) => (
        <text
          key={h.id}
          x={h.label[0]}
          y={h.label[1]}
          fontSize={3.2}
          textAnchor="middle"
          fontWeight={800}
          fill="#14182b"
          opacity={0.14}
        >
          {h.name.toUpperCase()}
        </text>
      ))}
      <text x={173.9} y={180} fontSize={2.6} textAnchor="middle" className="display" fill="#1e6b3a" opacity={0.75}>
        REGISTRATION
      </text>
      <text x={65} y={92} fontSize={2.2} textAnchor="middle" className="display" fill="#1f6fa8" opacity={0.6}>
        SFX · DEMO ALLOWED
      </text>
      {venue.walls.map((w, i) => (
        <line key={i} x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} stroke="#3d4252" strokeWidth={0.26} strokeLinecap="round" />
      ))}
      <line x1={146.1} y1={167.2} x2={201.6} y2={167.2} stroke="#b4234b" strokeWidth={0.5} strokeDasharray="1 0.6" />
      {venue.gates.map((g) => (
        <g key={g.id}>
          <rect x={g.x - 1.6} y={g.y - 0.8} width={3.2} height={1.6} rx={0.3} fill={g.kind === "entry" ? "#15803d" : "#b91c1c"} />
          {detail >= 1 && (
            <text x={g.x} y={g.y} fontSize={0.8} textAnchor="middle" dominantBaseline="central" fill="#fff" fontWeight={700}>
              {g.kind === "entry" ? "IN/OUT" : "EXIT"}
            </text>
          )}
        </g>
      ))}
    </g>
  );
});

export const VenueMap = forwardRef<MapHandle, Props>(function VenueMap(
  { stalls, ix, selectedId, matchIds, route, here, dest, onStallTap, onAmenityTap, onEmptyTap },
  ref,
) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View>(FULL);
  const viewRef = useRef(view);
  viewRef.current = view;
  const anim = useRef<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const aspect = size.w / size.h;
  const vb = useMemo(() => fitView(view, aspect), [view, aspect]);
  const scale = size.w / vb.w; // px per metre
  const detail: 0 | 1 | 2 = scale > 9 ? 2 : scale > 3.6 ? 1 : 0;

  const animateTo = useCallback(
    (target: View) => {
      if (anim.current) cancelAnimationFrame(anim.current);
      const from = fitView(viewRef.current, aspect);
      const to = fitView(target, aspect);
      const t0 = performance.now();
      const D = 420;
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / D);
        const e = 1 - Math.pow(1 - k, 3);
        setView({
          x: from.x + (to.x - from.x) * e,
          y: from.y + (to.y - from.y) * e,
          w: from.w + (to.w - from.w) * e,
          h: from.h + (to.h - from.h) * e,
        });
        if (k < 1) anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [aspect],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusBox: (x, y, w, h, pad = 14) => animateTo({ x: x - pad, y: y - pad - (h + pad * 2) * 0.2, w: w + pad * 2, h: (h + pad * 2) * 1.6 }),
      focusPoints: (pts, pad = 8) => {
        if (!pts.length) return;
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        // leave room for the search bar on top and the route sheet at the bottom
        const h = Math.max(20, y1 - y0 + pad * 2);
        animateTo({ x: x0 - pad, y: y0 - pad - h * 0.25, w: Math.max(20, x1 - x0 + pad * 2), h: h * 1.75 });
      },
      reset: () => animateTo(FULL),
      zoomBy: (f) => {
        const v = fitView(viewRef.current, aspect);
        const nw = Math.min(FULL.w * 1.6, Math.max(12, v.w / f));
        const nh = nw / aspect;
        animateTo({ x: v.x + (v.w - nw) / 2, y: v.y + (v.h - nh) / 2, w: nw, h: nh });
      },
    }),
    [animateTo, aspect],
  );

  // ---- gestures
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; startView: View; startPts: { x: number; y: number }[] } | null>(null);

  const toWorld = (cx: number, cy: number, v: View) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: v.x + ((cx - r.left) / r.width) * v.w, y: v.y + ((cy - r.top) / r.height) * v.h };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (anim.current) cancelAnimationFrame(anim.current);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { moved: gesture.current?.moved ?? 0, startView: fitView(viewRef.current, aspect), startPts: [...pointers.current.values()] };
    if (pointers.current.size === 1) gesture.current.moved = 0;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    const sv = g.startView;
    const r = svg.current!.getBoundingClientRect();
    const k = sv.w / r.width;
    if (pts.length === 1 && g.startPts.length === 1) {
      const dx = pts[0].x - g.startPts[0].x;
      const dy = pts[0].y - g.startPts[0].y;
      g.moved = Math.max(g.moved, Math.hypot(dx, dy));
      setView({ ...sv, x: sv.x - dx * k, y: sv.y - dy * k });
    } else if (pts.length >= 2 && g.startPts.length >= 2) {
      const d0 = Math.hypot(g.startPts[0].x - g.startPts[1].x, g.startPts[0].y - g.startPts[1].y);
      const d1 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const m0 = { x: (g.startPts[0].x + g.startPts[1].x) / 2, y: (g.startPts[0].y + g.startPts[1].y) / 2 };
      const m1 = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      g.moved = 99;
      const f = d1 / Math.max(d0, 1);
      const nw = Math.min(FULL.w * 1.6, Math.max(10, sv.w / f));
      const nh = nw / aspect;
      const anchor = { x: sv.x + ((m0.x - r.left) / r.width) * sv.w, y: sv.y + ((m0.y - r.top) / r.height) * sv.h };
      setView({ x: anchor.x - ((m1.x - r.left) / r.width) * nw, y: anchor.y - ((m1.y - r.top) / r.height) * nh, w: nw, h: nh });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const wasTap = pointers.current.size === 1 && g && g.moved < 6;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0 && g) {
      g.startView = fitView(viewRef.current, aspect);
      g.startPts = [...pointers.current.values()];
      return;
    }
    if (wasTap) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const stallEl = el?.closest("[data-stall]");
      const amEl = el?.closest("[data-amenity]");
      if (stallEl) onStallTap(stallEl.getAttribute("data-stall")!);
      else if (amEl && onAmenityTap) onAmenityTap(amEl.getAttribute("data-amenity")!);
      else if (onEmptyTap) onEmptyTap(toWorld(e.clientX, e.clientY, fitView(viewRef.current, aspect)));
    }
    gesture.current = null;
  };

  const onWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      if (anim.current) cancelAnimationFrame(anim.current);
      const v = fitView(viewRef.current, aspect);
      const f = Math.exp(-e.deltaY * 0.0015);
      const nw = Math.min(FULL.w * 1.6, Math.max(10, v.w / f));
      const nh = nw / aspect;
      const r = svg.current!.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const wx = v.x + px * v.w;
      const wy = v.y + py * v.h;
      setView({ x: wx - px * nw, y: wy - py * nh, w: nw, h: nh });
    },
    [aspect],
  );
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  const routeD = route && route.length > 1 ? "M" + route.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" L") : null;
  const markerR = Math.max(0.9, 7 / scale);

  return (
    <div ref={wrap} className="relative h-full w-full touch-none select-none overflow-hidden bg-[#ecebe7]">
      <svg
        ref={svg}
        className="h-full w-full"
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="img"
        aria-label="Interactive floor plan of AAKAR 2027, Halls 9 to 17"
      >
        <defs>
          <pattern id="grid1" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M1 0H0V1" fill="none" stroke="#17152b" strokeOpacity="0.06" strokeWidth="0.04" />
          </pattern>
          <pattern id="grid10" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M10 0H0V10" fill="none" stroke="#17152b" strokeOpacity="0.08" strokeWidth="0.08" />
          </pattern>
        </defs>
        <StaticLayer detail={detail} />
        <g>
          {venue.amenities
            .filter((a) => KIND_STYLE[a.kind])
            .map((a) => {
              const st = KIND_STYLE[a.kind];
              const [x0, y0, x1, y1] = a.box;
              const big = x1 - x0 > 12;
              return (
                <g key={a.id} data-amenity={a.id} style={{ cursor: "pointer" }}>
                  <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={st.fill} stroke="#6b7080" strokeWidth={0.1} />
                  {(detail >= 1 || big) && (
                    <text
                      x={(x0 + x1) / 2}
                      y={(y0 + y1) / 2}
                      fontSize={big ? 1.8 : Math.min(1, (x1 - x0) / 4)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={st.text}
                      fontWeight={800}
                      pointerEvents="none"
                    >
                      {big ? a.name.toUpperCase() : st.tag}
                    </text>
                  )}
                </g>
              );
            })}
        </g>
        <StallLayer stalls={stalls} ix={ix} selectedId={selectedId} matchIds={matchIds} detail={detail} />
        {routeD && (
          <g pointerEvents="none">
            <path d={routeD} fill="none" stroke="#fffdf8" strokeWidth={Math.max(1.3, 11 / scale)} strokeLinecap="round" strokeLinejoin="round" />
            <path d={routeD} fill="none" stroke="#b4234b" strokeWidth={Math.max(0.8, 6 / scale)} strokeLinecap="round" strokeLinejoin="round" />
            <path
              d={routeD}
              fill="none"
              stroke="#fffdf8"
              strokeWidth={Math.max(0.25, 2 / scale)}
              strokeDasharray={`${Math.max(0.5, 4 / scale)} ${Math.max(1.5, 12 / scale)}`}
              strokeLinecap="round"
              className="animate-dash"
              style={{ animationDuration: "0.9s" }}
            />
          </g>
        )}
        {dest && (
          <g pointerEvents="none" transform={`translate(${dest.x} ${dest.y}) scale(${markerR / 1.2})`}>
            <path d="M0 0 C-1.6 -2 -2.2 -3 -2.2 -4.1 A2.2 2.2 0 1 1 2.2 -4.1 C2.2 -3 1.6 -2 0 0Z" fill="#b4234b" stroke="#ffffff" strokeWidth={0.3} />
            <circle cx={0} cy={-4.1} r={0.8} fill="#fffdf8" />
          </g>
        )}
        {here && (
          <g pointerEvents="none" transform={`translate(${here.x} ${here.y})`}>
            <circle r={markerR * 1.1} fill="#2563eb" opacity={0.25} className="animate-pulse-ring" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
            <circle r={markerR * 0.75} fill="#2563eb" stroke="#fffdf8" strokeWidth={markerR * 0.28} />
          </g>
        )}
      </svg>
    </div>
  );
});
