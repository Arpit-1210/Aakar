"use client";
import { useEffect, useRef, useState } from "react";
import { QrCode, X } from "lucide-react";
import type { Place } from "@/lib/types";
import { paramToPlace } from "@/lib/here";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Parses our QR payloads: https://site/s/<stall>, https://site/s/gate-3, or a bare stall number. */
export function parseQr(text: string): Place | null {
  try {
    const u = new URL(text);
    const m = u.pathname.match(/^\/s\/([^/?#]+)/);
    if (m) return idToPlace(decodeURIComponent(m[1]));
    const from = u.searchParams.get("from");
    if (from) return paramToPlace(from);
  } catch {
    /* not a URL */
  }
  if (/^[A-Z]?\d{1,4}[A-Z]?$/i.test(text.trim())) return { type: "stall", id: text.trim().toUpperCase() };
  return null;
}

export function idToPlace(id: string): Place {
  if (id.startsWith("gate-")) return { type: "gate", id };
  if (/^(washroom|food|registration|zone|service|storage|office)-\d+$/.test(id)) return { type: "amenity", id };
  return { type: "stall", id };
}

export function QrScanButton({ onResult, wide = false }: { onResult: (p: Place) => void; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!BD || !navigator.mediaDevices?.getUserMedia) {
      setMsg("This browser can't scan inside the app. Open your phone's camera and point it at the QR code; it will open this map at your spot.");
      return;
    }
    const det = new BD({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        stream = s;
        if (!video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const codes = await det.detect(video.current);
            const place = codes.map((c) => parseQr(c.rawValue)).find(Boolean);
            if (place) {
              onResult(place);
              setOpen(false);
              return;
            }
          } catch {
            /* frame not ready */
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => setMsg("Camera permission was blocked. You can still scan with your phone's camera app."));
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, onResult]);

  return (
    <>
      <button className={`btn btn-ghost text-sm ${wide ? "w-full" : ""}`} onClick={() => { setMsg(null); setOpen(true); }}>
        <QrCode className="h-4 w-4" /> Scan QR
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/80 p-4" role="dialog" aria-modal="true">
          <div className="sign w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between border-b-[1.5px] border-ink px-4 py-3">
              <span className="display-narrow text-lg">Scan the stall / pillar QR</span>
              <button onClick={() => setOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            {msg ? (
              <p className="p-4 text-sm">{msg}</p>
            ) : (
              <div className="relative aspect-square bg-black">
                <video ref={video} className="h-full w-full object-cover" playsInline muted />
                <div className="pointer-events-none absolute inset-10 rounded border-4 border-sign" />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
