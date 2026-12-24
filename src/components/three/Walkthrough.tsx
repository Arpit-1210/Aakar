"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MapControls, Line } from "@react-three/drei";
import * as THREE from "three";
import { ArrowLeft, Box, Footprints, Info, Map as MapIcon, Navigation, Pause, Play, Plane, Search, X } from "lucide-react";
import type { ExpoData, Place, Point } from "@/lib/types";
import { indexData } from "@/lib/expo";
import { buildSearchDocs, makeSearcher, type SearchDoc } from "@/lib/search";
import { resolvePlace } from "@/lib/places";
import { routeBetween, getGrid } from "@/lib/nav/useRouter";
import { isWalkablePoint, pointAlong } from "@/lib/nav/router";
import { fmtDist, walkMinutes } from "@/lib/nav/directions";
import { getHere, paramToPlace, placeToParam } from "@/lib/here";
import { track } from "@/lib/analytics";
import { venue } from "@/lib/venue";
import { ExpoScene, W } from "./ExpoScene";

const BOOTH_H = 2.6;
const EYE = 1.6;

type Mode = "fly" | "walk";

// ---------------------------------------------------------------- markers
function RouteLine({ pts }: { pts: Point[] }) {
  const v = useMemo(() => pts.map((p) => W(p.x, p.y, 0.12)), [pts]);
  if (v.length < 2) return null;
  return (
    <group>
      <Line points={v} color="#fffdf8" lineWidth={9} />
      <Line points={v.map((p) => p.clone().setY(0.14))} color="#b4234b" lineWidth={5} />
    </group>
  );
}

function Pin({ p, color = "#b4234b" }: { p: Point; color?: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = BOOTH_H + 4.2 + Math.sin(clock.elapsedTime * 2.4) * 0.35;
  });
  const w = W(p.x, p.y);
  return (
    <group ref={ref} position={[w.x, BOOTH_H + 2.4, w.z]}>
      <mesh rotation-x={Math.PI}>
        <coneGeometry args={[0.7, 1.6, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <sphereGeometry args={[0.72, 20, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function HereMarker({ p }: { p: Point }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const k = (clock.elapsedTime % 1.6) / 1.6;
    if (ring.current) {
      ring.current.scale.setScalar(1 + k * 2.2);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k);
    }
  });
  const w = W(p.x, p.y);
  return (
    <group position={[w.x, 0, w.z]}>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.45, 0.45, 1.8, 24]} />
        <meshStandardMaterial color="#2563eb" />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.7, 0.95, 40]} />
        <meshBasicMaterial color="#2563eb" transparent />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- camera rigs
interface WalkInput {
  forward: number;
  strafe: number;
}

