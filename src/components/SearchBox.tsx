"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { ExpoData } from "@/lib/types";
import { buildSearchDocs, makeSearcher, docHref, type SearchDoc } from "@/lib/search";
import { track } from "@/lib/analytics";

export function SearchBox({ data, big = false, initial = "", autoFocus = false }: { data: ExpoData; big?: boolean; initial?: string; autoFocus?: boolean }) {
  const docs = useMemo(() => buildSearchDocs(data), [data]);
  const search = useMemo(() => makeSearcher(docs), [docs]);
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const sug = useMemo(() => (q.trim() ? search(q, 7) : []), [q, search]);

  const go = (d?: SearchDoc) => {
    if (q.trim()) track("search", { query: q });
    if (d) router.push(docHref(d));
    else if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
    setOpen(false);
  };

  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className={`sign flex items-center gap-3 ${big ? "px-4 py-1.5" : "px-3"}`}
      >
        <Search className={big ? "h-5 w-5" : "h-4 w-4"} />
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Search company, product, sector or stall number"
          className={`w-full bg-transparent outline-none placeholder:text-mute ${big ? "h-12 text-lg" : "h-11"}`}
          aria-label="Search the expo"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Clear">
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" className="btn btn-sign hidden !py-2 sm:inline-flex">Find</button>
      </form>
      {open && sug.length > 0 && (
        <ul className="sign absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden py-1">
          {sug.map((d) => (
            <li key={d.key}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => go(d)} className="flex w-full items-start gap-3 px-4 py-2 text-left hover:bg-paper-2">
                <span className="mt-1 w-16 shrink-0 eyebrow !text-[9px]">{d.kind}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{d.title}</span>
                  <span className="block truncate text-xs text-mute">{d.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
