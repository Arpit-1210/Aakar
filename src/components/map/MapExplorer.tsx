"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Box, Crosshair, Flag, LocateFixed, MapPin, Minus, Navigation,
  Plus, QrCode, RotateCcw, Search, X, Footprints, ChevronDown, ChevronUp, Info, Phone,
} from "lucide-react";
import type { ExpoData, Place, Point } from "@/lib/types";
import { indexData, stallLabel, AVAILABLE_COLOR } from "@/lib/expo";
import { buildSearchDocs, makeSearcher, type SearchDoc } from "@/lib/search";
import { resolvePlace, landmarks, type Resolved } from "@/lib/places";
import { routeBetween } from "@/lib/nav/useRouter";
import { buildSteps, fmtDist, walkMinutes, type Step } from "@/lib/nav/directions";
import { getHere, setHere, placeToParam, paramToPlace } from "@/lib/here";
import { track } from "@/lib/analytics";
import { venue, KIND_LABEL } from "@/lib/venue";
import { VenueMap, type MapHandle } from "./VenueMap";
import { SectorDot } from "../SectorDot";
import { QrScanButton } from "../QrScanButton";

const STEP_ICON: Record<Step["icon"], React.ComponentType<{ className?: string }>> = {
  start: Footprints,
  straight: ArrowUp,
  left: ArrowLeft,
  right: ArrowRight,
  "slight-left": ArrowUpLeft,
  "slight-right": ArrowUpRight,
  arrive: Flag,
};

