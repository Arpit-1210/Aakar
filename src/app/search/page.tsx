import Link from "next/link";
import type { Metadata } from "next";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { buildSearchDocs, makeSearcher, docHref } from "@/lib/search";
import { SearchBox } from "@/components/SearchBox";
import { ExhibitorRow } from "@/components/ExhibitorRow";
import { SectorDot } from "@/components/SectorDot";

export const metadata: Metadata = { title: "Search" };
export const revalidate = 60;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const data = await getExpoData();
  const ix = indexData(data);
  const results = q ? makeSearcher(buildSearchDocs(data))(q, 60) : [];
  const sectors = results.filter((r) => r.kind === "sector");
  const exs = results.filter((r) => r.kind === "exhibitor");
  const others = results.filter((r) => r.kind === "stall" || r.kind === "amenity");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="display text-4xl">Search</h1>
      <div className="mt-5">
        <SearchBox data={data} initial={q} autoFocus={!q} />
      </div>
      {q && (
        <p className="eyebrow mt-6">
          {results.length} results for &ldquo;{q}&rdquo;
        </p>
      )}
      {sectors.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {sectors.map((s) =>
            s.kind === "sector" ? (
              <Link key={s.key} href={docHref(s)} className="chip hover:bg-sign">
                <SectorDot color={s.color} /> {s.title} <span className="text-mute">· {s.sub}</span>
              </Link>
            ) : null,
          )}
        </div>
      )}
      {exs.length > 0 && (
        <ul className="sign mt-4 divide-y divide-line">
          {exs.map((r) => {
            if (r.kind !== "exhibitor") return null;
            const ex = ix.exById.get(r.key.slice(3));
            if (!ex) return null;
            return <ExhibitorRow key={r.key} ex={ex} stalls={ix.stallsByEx.get(ex.id) ?? []} ix={ix} />;
          })}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="sign mt-4 divide-y divide-line">
          {others.map((r) => (
            <li key={r.key}>
              <Link href={docHref(r)} className="block px-4 py-3 hover:bg-paper-2">
                <span className="font-semibold">{r.title}</span>
                <span className="block text-xs text-mute">{r.kind === "amenity" ? "Amenity" : r.sub}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q && results.length === 0 && (
        <div className="sign mt-6 p-6 text-center">
          <div className="display-narrow text-2xl">Nothing found</div>
          <p className="mt-2 text-sm text-mute">Try a shorter word, a stall number like 1402, or browse sectors.</p>
          <Link href="/sectors" className="btn btn-sign mt-4">Browse sectors</Link>
        </div>
      )}
    </div>
  );
}
