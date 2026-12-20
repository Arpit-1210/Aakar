import { getExpoData } from "@/lib/data";
import { ImportTool } from "@/components/admin/ImportTool";

export default async function ImportPage() {
  const data = await getExpoData();
  const known = data.stalls.flatMap((s) => [s.id, ...s.numbers]);
  return (
    <div>
      <div className="eyebrow">Bulk update</div>
      <h1 className="display mt-1 text-4xl">Excel / CSV import</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        Upload the organiser&apos;s exhibitor list. Each row needs a stall number and a company name; sector, products, phone, WhatsApp,
        email and website are optional. You&apos;ll see a preview and any problems before anything is saved.
      </p>
      <div className="mt-6">
        <ImportTool knownStalls={known} sectors={data.sectors.map((s) => s.name)} />
      </div>
    </div>
  );
}