export function MapExplorer({ data }: { data: ExpoData }) {
  const ix = useMemo(() => indexData(data), [data]);
  const docs = useMemo(() => buildSearchDocs(data), [data]);
  const search = useMemo(() => makeSearcher(docs), [docs]);
  const lms = useMemo(() => landmarks(ix, data.stalls), [ix, data.stalls]);
  const params = useSearchParams();
  const map = useRef<MapHandle>(null);

  const [selected, setSelected] = useState<Place | null>(null);
  const [from, setFrom] = useState<Place>({ type: "start" });
  const [navigating, setNavigating] = useState(false);
  const [sector, setSector] = useState<string | null>(params.get("sector"));
  const [hall, setHall] = useState<number | null>(params.get("hall") ? Number(params.get("hall")) : null);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [showSuggest, setShowSuggest] = useState(false);
  const [pickingStart, setPickingStart] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);

  // ---- initial state from URL / stored position
  useEffect(() => {
    const here = getHere();
    const fromParam = paramToPlace(params.get("from"));
    setFrom(fromParam ?? here);
    const to = params.get("stall") ?? params.get("to");
    const am = params.get("amenity");
    if (to) {
      const p = paramToPlace(to);
      if (p) {
        setSelected(p);
        if (params.get("go") === "1") setNavigating(true);
      }
    } else if (am) {
      setSelected({ type: "amenity", id: am });
      if (params.get("go") === "1") setNavigating(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromR = useMemo(() => resolvePlace(from, ix), [from, ix]);
  const selR = useMemo(() => (selected ? resolvePlace(selected, ix) : null), [selected, ix]);
  const selStall = selected?.type === "stall" ? ix.findStall(selected.id) : null;
  const selEx = selStall ? ix.exOf(selStall) : null;
  const selAmenity = selected?.type === "amenity" ? venue.amenities.find((a) => a.id === selected.id) : null;

  const route = useMemo(() => {
    if (!navigating || !fromR || !selR) return null;
    return routeBetween(fromR, selR);
  }, [navigating, fromR, selR]);
  const steps = useMemo(
    () => (route && fromR && selR ? buildSteps(route.points, lms, fromR.short, selR.short) : []),
    [route, fromR, selR, lms],
  );

  // ---- matching set for highlight
  const matchIds = useMemo(() => {
    let ids: Set<string> | null = null;
    if (sector === "available") {
      ids = new Set(data.stalls.filter((s) => s.status === "available").map((s) => s.id));
    } else if (sector) {
      ids = new Set(data.stalls.filter((s) => s.exhibitorId && ix.exById.get(s.exhibitorId)?.sectors.includes(sector)).map((s) => s.id));
    }
    if (hall) {
      const h = new Set(data.stalls.filter((s) => s.hall === hall).map((s) => s.id));
      ids = ids ? new Set([...ids].filter((i) => h.has(i))) : h;
    }
    return ids;
  }, [sector, hall, data.stalls, ix]);

  // ---- camera follow
  useEffect(() => {
    if (route) {
      map.current?.focusPoints(route.points, 10);
    } else if (selR?.rect) {
      map.current?.focusBox(selR.rect.x, selR.rect.y, selR.rect.w, selR.rect.h, 16);
    }
  }, [route, selR]);

  useEffect(() => {
    if (!sector || !matchIds || matchIds.size === 0) return;
    const pts = data.stalls.filter((s) => matchIds.has(s.id)).flatMap((s) => [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y + s.h }]);
    map.current?.focusPoints(pts, 6);
  }, [sector, matchIds, data.stalls]);

  useEffect(() => {
    if (!hall) return;
    const h = venue.halls.find((x) => x.id === hall);
    if (h) map.current?.focusBox(h.box[0], h.box[1], h.box[2] - h.box[0], h.box[3] - h.box[1], 2);
  }, [hall]);

  // ---- url sync (shareable)
  useEffect(() => {
    const sp = new URLSearchParams();
    if (selected) {
      if (selected.type === "stall") sp.set("stall", selected.id);
      if (selected.type === "amenity") sp.set("amenity", selected.id);
    }
    if (navigating) {
      sp.set("go", "1");
      sp.set("from", placeToParam(from));
    }
    if (sector) sp.set("sector", sector);
    const qs = sp.toString();
    window.history.replaceState(null, "", qs ? `/map?${qs}` : "/map");
  }, [selected, navigating, from, sector]);

  const selectStall = useCallback(
    (id: string) => {
      setSelected({ type: "stall", id });
      setNavigating(false);
      setShowSuggest(false);
      track("view_stall", { stall_id: id });
    },
    [],
  );

  const startNav = () => {
    if (!selected) return;
    setNavigating(true);
    setStepsOpen(false);
    track("navigate", { stall_id: selected.type === "stall" ? selected.id : undefined, meta: { from: placeToParam(from), to: placeToParam(selected) } });
  };

  const chooseFrom = (p: Place) => {
    setFrom(p);
    setHere(p);
    setPickingStart(false);
    setPinMode(false);
  };

  const onEmptyTap = (p: Point) => {
    if (pinMode) {
      chooseFrom({ type: "point", x: p.x, y: p.y, label: "Pinned point" });
      return;
    }
    if (!navigating) setSelected(null);
  };

  const suggestions = useMemo(() => (q.trim().length >= 1 ? search(q, 8) : []), [q, search]);
  const pickDoc = (d: SearchDoc) => {
    setShowSuggest(false);
    if (d.kind === "exhibitor") {
      if (d.stallIds[0]) selectStall(d.stallIds[0]);
    } else if (d.kind === "stall") selectStall(d.stallId);
    else if (d.kind === "sector") {
      setSector(d.slug);
      setSelected(null);
      setNavigating(false);
      track("sector", { sector: d.slug });
    } else if (d.kind === "amenity") {
      setSelected({ type: "amenity", id: d.amenityId });
      setNavigating(false);
    }
    setQ(d.title);
    track("search", { query: q });
  };

  const hereR = fromR?.point ?? null;
  const destPoint = selR ? (route ? route.points[route.points.length - 1] : selR.point) : null;
  const sectorObj = sector === "available" ? { slug: "available", name: "Available stalls", color: AVAILABLE_COLOR } : sector ? ix.sectorBySlug.get(sector) : null;

  return (
    <div className="relative h-[calc(100dvh-56px-64px)] md:h-[calc(100dvh-56px)]">
      <VenueMap
        ref={map}
        stalls={data.stalls}
        ix={ix}
        selectedId={selected?.type === "stall" ? ix.findStall(selected.id)?.id ?? null : null}
        matchIds={matchIds}
        route={route?.points ?? null}
        here={hereR}
        dest={destPoint}
        onStallTap={(id) => (pinMode ? chooseFrom({ type: "stall", id }) : selectStall(id))}
        onAmenityTap={(id) => {
          setSelected({ type: "amenity", id });
          setNavigating(false);
        }}
        onEmptyTap={onEmptyTap}
      />

      {/* top bar: search + filters */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-3">
        <div className="pointer-events-auto relative mx-auto max-w-xl">
          <div className="sign flex items-center gap-2 px-3">
            <Search className="h-4 w-4 shrink-0" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setShowSuggest(true);
              }}
              onFocus={() => setShowSuggest(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && suggestions[0]) pickDoc(suggestions[0]);
              }}
              placeholder="Company, product, sector or stall no."
              className="h-11 w-full bg-transparent text-[15px] outline-none placeholder:text-mute"
              aria-label="Search the expo"
            />
            {q && (
              <button onClick={() => { setQ(""); setShowSuggest(false); }} aria-label="Clear search">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {showSuggest && suggestions.length > 0 && (
            <ul className="sign absolute inset-x-0 top-[calc(100%+6px)] max-h-[50vh] overflow-auto py-1">
              {suggestions.map((d) => (
                <li key={d.key}>
                  <button onClick={() => pickDoc(d)} className="flex w-full items-start gap-3 px-3 py-2 text-left hover:bg-paper-2">
                    <span className="mt-0.5 w-14 shrink-0 eyebrow !text-[9px]">{d.kind}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{d.title}</span>
                      <span className="block truncate text-xs text-mute">{d.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
            {sectorObj ? (
              <button className="chip !bg-ink !text-paper" onClick={() => setSector(null)}>
                <SectorDot color={sectorObj.color} /> {sectorObj.name} <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              [...data.sectors, { slug: "available", name: "Available stalls", color: AVAILABLE_COLOR }].map((s) => (
                <button key={s.slug} className="chip" onClick={() => { setSector(s.slug); track("sector", { sector: s.slug }); }}>
                  <SectorDot color={s.color} /> {s.name}
                </button>
              ))
            )}
          </div>
          <div className="no-scrollbar mt-1 flex gap-1.5 overflow-x-auto">
            {[17, 16, 15, 14, 12, 11, 10, 9].map((h) => (
              <button
                key={h}
                onClick={() => setHall(hall === h ? null : h)}
                className={`rounded border-[1.5px] border-ink px-2 py-0.5 text-xs font-bold ${hall === h ? "bg-sign" : "bg-card"}`}
              >
                H{h}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* map controls */}
      <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
        <button className="btn btn-ghost !p-2.5" onClick={() => map.current?.zoomBy(1.6)} aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
        <button className="btn btn-ghost !p-2.5" onClick={() => map.current?.zoomBy(1 / 1.6)} aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
        <button className="btn btn-ghost !p-2.5" onClick={() => map.current?.reset()} aria-label="Show whole venue"><RotateCcw className="h-4 w-4" /></button>
        <button
          className="btn btn-ghost !p-2.5"
          onClick={() => fromR && map.current?.focusBox(fromR.point.x - 10, fromR.point.y - 10, 20, 20)}
          aria-label="Show my position"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>

      {/* legend */}
      <div className="absolute bottom-3 left-3 z-10 hidden gap-3 rounded border-[1.5px] border-ink bg-card/95 px-3 py-2 text-[11px] font-semibold md:flex">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 border border-dashed border-ink" style={{ background: "#fff3a8" }} /> Available</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 bg-[#5ec4cf] border border-ink" /> Washroom</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 bg-[#16a34a]" /> Entry</span>
        <span className="flex items-center gap-1.5"><span className="h-0 w-0 border-l-[10px] border-t-[10px] border-l-transparent border-t-transparent border-b-[0px] border-r-[10px] border-r-rose" /> Premium</span>
      </div>

      {pinMode && (
        <div className="absolute inset-x-0 top-36 z-30 mx-auto w-fit rounded bg-ink px-4 py-2 text-sm font-semibold text-paper">
          Tap where you are standing (or tap the stall next to you)
          <button className="ml-3 underline" onClick={() => setPinMode(false)}>Cancel</button>
        </div>
      )}

      {/* bottom sheet */}
      {(selR || pickingStart) && (
        <div className="absolute inset-x-0 bottom-0 z-30 p-3">
          <div className="sign mx-auto max-w-xl animate-rise overflow-hidden">
            {pickingStart ? (
              <StartPicker
                onPick={chooseFrom}
                onPin={() => { setPinMode(true); setPickingStart(false); }}
                onClose={() => setPickingStart(false)}
              />
            ) : navigating && route && selR && fromR ? (
              <div>
                <div className="flex items-center gap-3 border-b-[1.5px] border-ink bg-sign px-4 py-3">
                  <Navigation className="h-5 w-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="display text-xl">
                      {walkMinutes(route.distance)} min <span className="text-base font-semibold" style={{ fontStretch: "100%" }}>· {fmtDist(route.distance)}</span>
                    </div>
                    <div className="truncate text-xs font-medium">to {selR.label}</div>
                  </div>
                  <button onClick={() => setNavigating(false)} className="rounded p-1 hover:bg-sign-deep" aria-label="End route"><X className="h-5 w-5" /></button>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 text-sm">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                  <span className="min-w-0 flex-1 truncate">From <b>{fromR.label}</b></span>
                  <button className="text-xs font-bold underline" onClick={() => setPickingStart(true)}>Change</button>
                </div>
                <button className="flex w-full items-center justify-between border-t border-line px-4 py-2 text-sm font-semibold" onClick={() => setStepsOpen(!stepsOpen)}>
                  {steps.length - 1} steps {stepsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                </button>
                {stepsOpen && (
                  <ol className="max-h-[32vh] overflow-auto border-t border-line">
                    {steps.map((s, i) => {
                      const I = STEP_ICON[s.icon];
                      return (
                        <li key={i}>
                          <button
                            className="flex w-full items-start gap-3 px-4 py-2 text-left text-sm hover:bg-paper-2"
                            onClick={() => map.current?.focusBox(s.at.x - 8, s.at.y - 8, 16, 16, 0)}
                          >
                            <I className="mt-0.5 h-4 w-4 shrink-0" />
                            <span className="flex-1">{s.text}</span>
                            {s.distance > 0 && <span className="stallno text-xs text-mute">{fmtDist(s.distance)}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
                <div className="grid grid-cols-2 gap-2 border-t-[1.5px] border-ink p-3">
                  <Link
                    className="btn btn-ink"
                    href={`/3d?to=${encodeURIComponent(placeToParam(selected!))}&from=${encodeURIComponent(placeToParam(from))}&walk=1`}
                  >
                    <Box className="h-4 w-4" /> Walk it in 3D
                  </Link>
                  <button className="btn btn-ghost" onClick={() => map.current?.focusPoints(route.points, 10)}>
                    <Crosshair className="h-4 w-4" /> Fit route
                  </button>
                </div>
              </div>
            ) : selR ? (
              <div>
                <div className="flex items-start gap-3 p-4">
                  {selStall ? (
                    <div
                      className="grid h-14 w-14 shrink-0 place-items-center rounded border-[1.5px] border-ink text-center"
                      style={{ background: selStall.status === "available" ? AVAILABLE_COLOR : ix.sectorOf(selStall)?.color ?? "#ddd" }}
                    >
                      <span className="stallno text-sm leading-none text-ink mix-blend-normal">{selStall.numbers[0]}</span>
                    </div>
                  ) : (
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded border-[1.5px] border-ink bg-[#5ec4cf]"><MapPin className="h-6 w-6" /></div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="eyebrow">
                      {selStall ? `Stall ${stallLabel(selStall)} · Hall ${selStall.hall} · ${selStall.size} m` : KIND_LABEL[selAmenity?.kind ?? ""] ?? "Place"}
                    </div>
                    <div className="display-narrow truncate text-2xl leading-tight">
                      {selEx?.name ?? (selStall ? (selStall.status === "available" ? "Available for booking" : "Booked") : selAmenity?.name ?? selR.label)}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {selEx?.sectors.map((sl) => {
                        const s = ix.sectorBySlug.get(sl);
                        return s ? <span key={sl} className="chip !py-0.5 !text-[11px]"><SectorDot color={s.color} />{s.name}</span> : null;
                      })}
                      {selStall?.premium && <span className="chip !border-rose !py-0.5 !text-[11px] !text-rose">Premium corner</span>}
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} className="rounded p-1 hover:bg-paper-2" aria-label="Close"><X className="h-5 w-5" /></button>
                </div>
                <div className="flex items-center gap-2 border-t border-line px-4 py-2 text-xs">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  <span className="min-w-0 flex-1 truncate">Start: <b>{fromR?.label}</b></span>
                  <button className="font-bold underline" onClick={() => setPickingStart(true)}>Change</button>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t-[1.5px] border-ink p-3">
                  <button className="btn btn-sign col-span-3 sm:col-span-1" onClick={startNav}>
                    <Navigation className="h-4 w-4" /> Navigate
                  </button>
                  <Link className="btn btn-ghost" href={`/3d?to=${encodeURIComponent(placeToParam(selected!))}`}>
                    <Box className="h-4 w-4" /> 3D
                  </Link>
                  {selStall ? (
                    <Link className="btn btn-ghost" href={`/stall/${encodeURIComponent(selStall.id)}`}>
                      <Info className="h-4 w-4" /> Details
                    </Link>
                  ) : (
                    <button className="btn btn-ghost" onClick={() => selected && chooseFrom(selected)}>
                      <MapPin className="h-4 w-4" /> I&apos;m here
                    </button>
                  )}
                  {selStall && (
                    <button className="btn btn-ghost col-span-3 !py-2 text-xs" onClick={() => chooseFrom({ type: "stall", id: selStall.id })}>
                      <MapPin className="h-3.5 w-3.5" /> I&apos;m standing at this stall
                    </button>
                  )}
                  {selEx?.phone && (
                    <a className="btn btn-ghost col-span-3 !py-2 text-xs" href={`tel:${selEx.phone}`}>
                      <Phone className="h-3.5 w-3.5" /> Call {selEx.name}
                    </a>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {!selR && !pickingStart && (
        <div className="absolute inset-x-0 bottom-3 z-20 mx-auto flex w-fit gap-2">
          <button className="btn btn-ghost text-sm" onClick={() => setPickingStart(true)}>
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> {fromR?.short ?? "Set start"}
          </button>
          <QrScanButton onResult={(p) => { chooseFrom(p); track("scan_qr", { meta: { place: placeToParam(p) } }); }} />
        </div>
      )}
      {data.source === "seed" && <span className="sr-only">Showing data from the organiser&apos;s floor plan.</span>}
    </div>
  );
}

function StartPicker({ onPick, onPin, onClose }: { onPick: (p: Place) => void; onPin: () => void; onClose: () => void }) {
  const entries = venue.gates.filter((g) => g.kind === "entry");
  return (
    <div>
      <div className="flex items-center justify-between border-b-[1.5px] border-ink px-4 py-3">
        <div className="display-narrow text-xl">Where are you now?</div>
        <button onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
      <div className="max-h-[45vh] overflow-auto p-3">
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-sign" onClick={() => onPick({ type: "start" })}><Flag className="h-4 w-4" /> Registration</button>
          <button className="btn btn-ghost" onClick={onPin}><Crosshair className="h-4 w-4" /> Tap on map</button>
          <div className="col-span-2">
            <QrScanButton wide onResult={onPick} />
          </div>
        </div>
        <div className="eyebrow mt-4 mb-2">Entrances</div>
        <ul className="divide-y divide-line rounded border-[1.5px] border-ink bg-card">
          {entries.map((g) => (
            <li key={g.id}>
              <button className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-paper-2" onClick={() => onPick({ type: "gate", id: g.id })}>
                <span className="h-2 w-2 rounded-full bg-green-600" /> {g.name}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-mute">
          Tip: scan the QR code on the nearest stall or pillar for an exact position. You can also tap a stall on the map and choose
          &ldquo;I&apos;m standing at this stall&rdquo;.
        </p>
      </div>
    </div>
  );
}
