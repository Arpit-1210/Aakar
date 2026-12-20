import { Suspense } from "react";
import type { Metadata } from "next";
import { getExpoData } from "@/lib/data";
import { WalkthroughLoader } from "@/components/three/WalkthroughLoader";

export const metadata: Metadata = { title: "3D walkthrough" };
export const revalidate = 60;

export default async function ThreeDPage() {
  const data = await getExpoData();
  return (
    <Suspense fallback={null}>
      <WalkthroughLoader data={data} />
    </Suspense>
  );
}
