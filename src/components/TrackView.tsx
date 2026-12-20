"use client";
import { useEffect } from "react";
import { track } from "@/lib/analytics";

export function TrackView({ type, stallId }: { type: "view_stall" | "view_3d"; stallId?: string }) {
  useEffect(() => {
    track(type, { stall_id: stallId });
  }, [type, stallId]);
  return null;
}
