"use client";
import { useState, useTransition } from "react";
import { DatabaseZap } from "lucide-react";
import { syncFloorPlan, type ActionResult } from "@/app/admin/actions";
import { FormStatus } from "./FormStatus";

export function SyncButton({ empty }: { empty: boolean }) {
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={`sign p-4 ${empty ? "!bg-sign" : ""}`}>
      <div className="flex flex-wrap items-center gap-3">
        <DatabaseZap className="h-5 w-5" />
        <div className="min-w-0 flex-1">
          <div className="font-bold">{empty ? "Database is empty: load the floor plan" : "Floor-plan data"}</div>
          <div className="text-xs text-ink-2">
            {empty
              ? "Copies all 524 stalls, exhibitors, sectors and amenities from the layout PDF into Supabase. Until then visitors see the bundled copy."
              : "Re-sync stall positions and sizes from the plan. Exhibitor assignments and your edits are kept."}
          </div>
        </div>
        <button className="btn btn-ink" disabled={pending} onClick={() => start(async () => setState(await syncFloorPlan()))}>
          {pending ? "Loading…" : empty ? "Load floor plan" : "Re-sync"}
        </button>
      </div>
      {state && <div className="mt-3"><FormStatus state={state} /></div>}
    </div>
  );
}
