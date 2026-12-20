import type { Place, Point } from "./types";
import type { ExpoIndex } from "./expo";
import { venue } from "./venue";

export interface Resolved {
  label: string;
  short: string;
  point: Point;
  rect?: { x: number; y: number; w: number; h: number };
}

export function resolvePlace(p: Place, ix: ExpoIndex): Resolved | null {
  switch (p.type) {
    case "start":
      return { label: venue.start.name, short: "Registration", point: { x: venue.start.x, y: venue.start.y } };
    case "point":
      return { label: p.label ?? "Pinned point", short: p.label ?? "Pinned point", point: { x: p.x, y: p.y } };
    case "stall": {
      const s = ix.findStall(p.id);
      if (!s) return null;
      const ex = ix.exOf(s);
      return {
        label: `Stall ${s.numbers.join("/")}${ex ? ` · ${ex.name}` : ""}`,
        short: `Stall ${s.numbers[0]}`,
        point: { x: s.x + s.w / 2, y: s.y + s.h / 2 },
        rect: { x: s.x, y: s.y, w: s.w, h: s.h },
      };
    }
    case "amenity": {
      const a = venue.amenities.find((x) => x.id === p.id);
      if (!a) return null;
      const [x0, y0, x1, y1] = a.box;
      return { label: a.name, short: a.name, point: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
    }
    case "gate": {
      const g = venue.gates.find((x) => x.id === p.id);
      if (!g) return null;
      return { label: g.name, short: g.name, point: { x: g.x, y: g.y } };
    }
  }
}

/** Landmarks for spoken directions: named stalls and amenities. */
export function landmarks(ix: ExpoIndex, stalls: { id: string; numbers: string[]; x: number; y: number; w: number; h: number; exhibitorId: string | null }[]) {
  return [
    ...stalls.map((s) => {
      const ex = s.exhibitorId ? ix.exById.get(s.exhibitorId) : null;
      return { label: `stall ${s.numbers[0]}${ex ? ` (${ex.name})` : ""}`, x: s.x, y: s.y, w: s.w, h: s.h };
    }),
    ...venue.amenities
      .filter((a) => a.kind !== "zone" && a.kind !== "registration")
      .map((a) => ({ label: a.name.toLowerCase().startsWith("wash") ? "the washroom" : a.name, x: a.box[0], y: a.box[1], w: a.box[2] - a.box[0], h: a.box[3] - a.box[1] })),
  ];
}
