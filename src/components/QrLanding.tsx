"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setHere, placeToParam } from "@/lib/here";
import { track } from "@/lib/analytics";
import { idToPlace } from "./QrScanButton";

/** Landing page for printed QR codes: remembers the spot, then opens the map from there. */
export function QrLanding({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    const p = idToPlace(id);
    setHere(p);
    track("scan_qr", { stall_id: p.type === "stall" ? p.id : undefined, meta: { id } });
    router.replace(`/map?from=${encodeURIComponent(placeToParam(p))}`);
  }, [id, router]);
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-md place-items-center p-6 text-center">
      <div>
        <div className="eyebrow">You are here</div>
        <div className="display mt-2 text-4xl">{id.startsWith("gate-") ? "Entrance" : `Stall ${id}`}</div>
        <p className="mt-3 text-sm text-mute">Opening the map from this spot…</p>
      </div>
    </div>
  );
}
