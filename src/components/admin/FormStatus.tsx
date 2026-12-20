"use client";
import type { ActionResult } from "@/app/admin/actions";

export function FormStatus({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  return state.ok ? (
    <p className="rounded bg-green-100 px-3 py-2 text-sm font-semibold text-green-900">{state.message ?? "Saved."}</p>
  ) : (
    <p className="rounded bg-rose/10 px-3 py-2 text-sm font-semibold text-rose">{state.error}</p>
  );
}
