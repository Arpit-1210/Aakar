"use client";
import { useActionState } from "react";
import type { Stall } from "@/lib/types";
import { updateStall } from "@/app/admin/actions";

export function StallRowForm({ stall, exhibitorName }: { stall: Stall; exhibitorName: string }) {
  const [state, action, pending] = useActionState(updateStall, null);
  return (
    <form action={action} className="grid grid-cols-[90px_60px_80px_minmax(200px,1fr)_120px_80px_80px] items-center gap-2 px-3 py-1.5 text-sm">
      <input type="hidden" name="id" value={stall.id} />
      <span className="stallno">{stall.numbers.join("/")}</span>
      <span>{stall.hall}</span>
      <span className="text-xs text-mute">{stall.size}</span>
      <div>
        <input name="exhibitor_name" list="exhibitor-names" defaultValue={exhibitorName} placeholder="— none —" className="field !py-1 text-sm" />
        {state && !state.ok && <div className="mt-0.5 text-xs text-rose">{state.error}</div>}
      </div>
      <select name="status" defaultValue={stall.status} className="field !py-1 text-sm">
        <option value="available">Available</option>
        <option value="booked">Booked</option>
        <option value="blocked">Blocked</option>
      </select>
      <label className="flex items-center gap-1.5 text-xs">
        <input type="checkbox" name="premium" defaultChecked={stall.premium} className="accent-ink" /> Star
      </label>
      <button className={`btn !px-2 !py-1 text-xs ${state?.ok ? "btn-ghost" : "btn-ink"}`} disabled={pending}>
        {pending ? "…" : state?.ok ? "Saved ✓" : "Save"}
      </button>
    </form>
  );
}
