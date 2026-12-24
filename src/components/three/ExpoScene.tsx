"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Text, Environment, Lightformer, Billboard } from "@react-three/drei";
import * as THREE from "three";
import type { ExpoData } from "@/lib/types";
import type { ExpoIndex } from "@/lib/expo";
import { venue } from "@/lib/venue";
import { getGrid } from "@/lib/nav/useRouter";
import { buildExpo, visitorSpots, type Inst, type BoothInfo, type Side } from "./expoLayout";

const [BX0, BY0, BX1, BY1] = venue.bounds;
export const CX = (BX0 + BX1) / 2;
export const CZ = (BY0 + BY1) / 2;
export const W = (x: number, y: number, h = 0) => new THREE.Vector3(x - CX, h, y - CZ);
export const FONT = "/fonts/label.woff";
const HALL_H = 9;

// ------------------------------------------------------------ shared geometry
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
const SPHERE = new THREE.SphereGeometry(0.5, 14, 10);
const CAPSULE = new THREE.CapsuleGeometry(0.5, 1, 4, 10);
const GABLE = (() => {
  // ridge along x, base 1 x 1 at y = 0, apex at y = 1
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 1);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.rotateY(Math.PI / 2);
  return g;
})();

function Instances({
  items,
  geometry = BOX,
  material,
  castShadow = true,
  receiveShadow = true,
}: {
  items: Inst[];
  geometry?: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(it.x - CX, it.z, it.y - CZ);
      o.rotation.set(0, -it.rot, 0);
      o.scale.set(it.sx, it.sy, it.sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(it.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={castShadow} receiveShadow={receiveShadow} />;
}

const MAT = {
  carpet: new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }),
  panel: new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }),
  print: new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0 }),
  metal: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.35 }),
  matte: new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05 }),
  gloss: new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.05 }),
  fabric: new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
  lamp: new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: new THREE.Color("#ffd98a"), emissiveIntensity: 1.6 }),
  tape: new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: new THREE.Color("#5a4500"), emissiveIntensity: 0.4 }),
  skin: new THREE.MeshStandardMaterial({ roughness: 0.8 }),
  cloth: new THREE.MeshStandardMaterial({ roughness: 0.85 }),
  pick: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
};

// ------------------------------------------------------------ hall shell
let floorTex: THREE.CanvasTexture | null = null;
function getFloorTex() {
  if (floorTex || typeof document === "undefined") return floorTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#a39e95";
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = 150 + Math.floor(Math.random() * 25);
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.18)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  g.strokeStyle = "rgba(70,66,60,0.35)";
  g.lineWidth = 2;
  g.strokeRect(0, 0, 128, 128);
  floorTex = new THREE.CanvasTexture(c);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.anisotropy = 4;
  return floorTex;
}

function Floor({ k, box }: { k: string; box: [number, number, number, number] }) {
  const [x0, y0, x1, y1] = box;
  const tex = useMemo(() => {
    const t = getFloorTex()?.clone();
    if (t) {
      t.repeat.set((x1 - x0) / 6, (y1 - y0) / 6);
      t.needsUpdate = true;
    }
    return t;
  }, [x0, y0, x1, y1]);
  const c = W((x0 + x1) / 2, (y0 + y1) / 2);
  return (
    <mesh position={[c.x, 0, c.z]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[x1 - x0, y1 - y0]} />
      <meshStandardMaterial map={tex ?? undefined} color={k === "reg" ? "#b7c6ba" : "#ffffff"} roughness={0.8} metalness={0.05} envMapIntensity={0.6} />
    </mesh>
  );
}

