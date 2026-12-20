import stallsJson from "@/data/stalls.json";
import sectorsJson from "@/data/sectors.json";
import type { ExpoData, Exhibitor, Stall, Sector } from "./types";
import { slugify } from "./slug";

interface RawStall {
  id: string;
  numbers: string[];
  hall: number;
  x: number;
  y: number;
  w: number;
  h: number;
  size: string;
  area: number;
  exhibitor: string;
  sector: string | null;
  status: "available" | "booked";
  premium: boolean;
  highlight: boolean;
}

/** Turns the bundled floor-plan extract into app data. Used when Supabase isn't configured. */
export function seedData(): ExpoData {
  const raw = stallsJson as RawStall[];
  const exhibitors = new Map<string, Exhibitor>();
  const stalls: Stall[] = raw.map((r) => {
    let exhibitorId: string | null = null;
    if (r.exhibitor) {
      const slug = slugify(r.exhibitor);
      if (!exhibitors.has(slug)) {
        exhibitors.set(slug, {
          id: slug,
          slug,
          name: r.exhibitor,
          products: [],
          sectors: r.sector ? [r.sector] : [],
        });
      } else if (r.sector) {
        const ex = exhibitors.get(slug)!;
        if (!ex.sectors.includes(r.sector)) ex.sectors.push(r.sector);
      }
      exhibitorId = slug;
    }
    return {
      id: r.id,
      numbers: r.numbers,
      hall: r.hall,
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      size: r.size,
      area: r.area,
      status: r.status,
      premium: r.premium,
      highlight: r.highlight,
      exhibitorId,
    };
  });
  return {
    stalls,
    exhibitors: [...exhibitors.values()].sort((a, b) => a.name.localeCompare(b.name)),
    sectors: sectorsJson as Sector[],
    source: "seed",
  };
}
