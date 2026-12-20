"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";
import { DATA_TAG } from "@/lib/data";
import { getAdmin } from "@/lib/admin";
import { slugify } from "@/lib/slug";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

async function guard(): Promise<ActionResult | null> {
  if (!supabaseConfigured) return { ok: false, error: "Connect Supabase first (see README). The panel is in preview mode." };
  const a = await getAdmin();
  if (!a || a.mode !== "live") return { ok: false, error: "You are not an admin for this expo." };
  return null;
}

function refresh() {
  revalidateTag(DATA_TAG);
  revalidatePath("/", "layout");
}

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
const str = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s || null;
};

export async function saveExhibitor(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const g = await guard();
  if (g) return g;
  const sb = await createSupabaseServer();
  const id = str(fd.get("id"));
  const name = str(fd.get("name"));
  if (!name) return { ok: false, error: "Name is required." };
  let logo_url = str(fd.get("logo_url"));
  const file = fd.get("logo") as File | null;
  if (file && file.size > 0) {
    if (file.size > 2_000_000) return { ok: false, error: "Logo must be under 2 MB." };
    const ext = (file.name.split(".").pop() || "png").toLowerCase();
    const path = `${slugify(name)}-${Date.now()}.${ext}`;
    const up = await sb.storage.from("expo-logos").upload(path, file, { contentType: file.type, upsert: true });
    if (up.error) return { ok: false, error: `Logo upload failed: ${up.error.message}` };
    logo_url = sb.storage.from("expo-logos").getPublicUrl(path).data.publicUrl;
  }
  const row = {
    name,
    slug: slugify(String(fd.get("slug") || name)),
    description: str(fd.get("description")),
    products: list(fd.get("products")),
    phone: str(fd.get("phone")),
    whatsapp: str(fd.get("whatsapp")),
    email: str(fd.get("email")),
    website: str(fd.get("website")),
    logo_url,
  };
  const res = id ? await sb.from("expo_exhibitors").update(row).eq("id", id).select("id").single() : await sb.from("expo_exhibitors").insert(row).select("id").single();
  if (res.error) return { ok: false, error: res.error.message };
  const exId = res.data.id as string;

  const sectors = fd.getAll("sectors").map(String);
  await sb.from("expo_exhibitor_sectors").delete().eq("exhibitor_id", exId);
  if (sectors.length) {
    const ins = await sb.from("expo_exhibitor_sectors").insert(sectors.map((s) => ({ exhibitor_id: exId, sector_slug: s })));
    if (ins.error) return { ok: false, error: ins.error.message };
  }
  const stalls = list(fd.get("stalls")).map((s) => s.toUpperCase());
  await sb.from("expo_stalls").update({ exhibitor_id: null, status: "available" }).eq("exhibitor_id", exId);
  if (stalls.length) {
    const up = await sb.from("expo_stalls").update({ exhibitor_id: exId, status: "booked" }).in("id", stalls);
    if (up.error) return { ok: false, error: up.error.message };
  }
  refresh();
  return { ok: true, message: "Saved." };
}

export async function deleteExhibitor(fd: FormData) {
  const g = await guard();
  if (g) return;
  const sb = await createSupabaseServer();
  const id = String(fd.get("id"));
  await sb.from("expo_stalls").update({ exhibitor_id: null, status: "available" }).eq("exhibitor_id", id);
  await sb.from("expo_exhibitors").delete().eq("id", id);
  refresh();
  redirect("/admin/exhibitors");
}

export async function updateStall(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const g = await guard();
  if (g) return g;
  const sb = await createSupabaseServer();
  const id = String(fd.get("id"));
  let exhibitor_id = str(fd.get("exhibitor_id"));
  const exName = str(fd.get("exhibitor_name"));
  if (fd.has("exhibitor_name")) {
    exhibitor_id = null;
    if (exName) {
      const { data: ex } = await sb.from("expo_exhibitors").select("id").ilike("name", exName).limit(1).maybeSingle();
      if (!ex) return { ok: false, error: `No exhibitor called "${exName}". Create it first under Exhibitors.` };
      exhibitor_id = ex.id;
    }
  }
  const status = String(fd.get("status") || (exhibitor_id ? "booked" : "available"));
  const { error } = await sb
    .from("expo_stalls")
    .update({ exhibitor_id, status, premium: fd.get("premium") === "on" })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  refresh();
  return { ok: true, message: `Stall ${id} updated.` };
}

