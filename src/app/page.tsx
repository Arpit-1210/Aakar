import Link from "next/link";
import { ArrowRight, Box, Building2, ChevronRight, Map as MapIcon, Search, Toilet } from "lucide-react";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { venue } from "@/lib/venue";
import { SearchBox } from "@/components/SearchBox";
import { HallDiagram } from "@/components/HallDiagram";
import { SectorDot } from "@/components/SectorDot";
import { Logo } from "@/components/SiteHeader";

export const revalidate = 60;

const HALL_ORDER = [9, 10, 11, 12, 14, 15, 16, 17];

export default async function Home() {
  const data = await getExpoData();
  const ix = indexData(data);
  const ev = venue.event;

  const counts: Record<number, { total: number; available: number }> = {};
  const hallSectors: Record<number, Map<string, number>> = {};
  for (const s of data.stalls) {
    counts[s.hall] ??= { total: 0, available: 0 };
    counts[s.hall].total++;
    if (s.status === "available") counts[s.hall].available++;
    const sec = ix.sectorOf(s);
    if (sec && sec.slug !== "general") {
      hallSectors[s.hall] ??= new Map();
      hallSectors[s.hall].set(sec.name, (hallSectors[s.hall].get(sec.name) ?? 0) + 1);
    }
  }
  const sectorCounts = data.sectors
    .map((s) => ({ ...s, n: data.exhibitors.filter((e) => e.sectors.includes(s.slug)).length }))
    .filter((s) => s.n > 0 && s.slug !== "general")
    .sort((a, b) => b.n - a.n);
  const large = data.stalls
    .filter((s) => s.exhibitorId && s.area >= 100)
    .sort((a, b) => b.area - a.area)
    .slice(0, 8);

  return (
    <div>
      {/* hero */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-[1fr_1.05fr] md:py-14">
          <div className="animate-rise">
            <p className="text-sm font-semibold text-accent">{ev.subtitle}</p>
            <h1 className="display mt-3 text-[clamp(2.4rem,5.6vw,4rem)]">{ev.name}</h1>
            <p className="mt-3 text-lg font-medium text-ink-2">
              {ev.dates} · {ev.venue}
            </p>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-mute">
              Find exhibitors by name, product or stall number, and get walking directions inside Halls 9 to 17.
            </p>
            <div className="mt-7 max-w-xl">
              <SearchBox data={data} big />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-mute">Try</span>
              {["Tent", "Carpets", "Cooler", "Flowers", "Lighting", "1402"].map((t) => (
                <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="chip !py-1">
                  {t}
                </Link>
              ))}
            </div>
          </div>
          <Link href="/3d" className="group relative block overflow-hidden rounded-2xl border border-line bg-paper-2 animate-rise [animation-delay:100ms]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/expo-3d.jpg"
              alt="3D view of the AAKAR 2027 halls with exhibitor stands, tents and visitors"
              width={1400}
              height={1000}
              className="aspect-[14/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
            />
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-sm font-semibold shadow-sm">
              <Box className="h-4 w-4 text-accent" /> Take the 3D tour <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>
        <div className="border-t border-line">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 px-4 sm:grid-cols-4">
            {[
              [String(data.stalls.length), "stalls"],
              [String(data.exhibitors.length), "exhibitors"],
              ["8", "halls"],
              ["4", "days, 11–14 Aug"],
            ].map(([n, l], i) => (
              <div key={l} className={`py-4 ${i ? "sm:border-l sm:border-line sm:pl-6" : ""}`}>
                <dt className="sr-only">{l}</dt>
                <dd className="text-2xl font-extrabold tracking-tight">
                  {n} <span className="text-sm font-medium text-mute">{l}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* plan your visit */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="display text-2xl md:text-3xl">Plan your visit</h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {[
            { href: "/map", Icon: MapIcon, t: "Floor map and directions", d: "Tap any stall for the walking route from Registration, an entrance or where you stand." },
            { href: "/3d", Icon: Box, t: "3D tour of the halls", d: "Fly over all eight halls or walk the aisles at eye level before you arrive." },
            { href: "/exhibitors", Icon: Search, t: "Exhibitor directory", d: `All ${data.exhibitors.length} exhibitors, A–Z and hall by hall, each with a stall page.` },
            { href: "/amenities", Icon: Toilet, t: "Visitor info", d: "Toilets, food, the Langar, entrances and exits, with directions to each." },
          ].map(({ href, Icon, t, d }) => (
            <Link key={href} href={href} className="group flex items-start gap-4 rounded-xl border border-line bg-white p-5 transition-colors hover:border-[#cfcdc6]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sign text-accent">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{t}</span>
                <span className="mt-1 block text-sm leading-relaxed text-mute">{d}</span>
              </span>
              <ChevronRight className="mt-2 h-5 w-5 shrink-0 text-mute transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>

      {/* halls */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1fr_380px]">
          <div>
            <h2 className="display text-2xl md:text-3xl">Halls at a glance</h2>
            <p className="mt-2 text-mute">Halls 14 to 17 sit beside Registration. Halls 9 to 12 are straight ahead through the Hall 9 entrance.</p>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {HALL_ORDER.map((h) => {
                const top = [...(hallSectors[h]?.entries() ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
                return (
                  <li key={h}>
                    <Link href={`/map?hall=${h}`} className="group flex items-center gap-4 py-3.5">
                      <span className="grid h-10 w-12 shrink-0 place-items-center rounded-md bg-paper text-[15px] font-extrabold">{h}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">Hall {h}</span>
                        <span className="block truncate text-sm text-mute">{top.length ? top.join(" · ") : "Mixed exhibitors"}</span>
                      </span>
                      <span className="text-sm tabular-nums text-mute">{counts[h]?.total ?? 0} stalls</span>
                      <ChevronRight className="h-4 w-4 text-mute" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="self-start rounded-xl border border-line bg-paper p-4">
            <HallDiagram counts={counts} />
          </div>
        </div>
      </section>

      {/* sectors */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex items-end justify-between">
          <h2 className="display text-2xl md:text-3xl">What you’ll find</h2>
          <Link href="/sectors" className="flex items-center gap-1 text-sm font-semibold text-accent">
            All sectors <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {sectorCounts.map((s) => (
            <Link key={s.slug} href={`/sector/${s.slug}`} className="rounded-xl border border-line bg-white p-4 transition-colors hover:border-[#cfcdc6]">
              <SectorDot color={s.color} />
              <div className="mt-3 font-semibold leading-tight">{s.name}</div>
              <div className="mt-1 text-sm text-mute">{s.n} exhibitors</div>
            </Link>
          ))}
        </div>
      </section>

      {/* large stands */}
      {large.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-14">
          <h2 className="display text-2xl md:text-3xl">Largest stands</h2>
          <div className="mt-6 overflow-hidden rounded-xl border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-mute">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Exhibitor</th>
                  <th className="px-4 py-2.5 font-semibold">Stall</th>
                  <th className="hidden px-4 py-2.5 font-semibold sm:table-cell">Hall</th>
                  <th className="hidden px-4 py-2.5 font-semibold sm:table-cell">Size</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {large.map((s) => {
                  const ex = ix.exOf(s)!;
                  const sec = ix.sectorOf(s);
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <Link href={`/stall/${encodeURIComponent(s.id)}`} className="font-semibold hover:text-accent">{ex.name}</Link>
                        {sec && sec.slug !== "general" && <span className="block text-xs text-mute">{sec.name}</span>}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{s.numbers[0]}</td>
                      <td className="hidden px-4 py-3 sm:table-cell">{s.hall}</td>
                      <td className="hidden px-4 py-3 tabular-nums sm:table-cell">{s.size} m</td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/map?stall=${encodeURIComponent(s.id)}&go=1`} className="font-semibold text-accent">Directions</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <footer className="bg-ink text-white/80">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
              {ev.name}, {ev.subtitle}. {ev.dates}, {ev.venue}.
            </p>
          </div>
          <div className="text-sm">
            <div className="font-semibold text-white">Organised by</div>
            <p className="mt-2 text-white/60">{ev.organiser}</p>
            <div className="mt-4 font-semibold text-white">Supported by</div>
            <p className="mt-2 text-white/60">{ev.supportedBy}</p>
          </div>
          <div className="text-sm">
            <div className="font-semibold text-white">Gold sponsors</div>
            <p className="mt-2 text-white/60">{ev.sponsors.join(" · ")}</p>
            <div className="mt-4 flex items-center gap-2 text-white/60">
              <Building2 className="h-4 w-4" /> {ev.halls}
            </div>
            <Link href="/admin" className="mt-4 inline-block text-white/60 underline underline-offset-4 hover:text-white">
              Organiser login
            </Link>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/40">
          Stall positions follow the organiser’s layout plan. Exhibitor details may change before the show.
        </div>
      </footer>
    </div>
  );
}
