import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { ExpoData, Exhibitor, Sector, Stall } from "./types";
import { seedData } from "./seed";
import { supabaseConfigured } from "./supabase/config";
import { createSupabasePublic } from "./supabase/server";

export const DATA_TAG = "expo-data";

async function loadFromSupabase(): Promise<ExpoData> {
  const sb = createSupabasePublic();
  const [st, ex, es, se] = await Promise.all([
    sb.from("expo_stalls").select("*").range(0, 9999),
    sb.from("expo_exhibitors").select("*").range(0, 9999),
    sb.from("expo_exhibitor_sectors").select("*").range(0, 19999),
    sb.from("expo_sectors").select("*").order("sort"),
  ]);
  const err = st.error || ex.error || es.error || se.error;
  if (err) throw new Error(err.message);

  const secByEx = new Map<string, string[]>();
  for (const r of es.data ?? []) {
    const list = secByEx.get(r.exhibitor_id) ?? [];
    list.push(r.sector_slug);
    secByEx.set(r.exhibitor_id, list);
  }
  const exhibitors: Exhibitor[] = (ex.data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    products: r.products ?? [],
    phone: r.phone,
    whatsapp: r.whatsapp,
    email: r.email,
    website: r.website,
    logoUrl: r.logo_url,
    sectors: secByEx.get(r.id) ?? [],
  }));
  const stalls: Stall[] = (st.data ?? []).map((r) => ({
    id: r.id,
    numbers: r.numbers ?? [r.id],
    hall: r.hall,
    x: Number(r.x),
    y: Number(r.y),
    w: Number(r.w),
    h: Number(r.h),
    size: r.size,
    area: Number(r.area),
    status: r.status,
    premium: r.premium,
    highlight: r.highlight,
    exhibitorId: r.exhibitor_id,
  }));
  const sectors: Sector[] = (se.data ?? []).map((r) => ({ slug: r.slug, name: r.name, color: r.color }));
  return {
    stalls,
    exhibitors: exhibitors.sort((a, b) => a.name.localeCompare(b.name)),
    sectors,
    source: "supabase",
  };
}

const cachedSupabase = unstable_cache(loadFromSupabase, ["expo-data-v1"], { revalidate: 60, tags: [DATA_TAG] });

/** All stalls, exhibitors and sectors. Supabase when configured, otherwise the bundled seed. */
export const getExpoData = cache(async (): Promise<ExpoData> => {
  if (!supabaseConfigured) return seedData();
  try {
    const d = await cachedSupabase();
    if (d.stalls.length === 0) return seedData();
    return d;
  } catch (e) {
    console.error("[data] Supabase load failed, using seed data:", e);
    return seedData();
  }
});
