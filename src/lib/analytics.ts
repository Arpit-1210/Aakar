"use client";

type EventType = "search" | "view_stall" | "navigate" | "view_3d" | "scan_qr" | "sector";

/** Fire-and-forget visitor analytics (stored only when Supabase is configured). */
export function track(type: EventType, data: { stall_id?: string; sector?: string; query?: string; meta?: Record<string, unknown> } = {}) {
  try {
    const body = JSON.stringify({ type, ...data });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/events", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch {
    /* never break the UI for analytics */
  }
}
