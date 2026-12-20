import type { ExpoData, Exhibitor, Sector, Stall } from "./types";

/** Lookup helpers shared by server and client components. */
export function indexData(d: ExpoData) {
  const exById = new Map<string, Exhibitor>(d.exhibitors.map((e) => [e.id, e]));
  const exBySlug = new Map<string, Exhibitor>(d.exhibitors.map((e) => [e.slug, e]));
  const sectorBySlug = new Map<string, Sector>(d.sectors.map((s) => [s.slug, s]));
  const stallById = new Map<string, Stall>();
  const stallByNumber = new Map<string, Stall>();
  for (const s of d.stalls) {
    stallById.set(s.id, s);
    for (const n of s.numbers) if (!stallByNumber.has(n)) stallByNumber.set(n, s);
  }
  const stallsByEx = new Map<string, Stall[]>();
  for (const s of d.stalls) {
    if (!s.exhibitorId) continue;
    const l = stallsByEx.get(s.exhibitorId) ?? [];
    l.push(s);
    stallsByEx.set(s.exhibitorId, l);
  }
  const exOf = (s: Stall) => (s.exhibitorId ? exById.get(s.exhibitorId) ?? null : null);
  const sectorOf = (s: Stall): Sector | null => {
    const ex = exOf(s);
    const slug = ex?.sectors[0];
    return slug ? sectorBySlug.get(slug) ?? null : null;
  };
  const findStall = (key: string) => stallById.get(key) ?? stallByNumber.get(key.toUpperCase()) ?? null;
  return { exById, exBySlug, sectorBySlug, stallById, stallByNumber, stallsByEx, exOf, sectorOf, findStall };
}

export type ExpoIndex = ReturnType<typeof indexData>;

export function stallLabel(s: Stall) {
  return s.numbers.join(" / ");
}

export function stallTitle(s: Stall, ex: Exhibitor | null) {
  if (ex) return ex.name;
  return s.status === "available" ? "Available stall" : "Booked stall";
}

export const AVAILABLE_COLOR = "#facc15";
