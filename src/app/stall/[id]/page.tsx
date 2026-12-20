import Link from "next/link";
import { notFound } from "next/navigation";
import { Box, Globe, Mail, MessageCircle, Navigation, Phone } from "lucide-react";
import { getExpoData } from "@/lib/data";
import { indexData, stallLabel, AVAILABLE_COLOR } from "@/lib/expo";
import { venue } from "@/lib/venue";
import { SectorDot } from "@/components/SectorDot";
import { TrackView } from "@/components/TrackView";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getExpoData();
  const ix = indexData(data);
  const s = ix.findStall(decodeURIComponent(id));
  if (!s) return { title: "Stall" };
  const ex = ix.exOf(s);
  return { title: `${ex?.name ?? "Stall"} · Stall ${s.numbers[0]}`, description: `Stall ${stallLabel(s)}, Hall ${s.hall}, ${s.size} m at ${venue.event.name}.` };
}

export default async function StallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getExpoData();
  const ix = indexData(data);
  const s = ix.findStall(decodeURIComponent(id));
  if (!s) notFound();
  const ex = ix.exOf(s);
  const sec = ix.sectorOf(s);
  const others = ex ? (ix.stallsByEx.get(ex.id) ?? []).filter((x) => x.id !== s.id) : [];
  const neighbours = data.stalls
    .filter((o) => o.id !== s.id && o.hall === s.hall && o.exhibitorId)
    .map((o) => ({ o, d: Math.hypot(o.x + o.w / 2 - (s.x + s.w / 2), o.y + o.h / 2 - (s.y + s.h / 2)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 6);
  const color = s.status === "available" ? AVAILABLE_COLOR : sec?.color ?? "#cbd5e1";
  // mini plan around the stall
  const pad = 14;
  const vb = `${s.x - pad} ${s.y - pad} ${s.w + pad * 2} ${s.h + pad * 2}`;
  const near = data.stalls.filter((o) => o.x < s.x + s.w + pad && o.x + o.w > s.x - pad && o.y < s.y + s.h + pad && o.y + o.h > s.y - pad);
  const wa = ex?.whatsapp?.replace(/\D/g, "");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <TrackView type="view_stall" stallId={s.id} />
      <Link href="/map" className="eyebrow hover:underline">← Map</Link>
      <div className="mt-4 grid gap-6 md:grid-cols-[1fr_320px]">
        <div>
          <div className="flex items-center gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded border-[1.5px] border-ink shadow-[4px_4px_0_#17152b]" style={{ background: color }}>
              <span className="stallno text-lg">{s.numbers[0]}</span>
            </div>
            <div>
              <div className="eyebrow">Stall {stallLabel(s)} · Hall {s.hall}</div>
              <h1 className="display mt-1 text-[clamp(1.8rem,5vw,3rem)]">{ex?.name ?? (s.status === "available" ? "Available stall" : "Booked stall")}</h1>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {ex?.sectors.map((sl) => {
              const x = ix.sectorBySlug.get(sl);
              return x ? (
                <Link key={sl} href={`/sector/${sl}`} className="chip hover:bg-sign">
                  <SectorDot color={x.color} /> {x.name}
                </Link>
              ) : null;
            })}
            <span className="chip">{s.size} m · {s.area} m²</span>
            {s.premium && <span className="chip !border-rose !text-rose">Premium corner</span>}
          </div>
          {ex?.description && <p className="mt-5 text-lg text-ink-2">{ex.description}</p>}
          {ex && ex.products.length > 0 && (
            <div className="mt-5">
              <div className="eyebrow">Products</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {ex.products.map((p) => (
                  <Link key={p} href={`/search?q=${encodeURIComponent(p)}`} className="chip">{p}</Link>
                ))}
              </div>
            </div>
          )}
          {s.status === "available" && (
            <div className="sign hazard mt-6 p-1">
              <div className="bg-sign p-4">
                <div className="display-narrow text-xl">This stall is open for booking</div>
                <p className="text-sm">Contact {venue.event.organiser} to reserve it.</p>
              </div>
            </div>
          )}
          <div className="mt-6 grid grid-cols-2 gap-2 sm:flex">
            <Link href={`/map?stall=${encodeURIComponent(s.id)}&go=1`} className="btn btn-sign"><Navigation className="h-4 w-4" /> Directions</Link>
            <Link href={`/3d?to=${encodeURIComponent("stall:" + s.id)}`} className="btn btn-ink"><Box className="h-4 w-4" /> See in 3D</Link>
            {ex?.phone && <a href={`tel:${ex.phone}`} className="btn btn-ghost"><Phone className="h-4 w-4" /> Call</a>}
            {wa && <a href={`https://wa.me/${wa}`} className="btn btn-ghost"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
            {ex?.email && <a href={`mailto:${ex.email}`} className="btn btn-ghost"><Mail className="h-4 w-4" /> Email</a>}
            {ex?.website && <a href={ex.website} target="_blank" rel="noreferrer" className="btn btn-ghost"><Globe className="h-4 w-4" /> Website</a>}
          </div>
          {others.length > 0 && (
            <div className="mt-8">
              <div className="eyebrow">Also at</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {others.map((o) => (
                  <Link key={o.id} href={`/stall/${encodeURIComponent(o.id)}`} className="chip hover:bg-sign">Stall {o.numbers[0]} · Hall {o.hall}</Link>
                ))}
              </div>
            </div>
          )}
        </div>
        <aside className="space-y-4">
          <div className="sign overflow-hidden">
            <svg viewBox={vb} className="aspect-square w-full bg-card">
              {near.map((o) => (
                <g key={o.id}>
                  <rect x={o.x} y={o.y} width={o.w} height={o.h} fill={o.id === s.id ? "#17152b" : "#e9e3d6"} stroke="#17152b" strokeWidth={0.12} />
                  <text x={o.x + o.w / 2} y={o.y + o.h / 2} fontSize={Math.min(1.1, Math.min(o.w, o.h) * 0.3)} textAnchor="middle" dominantBaseline="central" className="stallno" fill={o.id === s.id ? "#ffd60a" : "#3b3854"}>
                    {o.numbers[0]}
                  </text>
                </g>
              ))}
            </svg>
            <div className="border-t-[1.5px] border-ink px-3 py-2 text-xs font-semibold">Stalls around {s.numbers[0]}</div>
          </div>
          {neighbours.length > 0 && (
            <div className="sign p-3">
              <div className="eyebrow">Nearby exhibitors</div>
              <ul className="mt-2 space-y-1.5 text-sm">
                {neighbours.map(({ o, d }) => (
                  <li key={o.id}>
                    <Link href={`/stall/${encodeURIComponent(o.id)}`} className="flex justify-between gap-2 hover:underline">
                      <span className="truncate">{ix.exOf(o)?.name}</span>
                      <span className="stallno shrink-0 text-xs text-mute">{o.numbers[0]} · {Math.round(d)} m</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