function WalkRig({
  start,
  input,
  focus,
  route,
  autoplay,
  speed,
  onProgress,
}: {
  start: { p: Point; heading: number };
  input: React.MutableRefObject<WalkInput>;
  focus: React.MutableRefObject<THREE.Vector3>;
  route: Point[] | null;
  autoplay: boolean;
  speed: number;
  onProgress: (d: number) => void;
}) {
  const { camera, gl } = useThree();
  const yaw = useRef(-start.heading - Math.PI / 2);
  const pitch = useRef(-0.05);
  const pos = useRef(new THREE.Vector2(start.p.x, start.p.y));
  const dist = useRef(0);
  const keys = useRef(new Set<string>());

  useEffect(() => {
    pos.current.set(start.p.x, start.p.y);
    yaw.current = -start.heading - Math.PI / 2;
    dist.current = 0;
  }, [start]);

  useEffect(() => {
    const el = gl.domElement;
    let drag: { x: number; y: number; id: number } | null = null;
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      yaw.current -= (e.clientX - drag.x) * 0.005;
      pitch.current = Math.max(-1.2, Math.min(1.0, pitch.current - (e.clientY - drag.y) * 0.004));
      drag.x = e.clientX;
      drag.y = e.clientY;
    };
    const up = () => (drag = null);
    const kd = (e: KeyboardEvent) => keys.current.add(e.key.toLowerCase());
    const ku = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [gl]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = getGrid();
    if (autoplay && route && route.length > 1) {
      dist.current += 1.4 * speed * dt;
      const { p, heading } = pointAlong(route, dist.current);
      pos.current.set(p.x, p.y);
      const target = -heading - Math.PI / 2;
      let diff = target - yaw.current;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      yaw.current += diff * Math.min(1, dt * 3.5);
      pitch.current += (-0.08 - pitch.current) * Math.min(1, dt * 2);
      onProgress(dist.current);
    } else {
      const k = keys.current;
      let f = input.current.forward + (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
      let s = input.current.strafe + (k.has("d") ? 1 : 0) - (k.has("a") ? 1 : 0);
      if (k.has("arrowleft")) yaw.current += dt * 1.8;
      if (k.has("arrowright")) yaw.current -= dt * 1.8;
      f = Math.max(-1, Math.min(1, f));
      s = Math.max(-1, Math.min(1, s));
      if (f || s) {
        const sp = (k.has("shift") ? 6 : 3) * dt;
        const fx = -Math.sin(yaw.current);
        const fz = -Math.cos(yaw.current);
        const nx = pos.current.x + (fx * f + -fz * s) * sp;
        const ny = pos.current.y + (fz * f + fx * s) * sp;
        // slide along walls: try both axes separately
        if (isWalkablePoint(g, { x: nx, y: ny })) pos.current.set(nx, ny);
        else if (isWalkablePoint(g, { x: nx, y: pos.current.y })) pos.current.x = nx;
        else if (isWalkablePoint(g, { x: pos.current.x, y: ny })) pos.current.y = ny;
      }
    }
    const w = W(pos.current.x, pos.current.y, EYE);
    camera.position.copy(w);
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch.current, yaw.current, 0);
    focus.current.set(w.x, 0, w.z);
  });
  return null;
}

function FlyRig({ target, focus, overview }: { target: THREE.Vector3; focus: React.MutableRefObject<THREE.Vector3>; overview: boolean }) {
  const ctl = useRef<React.ComponentRef<typeof MapControls>>(null);
  const { camera } = useThree();
  const goal = useRef<{ t: THREE.Vector3; c: THREE.Vector3; k: number } | null>(null);
  useEffect(() => {
    const t = target.clone();
    const c = t.clone().add(overview ? new THREE.Vector3(-40, 120, 120) : new THREE.Vector3(18, 26, 30));
    if (overview) t.set(-20, 0, 0);
    goal.current = { t, c, k: 0 };
  }, [target, overview]);
  useFrame((_, dt) => {
    const c = ctl.current;
    if (!c) return;
    if (goal.current && goal.current.k < 1) {
      goal.current.k = Math.min(1, goal.current.k + dt * 1.4);
      const e = 1 - Math.pow(1 - goal.current.k, 3);
      c.target.lerp(goal.current.t, e);
      camera.position.lerp(goal.current.c, e * 0.5);
      c.update();
    }
    focus.current.copy(c.target);
  });
  return (
    <MapControls
      ref={ctl}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      maxPolarAngle={Math.PI / 2.15}
      minDistance={6}
      maxDistance={320}
      screenSpacePanning={false}
    />
  );
}

