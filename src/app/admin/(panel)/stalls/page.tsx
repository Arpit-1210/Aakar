import Link from "next/link";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { StallRowForm } from "@/components/admin/StallRowForm";

const PER = 50;

export default async function AdminStalls({ searchParams }: { searchParams: Promise<{ hall?: string; status?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  const data = await getExpoData();
  const ix = indexData(data);
  const hall = sp.hall ? Number(sp.hall) : null;
  const q = (sp.q ?? "").toUpperCase();
  const rows = data.stalls.filter(
    (s) => (!hall || s.hall === hall) && (!sp.status || s.status === sp.status) && (!q || s.numbers.some((n) => n.includes(q)) || (ix.exOf(s)?.name.toUpperCase().includes(q) ?? false)),
  );
  const page = Math.max(1, Number(sp.page ?? 1));
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const slice = rows.slice((page - 1) * PER, page * PER);
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (hall) u.set("hall", String(hall));
    if (sp.status) u.set("status", sp.status);
    if (sp.q) u.set("q", sp.q);
    u.set("page", String(p));
    return `/admin/stalls?${u}`;
  };

  return (
    <div>
      <div className="eyebrow">{rows.length} stalls</div>
      <h1 className="display mt-1 text-4xl">Stalls</h1>
      <form className="mt-5 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Stall no. or company" className="field max-w-[200px]" />
        <select name="hall" defaultValue={sp.hall ?? ""} className="field max-w-[140px]">
          <option value="">All halls</option>
          {[9, 10, 11, 12, 14, 15, 16, 17].map((h) => (
            <option key={h} value={h}>Hall {h}</option>
          ))}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="field max-w-[160px]">
          <option value="">Any status</option>
          <option value="available">Available</option>
          <option value="booked">Booked</option>
          <option value="blocked">Blocked</option>
        </select>
        <button className="btn btn-ink">Filter</button>
      </form>
      <datalist id="exhibitor-names">
        {data.exhibitors.map((e) => (
          <option key={e.id} value={e.name} />
        ))}
      </datalist>
      <div className="sign mt-4 overflow-x-auto">
        <div className="grid min-w-[760px] grid-cols-[90px_60px_80px_minmax(200px,1fr)_120px_80px_80px] gap-2 border-b-[1.5px] border-ink bg-paper-2 px-3 py-2 text-xs font-bold uppercase">
          <span>Stall</span><span>Hall</span><span>Size</span><span>Exhibitor</span><span>Status</span><span>Premium</span><span />
        </div>
        <div className="min-w-[760px] divide-y divide-line">
          {slice.map((s) => (
            <StallRowForm key={s.id} stall={s} exhibitorName={ix.exOf(s)?.name ?? ""} />
          ))}
        </div>
      </div>
      {pages > 1 && (
        <div className="mt-4 flex items-center gap-2 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="btn btn-ghost !py-1.5">← Prev</Link>}
          <span className="stallno">{page} / {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="btn btn-ghost !py-1.5">Next →</Link>}
        </div>
      )}
    </div>
  );
}
