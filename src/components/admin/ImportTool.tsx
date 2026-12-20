"use client";
import { useMemo, useState, useTransition } from "react";
import Papa from "papaparse";
import { Download, Upload } from "lucide-react";
import { importRows, type ImportRow, type ActionResult } from "@/app/admin/actions";
import { FormStatus } from "./FormStatus";

const FIELDS: { key: keyof ImportRow; label: string; match: RegExp }[] = [
  { key: "stall", label: "Stall no.", match: /stall|booth|stand/i },
  { key: "company", label: "Company", match: /company|exhibitor|firm|name/i },
  { key: "sector", label: "Sector", match: /sector|category|segment/i },
  { key: "products", label: "Products", match: /product|item|deal/i },
  { key: "phone", label: "Phone", match: /phone|mobile|contact no|tel/i },
  { key: "whatsapp", label: "WhatsApp", match: /whats/i },
  { key: "email", label: "Email", match: /mail/i },
  { key: "website", label: "Website", match: /web|url|site/i },
];

const TEMPLATE = "stall,company,sector,products,phone,whatsapp,email,website\n1402,Raj Furniture,Furniture,\"Banquet chairs, sofas\",9800000000,9800000000,info@example.com,https://example.com\n";

export function ImportTool({ knownStalls, sectors }: { knownStalls: string[]; sectors: string[] }) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [raw, setRaw] = useState<Record<string, string>[]>([]);
  const [map, setMap] = useState<Partial<Record<keyof ImportRow, string>>>({});
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const known = useMemo(() => new Set(knownStalls.map((s) => s.toUpperCase())), [knownStalls]);

  const load = async (file: File) => {
    setState(null);
    let rows: Record<string, string>[] = [];
    if (/\.xlsx$/i.test(file.name)) {
      const { readSheet } = await import("read-excel-file/browser");
      const sheet = (await readSheet(file)) as unknown as unknown[][];
      const head = (sheet[0] ?? []).map((h) => String(h ?? "").trim());
      rows = sheet.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] == null ? "" : String(r[i])])));
    } else {
      const text = await file.text();
      rows = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true }).data;
    }
    const head = Object.keys(rows[0] ?? {});
    setHeaders(head);
    setRaw(rows);
    const m: Partial<Record<keyof ImportRow, string>> = {};
    for (const f of FIELDS) {
      const h = head.find((x) => f.match.test(x) && !Object.values(m).includes(x));
      if (h) m[f.key] = h;
    }
    setMap(m);
  };

  const rows: (ImportRow & { problem?: string })[] = raw.map((r) => {
    const g = (k: keyof ImportRow) => (map[k] ? String(r[map[k]!] ?? "").trim() : "");
    const row: ImportRow & { problem?: string } = {
      stall: g("stall"),
      company: g("company"),
      sector: g("sector"),
      products: g("products"),
      phone: g("phone"),
      whatsapp: g("whatsapp"),
      email: g("email"),
      website: g("website"),
    };
    const bad = row.stall
      .split(/[,/]/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s && !known.has(s));
    if (!row.company) row.problem = "No company name";
    else if (!row.stall) row.problem = "No stall number";
    else if (bad.length) row.problem = `Stall ${bad.join(", ")} not on the plan`;
    return row;
  });
  const okRows = rows.filter((r) => !r.problem);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <label className="btn btn-sign cursor-pointer">
          <Upload className="h-4 w-4" /> Choose .xlsx or .csv
          <input type="file" accept=".xlsx,.csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
        </label>
        <a className="btn btn-ghost" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="aakar-exhibitors-template.csv">
          <Download className="h-4 w-4" /> Template
        </a>
      </div>
      <p className="text-xs text-mute">Sector names should match one of: {sectors.join(", ")}.</p>

      {headers.length > 0 && (
        <div className="sign p-4">
          <div className="eyebrow mb-3">Match your columns</div>
          <div className="grid gap-3 sm:grid-cols-4">
            {FIELDS.map((f) => (
              <label key={f.key} className="text-xs font-semibold">
                {f.label}
                <select className="field mt-1 !py-1.5 text-sm" value={map[f.key] ?? ""} onChange={(e) => setMap({ ...map, [f.key]: e.target.value || undefined })}>
                  <option value="">—</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className="text-sm">
            <b>{okRows.length}</b> rows ready, <b className="text-rose">{rows.length - okRows.length}</b> with problems (skipped).
          </div>
          <div className="sign max-h-[50vh] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-paper-2">
                <tr>
                  <th className="px-3 py-2">Stall</th>
                  <th className="px-3 py-2">Company</th>
                  <th className="px-3 py-2">Sector</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.slice(0, 500).map((r, i) => (
                  <tr key={i} className={r.problem ? "bg-rose/5" : ""}>
                    <td className="stallno px-3 py-1.5">{r.stall}</td>
                    <td className="px-3 py-1.5">{r.company}</td>
                    <td className="px-3 py-1.5">{r.sector}</td>
                    <td className="px-3 py-1.5">{r.phone}</td>
                    <td className="px-3 py-1.5 text-xs">{r.problem ? <span className="text-rose">{r.problem}</span> : "✓"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <FormStatus state={state} />
          <button
            className="btn btn-sign"
            disabled={pending || okRows.length === 0}
            onClick={() => start(async () => setState(await importRows(okRows.map(({ problem: _p, ...r }) => r))))}
          >
            {pending ? "Importing…" : `Import ${okRows.length} rows`}
          </button>
        </>
      )}
    </div>
  );
}
