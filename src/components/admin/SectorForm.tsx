"use client";
import { useActionState } from "react";
import type { Sector } from "@/lib/types";
import { saveSector } from "@/app/admin/actions";

export function SectorForm({ sector, sort, count }: { sector: Sector | null; sort: number; count: number }) {
  const [state, action, pending] = useActionState(saveSector, null);
  return (
    <form action={action} className="sign flex flex-wrap items-center gap-2 p-3">
      {sector && <input type="hidden" name="slug" value={sector.slug} />}
      <input type="hidden" name="sort" value={sort} />
      <input type="color" name="color" defaultValue={sector?.color ?? "#64748b"} className="h-9 w-10 cursor-pointer rounded border-[1.5px] border-ink" aria-label="Colour" />
      <input name="name" defaultValue={sector?.name} placeholder="Sector name" className="field max-w-xs flex-1 !py-1.5" required />
      {sector && <span className="eyebrow">{count} exhibitors</span>}
      <button className="btn btn-ink !py-1.5 text-sm" disabled={pending}>{pending ? "…" : sector ? "Save" : "Add"}</button>
      {state && <span className={`text-xs font-semibold ${state.ok ? "text-green-700" : "text-rose"}`}>{state.ok ? state.message : state.error}</span>}
    </form>
  );
}
