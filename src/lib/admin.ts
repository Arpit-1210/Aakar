import "server-only";
import { supabaseConfigured } from "./supabase/config";
import { createSupabaseServer } from "./supabase/server";

export type AdminCtx =
  | { mode: "demo" }
  | { mode: "live"; email: string; role: "owner" | "staff"; userId: string }
  | { mode: "denied"; email: string };

/** Who is using the admin panel. "demo" = Supabase not configured yet (read-only preview). */
export async function getAdmin(): Promise<AdminCtx | null> {
  if (!supabaseConfigured) return { mode: "demo" };
  const sb = await createSupabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb.from("expo_admin_users").select("role").eq("user_id", user.id).maybeSingle();
  if (!data) return { mode: "denied", email: user.email ?? "" };
  return { mode: "live", email: user.email ?? "", role: data.role, userId: user.id };
}
