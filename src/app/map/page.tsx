import { Suspense } from "react";
import type { Metadata } from "next";
import { getExpoData } from "@/lib/data";
import { MapExplorer } from "@/components/map/MapExplorer";

export const metadata: Metadata = { title: "Map & directions" };
export const revalidate = 60;

export default async function MapPage() {
  const data = await getExpoData();
  return (
    <Suspense fallback={<div className="grid h-[70vh] place-items-center eyebrow">Loading map…</div>}>
      <MapExplorer data={data} />
    </Suspense>
  );
}
