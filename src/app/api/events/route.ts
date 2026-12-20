import { NextResponse } from "next/server";
import { supabaseConfigured } from "@/lib/supabase/config";
import { createSupabasePublic, createSupabaseService } from "@/lib/supabase/server";

const TYPES = new Set(["search", "view_stall", "navigate", "view_3d", "scan_qr", "sector"]);
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);

export async function POST(req: Request) {
  if (!supabaseConfigured) return new NextResponse(null, { status: 204 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  if (!TYPES.has(String(body.type))) return NextResponse.json({ error: "bad type" }, { status: 400 });
  const row = {
    type: String(body.type),
    stall_id: clip(body.stall_id, 20),
    sector: clip(body.sector, 60),
    query: clip(body.query, 120)?.toLowerCase().trim() || null,
    meta: typeof body.meta === "object" && body.meta ? body.meta : {},
  };
  const sb = createSupabaseService() ?? createSupabasePublic();
  const { error } = await sb.from("expo_events").insert(row);
  if (error) console.error("[events]", error.message);
  return new NextResponse(null, { status: 204 });
}
