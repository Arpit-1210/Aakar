import { redirect } from "next/navigation";

/** /navigate?from=…&to=… is kept as a friendly alias for the map's route mode. */
export default async function Navigate({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.to) q.set("stall", sp.to);
  if (sp.from) q.set("from", sp.from);
  q.set("go", "1");
  redirect(`/map?${q.toString()}`);
}
