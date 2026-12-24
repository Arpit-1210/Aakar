import Link from "next/link";
import { venue } from "@/lib/venue";

/** Schematic of the eight halls; each block opens the map filtered to that hall. */
export function HallDiagram({ counts }: { counts: Record<number, { total: number; available: number }> }) {
  const [x0, y0, x1, y1] = venue.bounds;
  return (
    <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className="h-auto w-full" role="img" aria-label="Hall layout">
      {venue.halls.map((h) => {
        const [a, b, c, d] = h.box;
        const n = counts[h.id];
        return (
          <Link key={h.id} href={`/map?hall=${h.id}`}>
            <g className="group cursor-pointer">
              <rect x={a + 0.8} y={b + 0.8} width={c - a - 1.6} height={d - b - 1.6} rx={1.5} className="fill-card stroke-[#cfcdc6] transition-colors group-hover:fill-sign group-hover:stroke-accent" strokeWidth={0.7} />
              <text x={(a + c) / 2} y={(b + d) / 2 - 2} textAnchor="middle" fontWeight={800} fill="#14182b" fontSize={9}>
                {h.id}
              </text>
              {n && (
                <text x={(a + c) / 2} y={(b + d) / 2 + 8} textAnchor="middle" fontSize={4.2} fontWeight={600} fill="#6f6b84">
                  {n.total} stalls
                </text>
              )}
            </g>
          </Link>
        );
      })}
      <rect x={146.9} y={167.6} width={53.9} height={37.4} rx={1.5} fill="#dff1e4" stroke="#9cb8a5" strokeWidth={0.7} strokeDasharray="2 1.5" />
      <text x={173.9} y={188} textAnchor="middle" fontSize={4.6} fontWeight={800} fill="#1e6b3a">REGISTRATION</text>
    </svg>
  );
}
