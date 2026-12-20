import Link from "next/link";
import type { Metadata } from "next";
import { getExpoData } from "@/lib/data";

export const metadata: Metadata = { title: "Sectors" };
export const revalidate = 60;

export default async function SectorsPage() {
  const data = await getExpoData();
  const rows = data.sectors.map((s) => {
    const exs = data.exhibitors.filter((e) => e.sectors.includes(s.slug));
    const ids = new Set(exs.map((e) => e.id));
    const halls = [...new Set(data.stalls.filter((st) => st.exhibitorId && ids.has(st.exhibitorId)).map((st) => st.hall))].sort((a, b) => a - b);
    return { ...s, n: exs.length, halls, sample: exs.slice(0, 4).map((e) => e.name) };
  });
  const available = data.stalls.filter((s) => s.status === "available").length;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="display text-4xl">Sectors</h1>
      <p className="mt-2 max-w-xl text-ink-2">Pick a sector to light up every stall of that kind on the map.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((s, i) => (
          <Link
            key={s.slug}
            href={`/sector/${s.slug}`}
            className="sign group relative block overflow-hidden p-5 transition-transform hover:-translate-y-0.5 animate-rise"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span className="absolute inset-y-0 left-0 w-2" style={{ background: s.color }} />
            <div className="flex items-baseline justify-between pl-2">
              <div className="display-narrow text-2xl">{s.name}</div>
              <div className="stallno text-2xl">{s.n}</div>
            </div>
            <div className="eyebrow mt-1 pl-2">{s.halls.length ? `Halls ${s.halls.join(" · ")}` : "No stalls yet"}</div>
            <div className="mt-3 line-clamp-2 pl-2 text-sm text-ink-2">{s.sample.join(", ")}{s.n > 4 ? "…" : ""}</div>
          </Link>
        ))}
        <Link href="/map?sector=available" className="sign hazard relative block p-5 text-ink">
          <div className="inline-block bg-sign px-2 py-1">
            <div className="display-narrow text-2xl">Available stalls</div>
            <div className="eyebrow !text-ink">{available} still open for booking</div>
          </div>
        </Link>
      </div>
    </div>
  );
}
