import Link from "next/link";
import { Plus } from "lucide-react";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { SectorDot } from "@/components/SectorDot";

export default async function AdminExhibitors({ searchParams }: { searchParams: Promise<{ q?: string; sector?: string }> }) {
  const { q = "", sector = "" } = await searchParams;
  const data = await getExpoData();
  const ix = indexData(data);
  const needle = q.toLowerCase();
  const rows = data.exhibitors.filter(
    (e) => (!needle || e.name.toLowerCase().includes(needle) || (ix.stallsByEx.get(e.id) ?? []).some((s) => s.numbers.join(" ").toLowerCase().includes(needle))) && (!sector || e.sectors.includes(sector)),
  );
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">{rows.length} of {data.exhibitors.length}</div>
          <h1 className="display mt-1 text-4xl">Exhibitors</h1>
        </div>
        <Link href="/admin/exhibitors/new" className="btn btn-sign"><Plus className="h-4 w-4" /> New exhibitor</Link>
      </div>
      <form className="mt-5 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Name or stall no." className="field max-w-xs" />
        <select name="sector" defaultValue={sector} className="field max-w-[220px]">
          <option value="">All sectors</option>
          {data.sectors.map((s) => (
            <option key={s.slug} value={s.slug}>{s.name}</option>
          ))}
        </select>
        <button className="btn btn-ink">Filter</button>
      </form>
      <div className="sign mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b-[1.5px] border-ink bg-paper-2">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Stalls</th>
              <th className="px-3 py-2">Sector</th>
              <th className="px-3 py-2">Contact</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((e) => {
              const st = ix.stallsByEx.get(e.id) ?? [];
              return (
                <tr key={e.id} className="hover:bg-paper-2/60">
                  <td className="px-3 py-2 font-semibold">{e.name}</td>
                  <td className="stallno px-3 py-2 text-xs">{st.map((s) => s.numbers[0]).join(", ") || "—"}</td>
                  <td className="px-3 py-2">
                    {e.sectors.map((s) => {
                      const x = ix.sectorBySlug.get(s);
                      return x ? <span key={s} className="mr-2 inline-flex items-center gap-1 text-xs"><SectorDot color={x.color} />{x.name}</span> : null;
                    })}
                  </td>
                  <td className="px-3 py-2 text-xs text-mute">{e.phone || e.email || "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`/admin/exhibitors/${encodeURIComponent(e.id)}`} className="font-bold underline">Edit</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
