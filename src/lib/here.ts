"use client";
import type { Place } from "./types";

const KEY = "aakar_here_v1";

/** The visitor's "You are here" point, remembered on this phone. */
export function getHere(): Place {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Place & { t?: number };
      // forget a scanned position after 3 hours: they have moved on
      if (!v.t || Date.now() - v.t < 3 * 3600_000) return v;
    }
  } catch {
    /* storage unavailable */
  }
  return { type: "start" };
}

export function setHere(p: Place) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, t: Date.now() }));
  } catch {
    /* ignore */
  }
}

export function placeToParam(p: Place): string {
  switch (p.type) {
    case "start":
      return "start";
    case "point":
      return `pt:${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    default:
      return `${p.type}:${p.id}`;
  }
}

export function paramToPlace(s: string | null | undefined): Place | null {
  if (!s) return null;
  if (s === "start") return { type: "start" };
  const [t, rest] = s.split(/:(.*)/s);
  if (t === "pt") {
    const [x, y] = rest.split(",").map(Number);
    if (Number.isFinite(x) && Number.isFinite(y)) return { type: "point", x, y };
    return null;
  }
  if (t === "stall" || t === "amenity" || t === "gate") return { type: t, id: rest };
  // bare stall number
  return { type: "stall", id: s };
}
