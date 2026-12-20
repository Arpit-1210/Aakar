import { getExpoData } from "@/lib/data";
import { venue } from "@/lib/venue";
import { QrSheet } from "@/components/admin/QrSheet";

export default async function QrPage() {
  const data = await getExpoData();
  const items = [
    ...venue.gates.filter((g) => g.kind === "entry").map((g) => ({ id: g.id, title: g.name, sub: "Entrance", hall: 0 })),
    ...data.stalls.map((s) => ({ id: s.id, title: `Stall ${s.numbers.join("/")}`, sub: `Hall ${s.hall}`, hall: s.hall })),
  ];
  return <QrSheet items={items} siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""} />;
}
