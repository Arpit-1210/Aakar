import Link from "next/link";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { supabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getAdmin } from "@/lib/admin";
import { SyncButton } from "@/components/admin/SyncButton";

interface Ev {
  type: string;
  stall_id: string | null;
  sector: string | null;
  query: string | null;
  created_at: string;
}

function top<T extends string>(items: (T | null)[], n = 8) {
  const m = new Map<T, number>();
  for (const i of items) if (i) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function Bars({ rows, label }: { rows: [string, number][]; label: (k: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length) return <p className="text-sm text-mute">No data yet.</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map(([k, v]) => (
        <li key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <div className="relative overflow-hidden rounded bg-paper-2">
            <div className="absolute inset-y-0 left-0 bg-sign" style={{ width: `${(v / max) * 100}%` }} />
            <span className="relative block truncate px-2 py-1">{label(k)}</span>
          </div>
          <span className="stallno text-xs">{v}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function AdminHome() {
  const data = await getExpoData();
  const ix = indexData(data);
  const booked = data.stalls.filter((s) => s.status === "booked").length;
  const avail = data.stalls.filter((s) => s.status === "available");
  const area = data.stalls.reduce((a, s) => a + s.area, 0);
  const availArea = avail.reduce((a, s) => a + s.area, 0);
  const unsectored = data.exhibitors.filter((e) => !e.sectors.length || e.sectors.includes("general")).length;

  let events: Ev[] = [];
  let dbStalls = -1;
  const admin = await getAdmin();
  if (supabaseConfigured) {
    const sbc = await createSupabaseServer();
    const { count: c } = await sbc.from("expo_stalls").select("id", { count: "exact", head: true });
    dbStalls = c ?? 0;
    const sb = await createSupabaseServer();
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const { data: ev } = await sb.from("expo_events").select("type,stall_id,sector,query,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(10000);
    events = (ev ?? []) as Ev[];
  }
  const count = (t: string) => events.filter((e) => e.type === t).length;
  const days = [...Array(14)].map((_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400_000);
    const key = d.toISOString().slice(0, 10);
    return { key, n: events.filter((e) => e.created_at.startsWith(key)).length, label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) };
  });
  const dmax = Math.max(1, ...days.map((d) => d.n));
  const stallName = (id: string) => {
    const s = ix.findStall(id);
    const ex = s ? ix.exOf(s) : null;
    return `${id}${ex ? ` · ${ex.name}` : ""}`;
  };

  return (
    <div>
      <div className="eyebrow">Overview</div>
      <h1 className="display mt-1 text-4xl">AAKAR 2027</h1>
      <p className="mt-1 text-sm text-mute">Data source: {data.source === "supabase" ? "Supabase (live)" : "bundled floor-plan seed"}</p>
      {admin?.mode === "live" && admin.role === "owner" && (
        <div className="mt-4">
          <SyncButton empty={dbStalls === 0} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Stalls", data.stalls.length, `${Math.round(area).toLocaleString("en-IN")} m² total`],
          ["Booked", booked, `${Math.round((booked / data.stalls.length) * 100)}% of stalls`],
          ["Available", avail.length, `${Math.round(availArea).toLocaleString("en-IN")} m² open`],
          ["Exhibitors", data.exhibitors.length, `${unsectored} need a sector`],
        ].map(([t, n, d]) => (
          <div key={t as string} className="sign p-4">
            <div className="eyebrow">{t}</div>
            <div className="display mt-2 text-4xl">{n}</div>
            <div className="mt-1 text-xs text-mute">{d}</div>
          </div>
        ))}
      </div>

      <h2 className="display mt-10 text-2xl">Visitor analytics <span className="eyebrow align-middle">last 30 days</span></h2>
      {!supabaseConfigured && <p className="mt-2 text-sm text-mute">Analytics start recording once Supabase is connected.</p>}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Searches", count("search")],
          ["Stall views", count("view_stall")],
          ["Routes", count("navigate")],
          ["3D sessions", count("view_3d")],
          ["QR scans", count("scan_qr")],
        ].map(([t, n]) => (
          <div key={t as string} className="sign p-3">
            <div className="eyebrow">{t}</div>
            <div className="stallno mt-1 text-2xl">{n}</div>
          </div>
        ))}
      </div>

      <div className="sign mt-4 p-4">
        <div className="eyebrow mb-3">Activity per day</div>
        <div className="flex h-32 items-end gap-1.5">
          {days.map((d) => (
            <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t bg-ink" style={{ height: `${(d.n / dmax) * 100}%`, minHeight: d.n ? 3 : 1 }} title={`${d.n} events`} />
              <span className="hidden text-[9px] text-mute sm:block">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="sign p-4">
          <div className="eyebrow mb-3">Top searches</div>
          <Bars rows={top(events.filter((e) => e.type === "search").map((e) => e.query))} label={(k) => k} />
        </div>
        <div className="sign p-4">
          <div className="eyebrow mb-3">Most navigated-to stalls</div>
          <Bars rows={top(events.filter((e) => e.type === "navigate").map((e) => e.stall_id))} label={stallName} />
        </div>
        <div className="sign p-4">
          <div className="eyebrow mb-3">Sector demand</div>
          <Bars rows={top(events.filter((e) => e.type === "sector").map((e) => e.sector))} label={(k) => ix.sectorBySlug.get(k)?.name ?? k} />
        </div>
      </div>
      <div className="sign mt-4 p-4">
        <div className="eyebrow mb-3">Most viewed stalls (good for selling premium spots)</div>
        <Bars rows={top(events.filter((e) => e.type === "view_stall").map((e) => e.stall_id), 12)} label={stallName} />
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/admin/import" className="btn btn-sign">Import exhibitor Excel</Link>
        <Link href="/admin/qr" className="btn btn-ghost">Print QR codes</Link>
        <Link href="/admin/stalls?status=available" className="btn btn-ghost">Available stalls</Link>
      </div>
    </div>
  );
}
