import Link from "next/link";
import { ArrowRight, Box, Coffee, Map as MapIcon, Navigation, QrCode, Toilet } from "lucide-react";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { venue } from "@/lib/venue";
import { SearchBox } from "@/components/SearchBox";
import { HallDiagram } from "@/components/HallDiagram";
import { SectorDot } from "@/components/SectorDot";

export const revalidate = 60;

export default async function Home() {
  const data = await getExpoData();
  const ix = indexData(data);
  const ev = venue.event;
  const booked = data.stalls.filter((s) => s.status === "booked").length;
  const counts: Record<number, { total: number; available: number }> = {};
  for (const s of data.stalls) {
    counts[s.hall] ??= { total: 0, available: 0 };
    counts[s.hall].total++;
    if (s.status === "available") counts[s.hall].available++;
  }
  const sectorCounts = data.sectors
    .map((s) => ({ ...s, n: data.exhibitors.filter((e) => e.sectors.includes(s.slug)).length }))
    .filter((s) => s.n > 0 && s.slug !== "general");
  const featured = data.stalls
    .filter((s) => s.premium && s.exhibitorId)
    .sort((a, b) => b.area - a.area)
    .slice(0, 8);

  return (
    <div>
      {/* hero */}
      <section className="relative overflow-hidden border-b-[1.5px] border-ink">
        <div className="hazard absolute inset-x-0 top-0 h-2" />
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-12 pt-12 md:grid-cols-[1.15fr_0.85fr] md:pt-16">
          <div className="animate-rise">
            <div className="eyebrow">{ev.dates} · {ev.venue}</div>
            <h1 className="display mt-4 text-[clamp(2.4rem,6.4vw,4.6rem)]">
              Find any stall.{" "}
              <span
                className="[box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
                style={{ backgroundImage: "linear-gradient(transparent 58%, #ffd60a 58%, #ffd60a 92%, transparent 92%)" }}
              >
                Walk straight to it.
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-ink-2">
              The visitor guide for <b>{ev.name}</b> ({ev.subtitle}). {data.stalls.length} stalls across {ev.halls}. Search, get
              directions from where you stand, or walk the whole expo in 3D.
            </p>
            <div className="mt-7 max-w-xl">
              <SearchBox data={data} big />
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              {["Tent", "Carpets", "Cooler", "Flowers", "Lighting", "1402"].map((t) => (
                <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="chip hover:bg-sign">
                  {t}
                </Link>
              ))}
            </div>
          </div>
          <div className="animate-rise [animation-delay:120ms]">
            <div className="sign relative p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="eyebrow">Halls 9 – 17 · tap a hall</span>
                <Link href="/map" className="text-xs font-bold underline">Full map</Link>
              </div>
              <HallDiagram counts={counts} />
            </div>
          </div>
        </div>
      </section>

      {/* actions */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { href: "/map?go=1", Icon: Navigation, t: "Directions", d: "From the registration desk or your spot", c: "bg-sign" },
            { href: "/3d", Icon: Box, t: "3D walkthrough", d: "Fly over or walk the aisles", c: "bg-card" },
            { href: "/map", Icon: QrCode, t: "Scan a QR", d: "Pillar & stall codes set ‘You are here’", c: "bg-card" },
            { href: "/amenities", Icon: Toilet, t: "Amenities", d: "Washrooms, food, exits", c: "bg-card" },
          ].map(({ href, Icon, t, d, c }, i) => (
            <Link
              key={t}
              href={href}
              className={`sign group ${c} p-4 transition-transform hover:-translate-y-0.5 animate-rise`}
              style={{ animationDelay: `${150 + i * 60}ms` }}
            >
              <Icon className="h-6 w-6" />
              <div className="display-narrow mt-6 text-xl">{t}</div>
              <div className="mt-1 text-sm text-ink-2">{d}</div>
            </Link>
          ))}
        </div>

        <div className="mt-10 grid grid-cols-3 divide-x-[1.5px] divide-ink border-y-[1.5px] border-ink">
          {[
            [data.stalls.length, "stalls"],
            [data.exhibitors.length, "exhibitors"],
            [8, "halls"],
          ].map(([n, l]) => (
            <div key={l} className="px-4 py-5 text-center">
              <div className="display text-4xl md:text-5xl">{n}</div>
              <div className="eyebrow mt-1">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* sectors */}
      <section className="mx-auto max-w-6xl px-4 pb-10">
        <div className="flex items-end justify-between">
          <h2 className="display text-3xl">Browse by sector</h2>
          <Link href="/sectors" className="flex items-center gap-1 text-sm font-bold">All <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {sectorCounts.map((s) => (
            <Link key={s.slug} href={`/sector/${s.slug}`} className="sign group relative overflow-hidden p-4 hover:-translate-y-0.5 transition-transform">
              <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: s.color }} />
              <SectorDot color={s.color} />
              <div className="mt-3 font-bold leading-tight">{s.name}</div>
              <div className="eyebrow mt-1">{s.n} exhibitors</div>
            </Link>
          ))}
        </div>
      </section>

      {/* featured */}
      {featured.length > 0 && (
        <section className="border-y-[1.5px] border-ink bg-ink py-10 text-paper">
          <div className="mx-auto max-w-6xl px-4">
            <div className="eyebrow !text-sign">Premium corner stalls</div>
            <h2 className="display mt-2 text-3xl">Big names, easy to find</h2>
            <div className="no-scrollbar mt-6 flex gap-3 overflow-x-auto pb-2">
              {featured.map((s) => {
                const ex = ix.exOf(s)!;
                const sec = ix.sectorOf(s);
                return (
                  <Link
                    key={s.id}
                    href={`/map?stall=${s.id}`}
                    className="min-w-[220px] rounded border-[1.5px] border-paper/40 p-4 transition-colors hover:border-sign hover:bg-white/5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="stallno text-2xl text-sign">{s.numbers[0]}</span>
                      <span className="eyebrow !text-paper/60">Hall {s.hall}</span>
                    </div>
                    <div className="mt-6 font-bold">{ex.name}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-paper/70">
                      {sec && <SectorDot color={sec.color} />} {sec?.name} · {s.size} m
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* info */}
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-3">
        <div className="sign p-5 md:col-span-2">
          <div className="eyebrow">How directions work</div>
          <ol className="mt-3 space-y-2 text-ink-2">
            <li><b className="text-ink">1.</b> Search a company, product, sector or stall number.</li>
            <li><b className="text-ink">2.</b> Tap <b>Navigate</b>. Your start is the Registration desk unless you scan a QR code or pin your spot.</li>
            <li><b className="text-ink">3.</b> Follow the pink line, or open <b>Walk it in 3D</b> to preview the walk.</li>
          </ol>
        </div>
        <div className="sign p-5">
          <div className="eyebrow">Organiser</div>
          <div className="mt-2 font-bold">{ev.organiser}</div>
          <div className="mt-1 text-sm text-ink-2">Supported by {ev.supportedBy}</div>
          <div className="mt-3 text-sm">Gold sponsors: {ev.sponsors.join(", ")}</div>
          <div className="mt-4 flex items-center gap-2 text-sm"><Coffee className="h-4 w-4" /> Visitor cafeteria & Langar beside Hall 17</div>
          <div className="mt-1 flex items-center gap-2 text-sm"><MapIcon className="h-4 w-4" /> {booked} stalls booked so far</div>
        </div>
      </section>

      <footer className="border-t-[1.5px] border-ink py-6 text-center text-xs text-mute">
        Stall positions from the organiser&apos;s layout plan. Names marked (logo) or abbreviations are as printed; final details may change.
        <span className="mx-2">·</span>
        <Link href="/admin" className="underline">Organiser login</Link>
      </footer>
    </div>
  );
}
