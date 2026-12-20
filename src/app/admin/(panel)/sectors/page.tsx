import { getExpoData } from "@/lib/data";
import { SectorForm } from "@/components/admin/SectorForm";

export default async function AdminSectors() {
  const data = await getExpoData();
  return (
    <div className="max-w-3xl">
      <h1 className="display text-4xl">Sectors</h1>
      <p className="mt-2 text-ink-2">Rename a sector, change its map colour, or add a new one.</p>
      <div className="mt-6 space-y-2">
        {data.sectors.map((s, i) => (
          <SectorForm key={s.slug} sector={s} sort={i} count={data.exhibitors.filter((e) => e.sectors.includes(s.slug)).length} />
        ))}
      </div>
      <h2 className="display mt-10 text-2xl">Add a sector</h2>
      <div className="mt-3">
        <SectorForm sector={null} sort={data.sectors.length} count={0} />
      </div>
    </div>
  );
}
