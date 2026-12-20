import Link from "next/link";
import { notFound } from "next/navigation";
import { getExpoData } from "@/lib/data";
import { indexData } from "@/lib/expo";
import { ExhibitorForm } from "@/components/admin/ExhibitorForm";
import { deleteExhibitor } from "../../../actions";

export default async function EditExhibitor({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const data = await getExpoData();
  const ix = indexData(data);
  const ex = id === "new" ? null : ix.exById.get(id);
  if (id !== "new" && !ex) notFound();
  const stalls = ex ? (ix.stallsByEx.get(ex.id) ?? []).map((s) => s.id) : [];
  return (
    <div className="max-w-2xl">
      <Link href="/admin/exhibitors" className="eyebrow hover:underline">← Exhibitors</Link>
      <h1 className="display mt-2 text-3xl">{ex ? ex.name : "New exhibitor"}</h1>
      <div className="mt-6">
        <ExhibitorForm
          exhibitor={ex ?? null}
          stallIds={stalls}
          sectors={data.sectors}
          isUuid={data.source === "supabase"}
        />
      </div>
      {ex && data.source === "supabase" && (
        <form action={deleteExhibitor} className="mt-8 border-t border-line pt-6">
          <input type="hidden" name="id" value={ex.id} />
          <button className="btn btn-ghost !border-rose !text-rose">Delete exhibitor (frees their stalls)</button>
        </form>
      )}
    </div>
  );
}
