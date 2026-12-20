import Link from "next/link";
import { Navigation } from "lucide-react";
import type { Exhibitor, Stall } from "@/lib/types";
import type { ExpoIndex } from "@/lib/expo";
import { SectorDot } from "./SectorDot";

export function ExhibitorRow({ ex, stalls, ix }: { ex: Exhibitor; stalls: Stall[]; ix: ExpoIndex }) {
  const first = stalls[0];
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Link href={first ? `/stall/${encodeURIComponent(first.id)}` : "#"} className="flex min-w-0 flex-1 items-center gap-3">
        <span className="stallno grid h-11 min-w-14 place-items-center rounded border-[1.5px] border-ink bg-paper-2 px-1.5 text-sm">
          {first?.numbers[0] ?? "—"}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{ex.name}</span>
          <span className="flex items-center gap-1.5 truncate text-xs text-mute">
            {ex.sectors.slice(0, 2).map((s) => {
              const sec = ix.sectorBySlug.get(s);
              return sec ? (
                <span key={s} className="inline-flex items-center gap-1">
                  <SectorDot color={sec.color} className="!h-2 !w-2" />
                  {sec.name}
                </span>
              ) : null;
            })}
            <span>· Hall {[...new Set(stalls.map((s) => s.hall))].join(", ")}</span>
            {stalls.length > 1 && <span>· {stalls.length} stalls</span>}
          </span>
        </span>
      </Link>
      {first && (
        <Link href={`/map?stall=${encodeURIComponent(first.id)}&go=1`} className="btn btn-sign !px-3 !py-2" aria-label={`Directions to ${ex.name}`}>
          <Navigation className="h-4 w-4" />
        </Link>
      )}
    </li>
  );
}