// ---------------------------------------------------------------- joystick
function Joystick({ input }: { input: React.MutableRefObject<WalkInput> }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const base = useRef<HTMLDivElement>(null);
  const R = 44;
  const update = (cx: number, cy: number) => {
    const r = base.current!.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2);
    let dy = cy - (r.top + r.height / 2);
    const L = Math.hypot(dx, dy);
    if (L > R) {
      dx = (dx / L) * R;
      dy = (dy / L) * R;
    }
    setKnob({ x: dx, y: dy });
    input.current = { forward: -dy / R, strafe: dx / R };
  };
  const end = () => {
    setKnob({ x: 0, y: 0 });
    input.current = { forward: 0, strafe: 0 };
  };
  return (
    <div
      ref={base}
      className="relative h-28 w-28 touch-none rounded-full border border-line bg-card/80 backdrop-blur"
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.target as Element).setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => e.buttons && update(e.clientX, e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Move joystick"
    >
      <div
        className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-line bg-sign shadow"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

// ---------------------------------------------------------------- page component
export function Walkthrough({ data }: { data: ExpoData }) {
  const ix = useMemo(() => indexData(data), [data]);
  const docs = useMemo(() => buildSearchDocs(data), [data]);
  const search = useMemo(() => makeSearcher(docs), [docs]);
  const params = useSearchParams();

  const [mode, setMode] = useState<Mode>("fly");
  const [from, setFrom] = useState<Place>({ type: "start" });
  const [to, setTo] = useState<Place | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [routeOn, setRouteOn] = useState(false);
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [progress, setProgress] = useState(0);
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [help, setHelp] = useState(true);
  const input = useRef<WalkInput>({ forward: 0, strafe: 0 });
  const focus = useRef(new THREE.Vector3());

  useEffect(() => {
    const f = paramToPlace(params.get("from")) ?? getHere();
    setFrom(f);
    const t = paramToPlace(params.get("to"));
    if (t) {
      setTo(t);
      if (t.type === "stall") setSelected(ix.findStall(t.id)?.id ?? null);
      if (params.get("walk") === "1") {
        setRouteOn(true);
        setMode("walk");
        setAuto(true);
      }
    }
    track("view_3d", { stall_id: t?.type === "stall" ? t.id : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromR = useMemo(() => resolvePlace(from, ix), [from, ix]);
  const toR = useMemo(() => (to ? resolvePlace(to, ix) : null), [to, ix]);
  const route = useMemo(() => (routeOn && fromR && toR ? routeBetween(fromR, toR) : null), [routeOn, fromR, toR]);

  const startPose = useMemo(() => {
    if (route && route.points.length > 1) {
      const a = route.points[0];
      const b = route.points[1];
      return { p: a, heading: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    const p = fromR?.point ?? { x: venue.start.x, y: venue.start.y };
    const g = getGrid();
    let q2 = p;
    if (!isWalkablePoint(g, p)) {
      // nudge out of stalls
      for (let r = 1; r < 20 && !isWalkablePoint(g, q2); r++)
        for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
          const c = { x: p.x + dx * 0.5, y: p.y + dy * 0.5 };
          if (isWalkablePoint(g, c)) {
            q2 = c;
            break;
          }
        }
    }
    return { p: q2, heading: -Math.PI / 2 };
  }, [route, fromR]);

  // ?look=x,y points the camera at a spot of the plan without selecting anything
  const look = useMemo(() => {
    const v = params.get("look")?.split(",").map(Number);
    return v && v.length === 2 && v.every(Number.isFinite) ? { x: v[0], y: v[1] } : null;
  }, [params]);
  const flyTarget = useMemo(() => {
    const p = toR?.point ?? look ?? fromR?.point ?? { x: venue.start.x, y: venue.start.y };
    return W(p.x, p.y);
  }, [toR, fromR, look]);

  const selStall = selected ? ix.stallById.get(selected) ?? null : null;
  const selEx = selStall ? ix.exOf(selStall) : null;

  const pick = useCallback(
    (id: string) => {
      setSelected(id);
      setTo({ type: "stall", id });
      setRouteOn(false);
      setAuto(false);
    },
    [],
  );

  const pickDoc = (d: SearchDoc) => {
    setSearchOpen(false);
    setQ("");
    if (d.kind === "exhibitor" && d.stallIds[0]) pick(d.stallIds[0]);
    else if (d.kind === "stall") pick(d.stallId);
    else if (d.kind === "amenity") {
      setSelected(null);
      setTo({ type: "amenity", id: d.amenityId });
    }
  };

  const total = route?.distance ?? 0;
  useEffect(() => {
    if (auto && route && progress >= route.distance) setAuto(false);
  }, [progress, auto, route]);

  const suggestions = q.trim() ? search(q, 6) : [];
  const mapHref = to ? `/map?${to.type === "amenity" ? "amenity=" + to.id : "stall=" + encodeURIComponent(placeToParam(to).replace(/^stall:/, ""))}${routeOn ? "&go=1" : ""}` : "/map";

  return (
    <div className="relative h-[calc(100dvh-56px-64px)] overflow-hidden bg-[#e9e3d6] md:h-[calc(100dvh-56px)]">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [W(173.9, 186).x + 30, 60, W(173.9, 186).z + 60], fov: 55, near: 0.1, far: 900 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onPointerMissed={() => setSelected((s) => (mode === "fly" ? null : s))}
      >
        <color attach="background" args={[mode === "walk" ? "#e4e6e8" : "#dcdfe2"]} />
        <fog attach="fog" args={[mode === "walk" ? "#e4e6e8" : "#dcdfe2", mode === "walk" ? 40 : 160, mode === "walk" ? 140 : 420]} />
        <hemisphereLight args={["#ffffff", "#8c867b", 0.55]} />
        <ambientLight intensity={0.45} />
        <directionalLight
          position={[50, 140, 70]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[4096, 4096]}
          shadow-bias={-0.0004}
          shadow-camera-left={-130}
          shadow-camera-right={130}
          shadow-camera-top={150}
          shadow-camera-bottom={-150}
          shadow-camera-far={400}
        />
        <Suspense fallback={null}>
          <ExpoScene data={data} ix={ix} selectedId={selected} onPick={pick} walk={mode === "walk"} focus={focus} />
          {route && <RouteLine pts={route.points} />}
          {toR && <Pin p={route ? route.points[route.points.length - 1] : toR.point} />}
          {fromR && mode === "fly" && !look && <HereMarker p={fromR.point} />}
        </Suspense>
        {mode === "fly" ? (
          <FlyRig target={flyTarget} focus={focus} overview={!toR && !look} />
        ) : (
          <WalkRig
            start={startPose}
            input={input}
            focus={focus}
            route={route?.points ?? null}
            autoplay={auto}
            speed={speed}
            onProgress={setProgress}
          />
        )}
      </Canvas>

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-3">
        <Link href={mapHref} className="btn btn-ghost pointer-events-auto !p-2.5" aria-label="Back to map"><ArrowLeft className="h-4 w-4" /></Link>
        <div className="pointer-events-auto relative max-w-md flex-1">
          <div className="sign flex items-center gap-2 px-3">
            <Search className="h-4 w-4" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Jump to a stall or company"
              className="h-10 w-full bg-transparent text-sm outline-none"
              aria-label="Search in 3D"
            />
          </div>
          {searchOpen && suggestions.length > 0 && (
            <ul className="sign absolute inset-x-0 top-[calc(100%+6px)] py-1">
              {suggestions.map((d) => (
                <li key={d.key}>
                  <button className="block w-full px-3 py-2 text-left text-sm hover:bg-paper-2" onClick={() => pickDoc(d)}>
                    <b>{d.title}</b>
                    <span className="block truncate text-xs text-mute">{d.sub}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="sign pointer-events-auto flex overflow-hidden !p-0">
          <button onClick={() => { setMode("fly"); setAuto(false); }} className={`flex items-center gap-1.5 px-3 py-2 text-sm font-bold ${mode === "fly" ? "bg-ink text-paper" : ""}`}>
            <Plane className="h-4 w-4" /> <span className="hidden sm:inline">Fly</span>
          </button>
          <button onClick={() => setMode("walk")} className={`flex items-center gap-1.5 px-3 py-2 text-sm font-bold ${mode === "walk" ? "bg-ink text-paper" : ""}`}>
            <Footprints className="h-4 w-4" /> <span className="hidden sm:inline">Walk</span>
          </button>
        </div>
      </div>

      {help && (
        <div className="absolute left-3 top-16 max-w-[260px] rounded border border-line bg-card/95 p-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <b>{mode === "fly" ? "Fly mode" : "Walk mode"}</b>
            <button onClick={() => setHelp(false)} aria-label="Hide tips"><X className="h-3.5 w-3.5" /></button>
          </div>
          {mode === "fly" ? (
            <p className="mt-1 text-ink-2">Drag to pan, pinch or scroll to zoom, two-finger drag (or right-drag) to tilt. Tap any stall.</p>
          ) : (
            <p className="mt-1 text-ink-2">Use the joystick (or W A S D) to walk, drag the view to look around. Walls and stalls block you, just like the real aisles.</p>
          )}
        </div>
      )}

      {/* walk joystick */}
      {mode === "walk" && !auto && (
        <div className="absolute bottom-4 left-4">
          <Joystick input={input} />
        </div>
      )}

      {/* bottom panel */}
      <div className="absolute bottom-3 right-3 w-[min(420px,calc(100%-1.5rem))] md:w-[420px]" style={mode === "walk" && !auto ? { width: "min(420px, calc(100% - 9.5rem))" } : undefined}>
        {route && routeOn ? (
          <div className="sign overflow-hidden">
            <div className="flex items-center gap-3 bg-sign px-4 py-2.5">
              <Navigation className="h-5 w-5" />
              <div className="min-w-0 flex-1">
                <div className="display text-lg">{walkMinutes(total)} min · {fmtDist(total)}</div>
                <div className="truncate text-xs font-medium">{fromR?.short} → {toR?.label}</div>
              </div>
              <button onClick={() => { setRouteOn(false); setAuto(false); }} aria-label="Stop route"><X className="h-5 w-5" /></button>
            </div>
            <div className="h-1.5 bg-paper-2">
              <div className="h-full bg-rose transition-[width]" style={{ width: `${Math.min(100, (progress / Math.max(total, 1)) * 100)}%` }} />
            </div>
            <div className="flex items-center gap-2 p-3">
              <button
                className="btn btn-ink flex-1"
                onClick={() => {
                  if (!auto && progress >= total - 0.5) setProgress(0);
                  setMode("walk");
                  setAuto(!auto);
                }}
              >
                {auto ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {auto ? "Pause" : progress > 0 && progress < total ? "Resume walk" : "Play walk"}
              </button>
              <div className="flex overflow-hidden rounded border border-line text-xs font-bold">
                {[1, 2, 4].map((s) => (
                  <button key={s} onClick={() => setSpeed(s)} className={`px-2.5 py-2 ${speed === s ? "bg-sign" : "bg-card"}`}>{s}×</button>
                ))}
              </div>
            </div>
          </div>
        ) : toR ? (
          <div className="sign p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="eyebrow">{selStall ? `Stall ${selStall.numbers.join("/")} · Hall ${selStall.hall} · ${selStall.size} m` : "Place"}</div>
                <div className="display-narrow truncate text-2xl">{selEx?.name ?? (selStall ? (selStall.status === "available" ? "Available stall" : "Booked") : toR.label)}</div>
              </div>
              <button onClick={() => { setTo(null); setSelected(null); }} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                className="btn btn-sign col-span-2"
                onClick={() => {
                  setRouteOn(true);
                  setProgress(0);
                  setMode("walk");
                  setAuto(true);
                  track("navigate", { stall_id: selStall?.id, meta: { via: "3d" } });
                }}
              >
                <Footprints className="h-4 w-4" /> Walk me there
              </button>
              {selStall ? (
                <Link href={`/stall/${encodeURIComponent(selStall.id)}`} className="btn btn-ghost"><Info className="h-4 w-4" /></Link>
              ) : (
                <Link href={mapHref} className="btn btn-ghost"><MapIcon className="h-4 w-4" /></Link>
              )}
            </div>
            <div className="mt-2 text-xs text-mute">From {fromR?.label}</div>
          </div>
        ) : (
          <div className="sign flex items-center gap-3 p-3 text-sm">
            <Box className="h-5 w-5 shrink-0" />
            <span className="flex-1">Tap a stall or search to pick where to go. {data.stalls.length} stalls, 8 halls.</span>
          </div>
        )}
      </div>
    </div>
  );
}
