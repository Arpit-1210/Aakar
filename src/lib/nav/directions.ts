import type { Pt } from "./router";

export interface Landmark {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Step {
  icon: "start" | "straight" | "left" | "right" | "slight-left" | "slight-right" | "arrive";
  text: string;
  distance: number; // metres for this leg
  at: Pt;
}

const WALK_SPEED = 1.1; // m/s, a relaxed expo pace with crowds

export function walkMinutes(distance: number) {
  return Math.max(1, Math.round(distance / WALK_SPEED / 60));
}

function nearestLandmark(p: Pt, lms: Landmark[], maxDist = 6): Landmark | null {
  let best: Landmark | null = null;
  let bd = maxDist;
  for (const l of lms) {
    const dx = Math.max(l.x - p.x, 0, p.x - (l.x + l.w));
    const dy = Math.max(l.y - p.y, 0, p.y - (l.y + l.h));
    const d = Math.hypot(dx, dy);
    if (d < bd) {
      bd = d;
      best = l;
    }
  }
  return best;
}

export const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

/** Turn a polyline into human steps. Plan y axis points down, so a positive cross product is a right turn. */
export function buildSteps(pts: Pt[], landmarks: Landmark[], fromLabel: string, toLabel: string): Step[] {
  if (pts.length < 2) return [{ icon: "arrive", text: `You're already at ${toLabel}`, distance: 0, at: pts[0] ?? { x: 0, y: 0 } }];
  const steps: Step[] = [];
  const legLen = (i: number) => Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  const ahead = nearestLandmark(
    { x: pts[0].x + (pts[1].x - pts[0].x) * Math.min(1, 8 / Math.max(legLen(0), 0.01)), y: pts[0].y + (pts[1].y - pts[0].y) * Math.min(1, 8 / Math.max(legLen(0), 0.01)) },
    landmarks,
    10,
  );
  steps.push({
    icon: "start",
    text: `Start at ${fromLabel}${ahead ? ` and head towards ${ahead.label}` : ""}`,
    distance: legLen(0),
    at: pts[0],
  });
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const v1 = { x: b.x - a.x, y: b.y - a.y };
    const v2 = { x: c.x - b.x, y: c.y - b.y };
    const ang = (Math.atan2(v1.x * v2.y - v1.y * v2.x, v1.x * v2.x + v1.y * v2.y) * 180) / Math.PI;
    const L = legLen(i);
    const abs = Math.abs(ang);
    if (abs < 20) {
      steps[steps.length - 1].distance += L;
      continue;
    }
    const right = ang > 0;
    const icon: Step["icon"] = abs < 50 ? (right ? "slight-right" : "slight-left") : right ? "right" : "left";
    const word = abs < 50 ? (right ? "Bear right" : "Bear left") : right ? "Turn right" : "Turn left";
    const lm = nearestLandmark(b, landmarks);
    steps.push({ icon, text: `${word}${lm ? ` at ${lm.label}` : ""}`, distance: L, at: b });
  }
  steps.push({ icon: "arrive", text: `Arrive at ${toLabel}`, distance: 0, at: pts[pts.length - 1] });
  return steps;
}