export async function saveSector(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const g = await guard();
  if (g) return g;
  const sb = await createSupabaseServer();
  const name = str(fd.get("name"));
  if (!name) return { ok: false, error: "Name is required." };
  const slug = str(fd.get("slug")) ?? slugify(name);
  const { error } = await sb.from("expo_sectors").upsert({ slug, name, color: String(fd.get("color") || "#94a3b8"), sort: Number(fd.get("sort") || 50) });
  if (error) return { ok: false, error: error.message };
  refresh();
  return { ok: true, message: "Sector saved." };
}

export interface ImportRow {
  stall: string;
  company: string;
  sector?: string;
  products?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
}

export async function importRows(rows: ImportRow[]): Promise<ActionResult> {
  const g = await guard();
  if (g) return g;
  const sb = await createSupabaseServer();
  const { data: sectors } = await sb.from("expo_sectors").select("slug,name");
  const secMap = new Map<string, string>();
  for (const s of sectors ?? []) {
    secMap.set(s.slug, s.slug);
    secMap.set(s.name.toLowerCase(), s.slug);
  }
  let made = 0;
  let assigned = 0;
  const problems: string[] = [];
  const byCompany = new Map<string, ImportRow[]>();
  for (const r of rows) {
    if (!r.company?.trim()) continue;
    const k = slugify(r.company);
    byCompany.set(k, [...(byCompany.get(k) ?? []), r]);
  }
  for (const [slug, rs] of byCompany) {
    const r0 = rs[0];
    const row = {
      slug,
      name: r0.company.trim(),
      products: (r0.products ?? "").split(/[,;]/).map((s) => s.trim()).filter(Boolean),
      phone: r0.phone || null,
      whatsapp: r0.whatsapp || null,
      email: r0.email || null,
      website: r0.website || null,
    };
    const up = await sb.from("expo_exhibitors").upsert(row, { onConflict: "slug" }).select("id").single();
    if (up.error) {
      problems.push(`${row.name}: ${up.error.message}`);
      continue;
    }
    made++;
    const exId = up.data.id as string;
    const secs = [...new Set(rs.flatMap((r) => (r.sector ?? "").split(/[,;]/).map((s) => secMap.get(s.trim().toLowerCase()) ?? secMap.get(slugify(s.trim()))).filter(Boolean) as string[]))];
    if (secs.length) {
      await sb.from("expo_exhibitor_sectors").delete().eq("exhibitor_id", exId);
      await sb.from("expo_exhibitor_sectors").insert(secs.map((s) => ({ exhibitor_id: exId, sector_slug: s })));
    }
    const stallIds = rs.flatMap((r) => r.stall.split(/[,/]/).map((s) => s.trim().toUpperCase())).filter(Boolean);
    if (stallIds.length) {
      const s = await sb.from("expo_stalls").update({ exhibitor_id: exId, status: "booked" }).in("id", stallIds).select("id");
      if (s.error) problems.push(`${row.name}: ${s.error.message}`);
      else {
        assigned += s.data.length;
        if (s.data.length < stallIds.length) problems.push(`${row.name}: stall ${stallIds.filter((x) => !s.data.some((d) => d.id === x)).join(", ")} not on the plan`);
      }
    }
  }
  refresh();
  return { ok: true, message: `${made} exhibitors saved, ${assigned} stalls assigned.${problems.length ? " Issues: " + problems.slice(0, 8).join("; ") : ""}` };
}

export async function signOut() {
  if (supabaseConfigured) {
    const sb = await createSupabaseServer();
    await sb.auth.signOut();
  }
  redirect("/admin/login");
}

/**
 * Owner only: copies the floor-plan data bundled with the app (src/data) into Supabase.
 * Safe to run again: new rows are inserted; existing stalls only get their geometry refreshed,
 * so exhibitor assignments and edits made in the panel are kept.
 */
