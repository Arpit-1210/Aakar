import Fuse from "fuse.js";
import type { ExpoData } from "./types";
import { indexData } from "./expo";
import { venue } from "./venue";

export type SearchDoc =
  | { kind: "exhibitor"; key: string; title: string; sub: string; stallIds: string[]; sectorSlugs: string[]; products: string }
  | { kind: "stall"; key: string; title: string; sub: string; stallId: string; numbers: string }
  | { kind: "sector"; key: string; title: string; sub: string; slug: string; color: string }
  | { kind: "amenity"; key: string; title: string; sub: string; amenityId: string };

const AMENITY_WORDS: Record<string, string> = {
  washroom: "washroom toilet restroom loo bathroom",
  food: "food cafe cafeteria langar lunch snacks tea coffee drinks eat",
  registration: "registration reception help desk badge entry",
  zone: "sfx demo special effects",
  storage: "storage cloak luggage",
  office: "office account organiser",
};

export function buildSearchDocs(d: ExpoData): SearchDoc[] {
  const ix = indexData(d);
  const docs: SearchDoc[] = [];
  for (const ex of d.exhibitors) {
    const stalls = ix.stallsByEx.get(ex.id) ?? [];
    const secNames = ex.sectors.map((s) => ix.sectorBySlug.get(s)?.name ?? s);
    docs.push({
      kind: "exhibitor",
      key: `ex:${ex.id}`,
      title: ex.name,
      sub: `${stalls.length > 1 ? "Stalls" : "Stall"} ${stalls.map((s) => s.numbers.join("/")).join(", ")} · Hall ${[...new Set(stalls.map((s) => s.hall))].join(", ")}${secNames.length ? " · " + secNames.join(", ") : ""}`,
      stallIds: stalls.map((s) => s.id),
      sectorSlugs: ex.sectors,
      products: [...ex.products, ...secNames, ex.description ?? ""].join(" "),
    });
  }
  for (const s of d.stalls) {
    const ex = ix.exOf(s);
    docs.push({
      kind: "stall",
      key: `st:${s.id}`,
      title: `Stall ${s.numbers.join(" / ")}`,
      sub: `${ex ? ex.name : s.status === "available" ? "Available" : "Booked"} · Hall ${s.hall} · ${s.size} m`,
      stallId: s.id,
      numbers: s.numbers.join(" "),
    });
  }
  for (const sec of d.sectors) {
    const n = d.exhibitors.filter((e) => e.sectors.includes(sec.slug)).length;
    docs.push({ kind: "sector", key: `sec:${sec.slug}`, title: sec.name, sub: `${n} exhibitors`, slug: sec.slug, color: sec.color });
  }
  for (const a of venue.amenities) {
    docs.push({ kind: "amenity", key: `am:${a.id}`, title: a.name, sub: AMENITY_WORDS[a.kind] ?? a.kind, amenityId: a.id });
  }
  return docs;
}

export function makeSearcher(docs: SearchDoc[]) {
  const fuse = new Fuse(docs, {
    includeScore: true,
    threshold: 0.34,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: "title", weight: 3 },
      { name: "numbers", weight: 3 },
      { name: "products", weight: 1.5 },
      { name: "sub", weight: 1 },
    ],
  });
  return (q: string, limit = 30): SearchDoc[] => {
    const query = q.trim();
    if (!query) return [];
    // exact stall number wins
    const up = query.toUpperCase().replace(/^STALL\s*/, "");
    const exact = docs.filter((d) => d.kind === "stall" && d.numbers.split(" ").includes(up));
    const res = fuse.search(query, { limit: limit * 2 }).map((r) => r.item);
    const seen = new Set(exact.map((e) => e.key));
    const out = [...exact];
    for (const r of res) {
      if (seen.has(r.key)) continue;
      // hide plain stall docs when the exhibitor doc is already shown
      if (r.kind === "stall" && !/\d/.test(query)) continue;
      seen.add(r.key);
      out.push(r);
    }
    const rank = { sector: 0, exhibitor: 1, stall: 2, amenity: 3 } as const;
    if (!/\d/.test(query)) out.sort((a, b) => rank[a.kind] - rank[b.kind]);
    return out.slice(0, limit);
  };
}

export function docHref(d: SearchDoc) {
  switch (d.kind) {
    case "exhibitor":
      return d.stallIds[0] ? `/map?stall=${encodeURIComponent(d.stallIds[0])}` : "/map";
    case "stall":
      return `/map?stall=${encodeURIComponent(d.stallId)}`;
    case "sector":
      return `/sector/${d.slug}`;
    case "amenity":
      return `/map?amenity=${d.amenityId}`;
  }
}

