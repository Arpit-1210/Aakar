"use client";
import dynamic from "next/dynamic";
import type { ExpoData } from "@/lib/types";

const Walkthrough = dynamic(() => import("./Walkthrough").then((m) => m.Walkthrough), {
  ssr: false,
  loading: () => (
    <div className="grid h-[calc(100dvh-120px)] place-items-center">
      <div className="text-center">
        <div className="display text-3xl">Building the halls…</div>
        <div className="eyebrow mt-2">Loading 3D walkthrough</div>
      </div>
    </div>
  ),
});

export function WalkthroughLoader({ data }: { data: ExpoData }) {
  return <Walkthrough data={data} />;
}
