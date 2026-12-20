import type { Metadata } from "next";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { ExhibitorRow } from "@/components/ExhibitorRow";

export const metadata: Metadata = { title: "Exhibitors A–Z" };
export const revalidate = 60;

export default async function ExhibitorsPage({ searchParams }: { searchParams: Promise<{ hall?: string }> }) {
  const { hall } = await searchParams;
  const data = await getExpoData();
  const ix = indexData(data);
  const h = hall ? Number(hall) : null;
  const list = data.exhibitors.filter((e) => !h || (ix.stallsByEx.get(e.id) ?? []).some((s) => s.hall === h));
  const groups = new Map<string, typeof list>();
  for (const e of list) {
    const k = /[A-Z]/i.test(e.name[0]) ? e.name[0].toUpperCase() : "#";
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const letters = [...groups.keys()].sort();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="eyebrow">{list.length} exhibitors</div>
      <h1 className="display mt-1 text-4xl">Exhibitors A–Z</h1>
      <div className="no-scrollbar mt-5 flex gap-1.5 overflow-x-auto">
        <a href="/exhibitors" className={`rounded border-[1.5px] border-ink px-2.5 py-1 text-xs font-bold ${!h ? "bg-sign" : "bg-card"}`}>All halls</a>
        {[9, 10, 11, 12, 14, 15, 16, 17].map((x) => (
          <a key={x} href={`/exhibitors?hall=${x}`} className={`rounded border-[1.5px] border-ink px-2.5 py-1 text-xs font-bold ${h === x ? "bg-sign" : "bg-card"}`}>
            Hall {x}
          </a>
        ))}
      </div>
      <div className="sticky top-14 z-10 -mx-4 mt-4 flex flex-wrap gap-1 bg-paper/95 px-4 py-2 backdrop-blur">
        {letters.map((l) => (
          <a key={l} href={`#l-${l}`} className="stallno grid h-7 w-7 place-items-center rounded text-xs hover:bg-sign">{l}</a>
        ))}
      </div>
      {letters.map((l) => (
        <section key={l} id={`l-${l}`} className="mt-6 scroll-mt-28">
          <div className="display text-2xl">{l}</div>
          <ul className="sign mt-2 divide-y divide-line">
            {groups.get(l)!.map((e) => (
              <ExhibitorRow key={e.id} ex={e} stalls={ix.stallsByEx.get(e.id) ?? []} ix={ix} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