function HallShell({ walk }: { walk: boolean }) {
  const walls = useMemo<Inst[]>(
    () =>
      venue.walls.map(([ax, ay, bx, by]) => {
        const L = Math.hypot(bx - ax, by - ay);
        return { x: (ax + bx) / 2, y: (ay + by) / 2, z: HALL_H / 2, sx: L + 0.3, sy: HALL_H, sz: 0.35, rot: Math.atan2(by - ay, bx - ax), color: "#c9c6bf" };
      }),
    [],
  );
  const trusses = useMemo<Inst[]>(() => {
    const out: Inst[] = [];
    for (const h of venue.halls) {
      const [x0, y0, x1, y1] = h.box;
      for (let y = y0 + 6; y < y1 - 2; y += 9) out.push({ x: (x0 + x1) / 2, y, z: HALL_H - 0.6, sx: x1 - x0, sy: 0.9, sz: 0.35, rot: 0, color: "#5d6068" });
      for (let x = x0 + 9; x < x1 - 2; x += 18) out.push({ x, y: (y0 + y1) / 2, z: HALL_H - 0.4, sx: 0.25, sy: 0.4, sz: y1 - y0, rot: 0, color: "#5d6068" });
    }
    return out;
  }, []);
  const lights = useMemo<Inst[]>(() => {
    const out: Inst[] = [];
    for (const h of venue.halls) {
      const [x0, y0, x1, y1] = h.box;
      for (let y = y0 + 6; y < y1 - 2; y += 9) for (let x = x0 + 4.5; x < x1 - 2; x += 9) out.push({ x, y, z: HALL_H - 1.15, sx: 1.4, sy: 0.12, sz: 0.5, rot: 0, color: "#ffffff" });
    }
    return out;
  }, []);
  return (
    <group>
      {Object.entries(venue.regions).map(([k, b]) => (
        <Floor key={k} k={k} box={b as [number, number, number, number]} />
      ))}
      <Instances items={walls} material={MAT.panel} castShadow={false} />
      {walk && <Instances items={trusses} material={MAT.metal} castShadow={false} receiveShadow={false} />}
      {walk && <Instances items={lights} material={MAT.lamp} castShadow={false} receiveShadow={false} />}
      {/* hanging hall signs */}
      {venue.halls.map((h) => {
        const p = W((h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2, 6.4);
        return (
          <group key={h.id} position={p}>
            <mesh>
              <boxGeometry args={[7, 1.8, 0.12]} />
              <meshStandardMaterial color="#1f2433" roughness={0.5} />
            </mesh>
            {[0, Math.PI].map((r) => (
              <Text key={r} font={FONT} rotation-y={r} position={[0, 0, r ? -0.07 : 0.07]} fontSize={1.05} color="#ffffff" anchorX="center" anchorY="middle">
                {h.name.toUpperCase()}
              </Text>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function Facilities() {
  const STYLE: Record<string, { body: string; band: string; label: (n: string) => string }> = {
    washroom: { body: "#eef2f3", band: "#1f8a93", label: () => "TOILETS" },
    food: { body: "#f4efe6", band: "#c2611f", label: (n) => n.toUpperCase() },
    storage: { body: "#eef1f4", band: "#5b6b7d", label: () => "STORAGE" },
    office: { body: "#eef2f3", band: "#1f2433", label: () => "OFFICE" },
    service: { body: "#d8d8d8", band: "#888888", label: () => "" },
  };
  return (
    <group>
      {venue.amenities
        .filter((a) => STYLE[a.kind])
        .map((a) => {
          const st = STYLE[a.kind];
          const [x0, y0, x1, y1] = a.box;
          const w = x1 - x0;
          const d = y1 - y0;
          const h = w > 10 ? 4 : 3;
          const c = W((x0 + x1) / 2, (y0 + y1) / 2);
          const label = st.label(a.name);
          return (
            <group key={a.id} position={[c.x, 0, c.z]}>
              <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[w, h, d]} />
                <meshStandardMaterial color={st.body} roughness={0.7} />
              </mesh>
              <mesh position={[0, h + 0.2, 0]}>
                <boxGeometry args={[w + 0.05, 0.4, d + 0.05]} />
                <meshStandardMaterial color={st.band} roughness={0.5} />
              </mesh>
              {label &&
                [
                  { p: [0, h - 0.5, d / 2 + 0.02], r: 0 },
                  { p: [0, h - 0.5, -d / 2 - 0.02], r: Math.PI },
                ].map((f, i) => (
                  <Text key={i} font={FONT} position={f.p as [number, number, number]} rotation-y={f.r} fontSize={Math.min(0.55, w / 9)} maxWidth={w * 0.9} color={st.band} anchorX="center" anchorY="middle">
                    {label}
                  </Text>
                ))}
            </group>
          );
        })}
      {/* registration counters */}
      {Array.from({ length: 6 }, (_, i) => {
        const p = W(156 + i * 7.2, 199);
        return (
          <group key={i} position={p}>
            <mesh position={[0, 0.55, 0]} castShadow>
              <boxGeometry args={[5, 1.1, 0.8]} />
              <meshStandardMaterial color="#f5f4f0" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.13, 0]}>
              <boxGeometry args={[5.05, 0.06, 0.85]} />
              <meshStandardMaterial color="#1f6b45" roughness={0.4} />
            </mesh>
          </group>
        );
      })}
      <group position={W(173.9, 196, 4.2)}>
        <mesh>
          <boxGeometry args={[16, 1.6, 0.15]} />
          <meshStandardMaterial color="#1f6b45" />
        </mesh>
        {[0, Math.PI].map((r) => (
          <Text key={r} font={FONT} rotation-y={r} position={[0, 0, r ? -0.08 : 0.08]} fontSize={0.9} color="#ffffff" anchorX="center" anchorY="middle">
            REGISTRATION
          </Text>
        ))}
      </group>
      {venue.gates.map((g) => (
        <group key={g.id} position={W(g.x, g.y, 3.6)}>
          <mesh>
            <boxGeometry args={[3.4, 0.7, 0.5]} />
            <meshStandardMaterial color={g.kind === "entry" ? "#15803d" : "#b91c1c"} emissive={g.kind === "entry" ? "#0b3d1d" : "#4a0b0b"} emissiveIntensity={0.6} />
          </mesh>
          {[0, Math.PI].map((r) => (
            <Text key={r} font={FONT} rotation-y={r} position={[0, 0, r ? -0.26 : 0.26]} fontSize={0.36} color="#ffffff" anchorX="center" anchorY="middle">
              {g.kind === "entry" ? "ENTRY / EXIT" : "EXIT"}
            </Text>
          ))}
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ visitors
function Visitors({ count }: { count: number }) {
  const spots = useMemo(() => visitorSpots(getGrid(), count), [count]);
  const CLOTH = ["#2c3e50", "#7b2d26", "#e8e4da", "#3d5a40", "#1d1d1f", "#8a6d3b", "#4a5f8a", "#b2533e", "#6b6b6b", "#d9c7a7"];
  const SKIN = ["#c58c63", "#a8714a", "#8d5a3b", "#d9a47c", "#7a4b30"];
  const bodies = useMemo<Inst[]>(
    () => spots.map((p) => ({ x: p.x, y: p.y, z: 1.12 + (p.c % 5) * 0.015, sx: 0.4, sy: 0.33, sz: 0.24, rot: p.r, color: CLOTH[p.c % CLOTH.length] })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spots],
  );
  const legs = useMemo<Inst[]>(() => spots.map((p) => ({ x: p.x, y: p.y, z: 0.5, sx: 0.3, sy: 0.36, sz: 0.2, rot: p.r, color: p.c % 3 ? "#2b2f3a" : "#5b5047" })), [spots]);
  const heads = useMemo<Inst[]>(
    () => spots.map((p) => ({ x: p.x, y: p.y, z: 1.62 + (p.c % 7) * 0.02, sx: 0.21, sy: 0.25, sz: 0.22, rot: 0, color: SKIN[p.c % SKIN.length] })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spots],
  );
  return (
    <group>
      <Instances items={legs} geometry={CAPSULE} material={MAT.cloth} />
      <Instances items={bodies} geometry={CAPSULE} material={MAT.cloth} />
      <Instances items={heads} geometry={SPHERE} material={MAT.skin} />
    </group>
  );
}

// ------------------------------------------------------------ booths
const SIDE_ROT: Record<Side, number> = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
const SIDE_N: Record<Side, [number, number]> = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] };

function Fascias({
  booths,
  data,
  ix,
  focus,
}: {
  booths: BoothInfo[];
  data: ExpoData;
  ix: ExpoIndex;
  focus: React.MutableRefObject<THREE.Vector3>;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const byId = useMemo(() => new Map(booths.map((b) => [b.id, b])), [booths]);
  const t = useRef(10);
  useFrame((_, dt) => {
    t.current += dt;
    if (t.current < 0.4) return;
    t.current = 0;
    const f = focus.current;
    const near = data.stalls
      .map((s) => ({ id: s.id, d: Math.hypot(s.x + s.w / 2 - CX - f.x, s.y + s.h / 2 - CZ - f.z) }))
      .filter((x) => x.d < 55)
      .sort((a, b) => a.d - b.d)
      .slice(0, 48)
      .map((x) => x.id);
    setIds((prev) => (prev.join() === near.join() ? prev : near));
  });

  return (
    <group>
      {ids.map((id) => {
        const b = byId.get(id);
        const s = ix.stallById.get(id);
        if (!b || !s) return null;
        const ex = ix.exOf(s);
        const name = ex ? ex.name.toUpperCase() : "";
        if (b.kind === "open") {
          const p = W(s.x + s.w / 2, s.y + s.h / 2, 0.03);
          return (
            <Text key={id} font={FONT} position={p} rotation-x={-Math.PI / 2} fontSize={Math.min(0.9, s.w / 6)} color="#b38f00" anchorX="center" anchorY="middle">
              {`${s.numbers[0]}  AVAILABLE`}
            </Text>
          );
        }
        if (b.kind === "shell") {
          return (
            <group key={id}>
              {b.open.map((sd) => {
                const [nx, ny] = SIDE_N[sd];
                const len = sd === "n" || sd === "s" ? s.w : s.h;
                const mx = sd === "w" ? s.x : sd === "e" ? s.x + s.w : s.x + s.w / 2;
                const my = sd === "n" ? s.y : sd === "s" ? s.y + s.h : s.y + s.h / 2;
                const p = W(mx + nx * 0.005, my + ny * 0.005, b.wallH - 0.15);
                return (
                  <group key={sd} position={p} rotation-y={SIDE_ROT[sd]}>
                    <Text font={FONT} position={[len / 2 - 0.12, 0, 0]} fontSize={0.13} color="#ffffffcc" anchorX="right" anchorY="middle">
                      {s.numbers[0]}
                    </Text>
                    <Text font={FONT} position={[0, 0, 0]} fontSize={0.17} maxWidth={len - 0.9} color="#ffffff" anchorX="center" anchorY="middle" textAlign="center" whiteSpace="nowrap" clipRect={[-(len - 0.9) / 2, -0.2, (len - 0.9) / 2, 0.2]}>
                      {name || `STALL ${s.numbers[0]}`}
                    </Text>
                  </group>
                );
              })}
            </group>
          );
        }
        // raw space or tent: big header sign
        const sd = b.front;
        const [nx, ny] = SIDE_N[sd];
        const inset = b.kind === "raw" ? 1.2 : 0.5;
        const z = b.kind === "raw" ? 4.6 : 3.4;
        const len = Math.min(b.frontMid.len * (b.kind === "raw" ? 0.6 : 0.5), b.kind === "raw" ? 8 : 5);
        const half = b.kind === "raw" ? 0.13 : 0.07;
        return (
          <group key={id}>
            {[1, -1].map((dir) => {
              const p = W(b.frontMid.x - nx * inset + nx * half * dir, b.frontMid.y - ny * inset + ny * half * dir, z);
              return (
                <group key={dir} position={p} rotation-y={SIDE_ROT[sd] + (dir < 0 ? Math.PI : 0)}>
                  <Text font={FONT} fontSize={b.kind === "raw" ? 0.48 : 0.36} maxWidth={len - 0.4} color="#ffffff" anchorX="center" anchorY="middle" textAlign="center">
                    {name || `STALL ${s.numbers[0]}`}
                  </Text>
                  <Text font={FONT} position={[0, b.kind === "raw" ? -0.38 : -0.27, 0]} fontSize={0.16} color="#d8dbe2" anchorX="center" anchorY="middle">
                    {`STALL ${s.numbers.join(" / ")}`}
                  </Text>
                </group>
              );
            })}
            {b.tower &&
              (["s", "n", "e", "w"] as Side[]).map((sd) => {
                const [nx, ny] = SIDE_N[sd];
                const tw = b.tower!;
                return (
                  <Text
                    key={sd}
                    font={FONT}
                    position={W(tw.x + nx * (tw.size / 2 + 0.01), tw.y + ny * (tw.size / 2 + 0.01), tw.h - 0.9)}
                    rotation-y={SIDE_ROT[sd]}
                    fontSize={Math.min(0.42, tw.size / 5)}
                    maxWidth={tw.size - 0.15}
                    color="#ffffff"
                    anchorX="center"
                    anchorY="middle"
                    textAlign="center"
                  >
                    {name || s.numbers[0]}
                  </Text>
                );
              })}
          </group>
        );
      })}
    </group>
  );
}

/** Floating stall tags seen from above in fly mode, so every stand can be told apart. */
function FlyTags({ data, ix, booths, focus }: { data: ExpoData; ix: ExpoIndex; booths: BoothInfo[]; focus: React.MutableRefObject<THREE.Vector3> }) {
  const [ids, setIds] = useState<string[]>([]);
  const byId = useMemo(() => new Map(booths.map((b) => [b.id, b])), [booths]);
  const t = useRef(10);
  useFrame((_, dt) => {
    t.current += dt;
    if (t.current < 0.5) return;
    t.current = 0;
    const f = focus.current;
    const near = data.stalls
      .map((s) => ({ id: s.id, d: Math.hypot(s.x + s.w / 2 - CX - f.x, s.y + s.h / 2 - CZ - f.z) }))
      .filter((x) => x.d < 80)
      .sort((a, b) => a.d - b.d)
      .slice(0, 110)
      .map((x) => x.id);
    setIds((prev) => (prev.join() === near.join() ? prev : near));
  });
  return (
    <group>
      {ids.map((id) => {
        const s = ix.stallById.get(id);
        const b = byId.get(id);
        if (!s || !b) return null;
        const ex = ix.exOf(s);
        const label = ex ? ex.name : "Available";
        const short = label.length > 18 ? label.slice(0, 17) + "…" : label;
        const h = b.kind === "raw" ? (b.tower ? 7.2 : 6) : b.kind === "tent" ? 5.4 : 3.6;
        const big = Math.min(1, Math.max(0.55, Math.sqrt(s.area) / 9));
        return (
          <Billboard key={id} position={W(s.x + s.w / 2, s.y + s.h / 2, h)}>
            <Text font={FONT} fontSize={0.95 * big} color="#ffffff" outlineWidth={0.1 * big} outlineColor={b.kind === "open" ? "#8a6d00" : b.color} anchorX="center" anchorY="bottom">
              {s.numbers[0]}
            </Text>
            <Text font={FONT} position={[0, -0.08, 0]} fontSize={0.6 * big} color="#14182b" outlineWidth={0.05 * big} outlineColor="#ffffff" anchorX="center" anchorY="top">
              {short}
            </Text>
          </Billboard>
        );
      })}
    </group>
  );
}

export function ExpoScene({
  data,
  ix,
  selectedId,
  onPick,
  walk,
  focus,
}: {
  data: ExpoData;
  ix: ExpoIndex;
  selectedId: string | null;
  onPick: (id: string) => void;
  walk: boolean;
  focus: React.MutableRefObject<THREE.Vector3>;
}) {
  const build = useMemo(() => buildExpo(data.stalls, ix, getGrid()), [data.stalls, ix]);
  const pickRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = pickRef.current;
    if (!m) return;
    const o = new THREE.Object3D();
    data.stalls.forEach((s, i) => {
      o.position.set(s.x + s.w / 2 - CX, 1.4, s.y + s.h / 2 - CZ);
      o.scale.set(s.w, 2.8, s.h);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [data.stalls]);
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    if (e.instanceId !== undefined) onPick(data.stalls[e.instanceId].id);
  };
  const sel = selectedId ? ix.stallById.get(selectedId) : null;

  return (
    <group>
      <Environment resolution={64} frames={1}>
        <Lightformer intensity={0.7} position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={[200, 200, 1]} />
        <Lightformer intensity={0.25} position={[60, 10, 0]} rotation-y={-Math.PI / 2} scale={[100, 20, 1]} color="#ffe7c2" />
      </Environment>
      <HallShell walk={walk} />
      <Facilities />
      <Instances items={build.trims} material={MAT.panel} castShadow={false} />
      <Instances items={build.platforms} material={MAT.carpet} castShadow={false} />
      <Instances items={build.towers} material={MAT.gloss} />
      <Instances items={build.tape} material={MAT.tape} castShadow={false} receiveShadow={false} />
      <Instances items={build.panels} material={MAT.panel} />
      <Instances items={build.graphics} material={MAT.print} castShadow={false} />
      <Instances items={build.posts} material={MAT.metal} castShadow={false} />
      <Instances items={build.fascia} material={MAT.panel} castShadow={false} />
      <Instances items={build.headers} material={MAT.gloss} />
      <Instances items={build.counters} material={MAT.gloss} />
      <Instances items={build.tables} material={MAT.matte} />
      <Instances items={build.seats} material={MAT.matte} />
      <Instances items={build.plinths} material={MAT.matte} />
      <Instances items={build.goods} material={MAT.matte} />
      <Instances items={build.greens} geometry={SPHERE} material={MAT.matte} />
      <Instances items={build.lamps} geometry={SPHERE} material={MAT.lamp} castShadow={false} />
      <Instances items={build.tentPosts} material={MAT.metal} />
      <Instances items={build.tentRoofs} geometry={GABLE} material={MAT.fabric} />
      <Visitors count={walk ? 320 : 260} />
      <Fascias booths={build.booths} data={data} ix={ix} focus={focus} />
      {!walk && <FlyTags data={data} ix={ix} booths={build.booths} focus={focus} />}
      <instancedMesh ref={pickRef} args={[BOX, MAT.pick, data.stalls.length]} onClick={click} />
      {sel && (
        <group position={W(sel.x + sel.w / 2, sel.y + sel.h / 2, 0.05)}>
          {[
            [0, -sel.h / 2, sel.w + 0.3, 0.18],
            [0, sel.h / 2, sel.w + 0.3, 0.18],
            [-sel.w / 2, 0, 0.18, sel.h + 0.3],
            [sel.w / 2, 0, 0.18, sel.h + 0.3],
          ].map(([x, z, a, b], i) => (
            <mesh key={i} position={[x, 0, z]}>
              <boxGeometry args={[a, 0.06, b]} />
              <meshStandardMaterial color="#ffcc00" emissive="#ffb000" emissiveIntensity={1.2} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
