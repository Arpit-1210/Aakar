"use client";
import { navGrid } from "@/lib/venue";
import { decodeGrid, findRoute, type Grid } from "./router";
import type { Resolved } from "@/lib/places";

let grid: Grid | null = null;
export function getGrid(): Grid {
  if (!grid) grid = decodeGrid(navGrid);
  return grid;
}

export function routeBetween(from: Resolved, to: Resolved) {
  const g = getGrid();
  return findRoute(g, from.point, to.rect ? { kind: "rect", rect: to.rect } : { kind: "point", p: to.point });
}