export async function syncFloorPlan(): Promise<ActionResult> {
  const g = await guard();
  if (g) return g;
  const a = await getAdmin();
  if (!a || a.mode !== "live" || a.role !== "owner") return { ok: false, error: "Only the owner can load floor-plan data." };
  const sb = await createSupabaseServer();
  const { default: stalls } = await import("@/data/stalls.json");
  const { default: sectors } = await import("@/data/sectors.json");
  const { default: venue } = await import("@/data/venue.json");
  const chunk = <T,>(arr: T[], n = 200) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
  const fail = (step: string, e: { message: string } | null) => (e ? { ok: false as const, error: `${step}: ${e.message}` } : null);

  let r = await sb.from("expo_sectors").upsert(sectors.map((s, i) => ({ slug: s.slug, name: s.name, color: s.color, sort: i })), { onConflict: "slug", ignoreDuplicates: true });
  let f = fail("sectors", r.error);
  if (f) return f;
  r = await sb.from("expo_halls").upsert(venue.halls.map((h) => ({ id: h.id, name: h.name })), { onConflict: "id" });
  if ((f = fail("halls", r.error))) return f;

  const exNames = new Map<string, { name: string; sectors: Set<string> }>();
  for (const s of stalls) {
    if (!s.exhibitor) continue;
    const slug = slugify(s.exhibitor);
    const e = exNames.get(slug) ?? { name: s.exhibitor, sectors: new Set<string>() };
    if (s.sector) e.sectors.add(s.sector);
    exNames.set(slug, e);
  }
  for (const part of chunk([...exNames.entries()].map(([slug, e]) => ({ slug, name: e.name })))) {
    r = await sb.from("expo_exhibitors").upsert(part, { onConflict: "slug", ignoreDuplicates: true });
    if ((f = fail("exhibitors", r.error))) return f;
  }
  const { data: exRows, error: exErr } = await sb.from("expo_exhibitors").select("id,slug").range(0, 9999);
  if ((f = fail("read exhibitors", exErr))) return f;
  const idBySlug = new Map((exRows ?? []).map((e) => [e.slug as string, e.id as string]));
  const pairs = [...exNames.entries()].flatMap(([slug, e]) => [...e.sectors].map((sec) => ({ exhibitor_id: idBySlug.get(slug)!, sector_slug: sec }))).filter((p) => p.exhibitor_id);
  for (const part of chunk(pairs)) {
    r = await sb.from("expo_exhibitor_sectors").upsert(part, { onConflict: "exhibitor_id,sector_slug", ignoreDuplicates: true });
    if ((f = fail("exhibitor sectors", r.error))) return f;
  }

  const { data: existing, error: stErr } = await sb.from("expo_stalls").select("id").range(0, 9999);
  if ((f = fail("read stalls", stErr))) return f;
  const have = new Set((existing ?? []).map((s) => s.id as string));
  const geo = (s: (typeof stalls)[number]) => ({ id: s.id, numbers: s.numbers, hall: s.hall, x: s.x, y: s.y, w: s.w, h: s.h, size: s.size, area: s.area, premium: s.premium, highlight: s.highlight });
  const fresh = stalls.filter((s) => !have.has(s.id)).map((s) => ({ ...geo(s), status: s.status, exhibitor_id: s.exhibitor ? idBySlug.get(slugify(s.exhibitor)) ?? null : null }));
  const old = stalls.filter((s) => have.has(s.id)).map(geo);
  for (const part of chunk(fresh)) {
    r = await sb.from("expo_stalls").insert(part);
    if ((f = fail("new stalls", r.error))) return f;
  }
  for (const part of chunk(old)) {
    r = await sb.from("expo_stalls").upsert(part, { onConflict: "id" });
    if ((f = fail("update stalls", r.error))) return f;
  }
  const pois = [
    ...venue.amenities.map((x) => ({ id: x.id, kind: x.kind, name: x.name, x: x.box[0], y: x.box[1], w: +(x.box[2] - x.box[0]).toFixed(2), h: +(x.box[3] - x.box[1]).toFixed(2) })),
    ...venue.gates.map((x) => ({ id: x.id, kind: x.kind, name: x.name, x: x.x, y: x.y, w: 0, h: 0 })),
  ];
  r = await sb.from("expo_pois").upsert(pois, { onConflict: "id" });
  if ((f = fail("pois", r.error))) return f;
  refresh();
  return { ok: true, message: `Loaded ${fresh.length} new stalls, refreshed ${old.length}, ${exNames.size} exhibitors, ${pois.length} amenities and gates.` };
}
