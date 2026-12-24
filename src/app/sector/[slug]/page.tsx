import Link from "next/link";
import { notFound } from "next/navigation";
import { Map as MapIcon } from "lucide-react";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { ExhibitorRow } from "@/components/ExhibitorRow";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getExpoData();
  const s = data.sectors.find((x) => x.slug === slug);
  return { title: s ? s.name : "Sector" };
}

export default async function SectorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getExpoData();
  const ix = indexData(data);
  const sector = ix.sectorBySlug.get(slug);
  if (!sector) notFound();
  const exs = data.exhibitors.filter((e) => e.sectors.includes(slug));
  const byHall = new Map<number, typeof exs>();
  for (const e of exs) {
    const h = (ix.stallsByEx.get(e.id) ?? [])[0]?.hall ?? 0;
    byHall.set(h, [...(byHall.get(h) ?? []), e]);
  }
  const halls = [...byHall.keys()].sort((a, b) => a - b);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/sectors" className="eyebrow hover:underline">← All sectors</Link>
      <div className="mt-3 flex items-center gap-3">
        <span className="h-10 w-3 rounded-sm border border-line" style={{ background: sector.color }} />
        <h1 className="display text-4xl">{sector.name}</h1>
      </div>
      <p className="mt-2 text-ink-2">{exs.length} exhibitors in Halls {halls.join(", ")}</p>
      <Link href={`/map?sector=${slug}`} className="btn btn-sign mt-5">
        <MapIcon className="h-4 w-4" /> Show all on the map
      </Link>
      {slug === "general" && (
        <p className="mt-4 rounded border border-dashed border-line/40 p-3 text-sm text-mute">
          These names are printed as short forms on the layout plan, so their sector isn&apos;t known yet. The organiser can set it in the admin panel.
        </p>
      )}
      {halls.map((h) => (
        <section key={h} className="mt-7">
          <div className="eyebrow">Hall {h}</div>
          <ul className="sign mt-2 divide-y divide-line">
            {byHall.get(h)!.map((e) => (
              <ExhibitorRow key={e.id} ex={e} stalls={ix.stallsByEx.get(e.id) ?? []} ix={ix} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
