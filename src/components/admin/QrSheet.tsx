"use client";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Printer } from "lucide-react";

interface Item {
  id: string;
  title: string;
  sub: string;
  hall: number;
}

export function QrSheet({ items, siteUrl }: { items: Item[]; siteUrl: string }) {
  const [hall, setHall] = useState<number | "all" | "gates">("gates");
  const [base, setBase] = useState(siteUrl);
  const [codes, setCodes] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!siteUrl) setBase(window.location.origin);
  }, [siteUrl]);

  const shown = useMemo(
    () => items.filter((i) => (hall === "all" ? true : hall === "gates" ? i.hall === 0 : i.hall === hall)),
    [items, hall],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const out: Record<string, string> = {};
      for (const i of shown) {
        out[i.id] = await QRCode.toDataURL(`${base}/s/${encodeURIComponent(i.id)}`, { margin: 1, width: 360, errorCorrectionLevel: "M", color: { dark: "#17152b", light: "#ffffff" } });
      }
      if (alive) setCodes(out);
    })();
    return () => {
      alive = false;
    };
  }, [shown, base]);

  return (
    <div>
      <div className="no-print">
        <div className="eyebrow">Print & stick</div>
        <h1 className="display mt-1 text-4xl">QR codes</h1>
        <p className="mt-2 max-w-2xl text-ink-2">
          Stick one on every stall fascia, pillar and entrance. Scanning it with any phone camera opens the map with &ldquo;You are here&rdquo;
          set to that spot. Print on A4; each card is about 6 cm.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold">
            Show
            <select className="field mt-1 !py-1.5" value={String(hall)} onChange={(e) => setHall(e.target.value === "all" || e.target.value === "gates" ? e.target.value : Number(e.target.value))}>
              <option value="gates">Entrances</option>
              {[9, 10, 11, 12, 14, 15, 16, 17].map((h) => (
                <option key={h} value={h}>Hall {h} stalls</option>
              ))}
              <option value="all">Everything ({items.length})</option>
            </select>
          </label>
          <label className="text-xs font-semibold">
            Site address in the QR
            <input className="field mt-1 !py-1.5 w-72" value={base} onChange={(e) => setBase(e.target.value.replace(/\/$/, ""))} />
          </label>
          <button className="btn btn-sign" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print {shown.length}</button>
        </div>
        {base.includes("localhost") && <p className="mt-2 text-xs font-semibold text-rose">Set the real website address before printing; localhost codes won&apos;t work on visitors&apos; phones.</p>}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-2">
        {shown.map((i) => (
          <div key={i.id} className="break-inside-avoid rounded border-[1.5px] border-ink bg-white p-3 text-center">
            <div className="eyebrow !text-ink">You are here · AAKAR 2027</div>
            {codes[i.id] ? <img src={codes[i.id]} alt={`QR for ${i.title}`} className="mx-auto my-2 aspect-square w-full max-w-[160px]" /> : <div className="mx-auto my-2 aspect-square w-full max-w-[160px] bg-paper-2" />}
            <div className="display text-xl">{i.title}</div>
            <div className="text-xs text-mute">{i.sub} · scan for directions</div>
          </div>
        ))}
      </div>
    </div>
  );
}
