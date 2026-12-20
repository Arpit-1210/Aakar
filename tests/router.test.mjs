import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeGrid, findRoute, isWalkablePoint, polylineLength } from "../src/lib/nav/router.ts";
import { buildSteps } from "../src/lib/nav/directions.ts";

const spec = JSON.parse(readFileSync(new URL("../src/data/navgrid.json", import.meta.url)));
const venue = JSON.parse(readFileSync(new URL("../src/data/venue.json", import.meta.url)));
const stalls = JSON.parse(readFileSync(new URL("../src/data/stalls.json", import.meta.url)));
const g = decodeGrid(spec);

test("registration desk is walkable", () => {
  assert.equal(isWalkablePoint(g, venue.start), true);
});

test("every stall is reachable from the registration desk", () => {
  const t0 = Date.now();
  const failed = [];
  let worst = 0;
  for (const s of stalls) {
    const r = findRoute(g, venue.start, { kind: "rect", rect: s });
    if (!r) failed.push(s.id);
    else worst = Math.max(worst, r.distance);
  }
  console.log(`routed ${stalls.length} stalls in ${Date.now() - t0} ms, longest ${worst.toFixed(0)} m`);
  assert.deepEqual(failed, []);
});

test("route never passes through a stall", () => {
  const target = stalls.find((s) => s.id === "1201");
  const r = findRoute(g, venue.start, { kind: "rect", rect: target });
  assert.ok(r);
  for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t <= L; t += 0.25) {
      const p = { x: a.x + ((b.x - a.x) * t) / L, y: a.y + ((b.y - a.y) * t) / L };
      const inside = stalls.find((s) => p.x > s.x + 0.2 && p.x < s.x + s.w - 0.2 && p.y > s.y + 0.2 && p.y < s.y + s.h - 0.2);
      assert.equal(inside, undefined, `segment ${i} enters stall ${inside?.id}`);
    }
  }
  assert.ok(Math.abs(polylineLength(r.points) - r.distance) < 1e-6);
});

test("directions start and end correctly", () => {
  const target = stalls.find((s) => s.id === "1765");
  const r = findRoute(g, venue.start, { kind: "rect", rect: target });
  const lms = stalls.map((s) => ({ label: `stall ${s.id}`, x: s.x, y: s.y, w: s.w, h: s.h }));
  const steps = buildSteps(r.points, lms, "Registration", "Stall 1765");
  assert.equal(steps[0].icon, "start");
  assert.equal(steps.at(-1).icon, "arrive");
  console.log(steps.map((s) => `${s.text} (${Math.round(s.distance)} m)`).join("\n"));
});
