"use client";
import { useActionState } from "react";
import type { Exhibitor, Sector } from "@/lib/types";
import { saveExhibitor } from "@/app/admin/actions";
import { FormStatus } from "./FormStatus";

export function ExhibitorForm({ exhibitor, stallIds, sectors, isUuid }: { exhibitor: Exhibitor | null; stallIds: string[]; sectors: Sector[]; isUuid: boolean }) {
  const [state, action, pending] = useActionState(saveExhibitor, null);
  const e = exhibitor;
  return (
    <form action={action} className="space-y-4">
      {e && isUuid && <input type="hidden" name="id" value={e.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold sm:col-span-2">
          Company name *
          <input name="name" defaultValue={e?.name} required className="field mt-1" />
        </label>
        <label className="block text-sm font-semibold">
          Stall numbers <span className="font-normal text-mute">(comma separated)</span>
          <input name="stalls" defaultValue={stallIds.join(", ")} placeholder="1402, 1402B" className="field mt-1 font-mono" />
        </label>
        <label className="block text-sm font-semibold">
          Phone
          <input name="phone" defaultValue={e?.phone ?? ""} className="field mt-1" inputMode="tel" />
        </label>
        <label className="block text-sm font-semibold">
          WhatsApp
          <input name="whatsapp" defaultValue={e?.whatsapp ?? ""} className="field mt-1" inputMode="tel" />
        </label>
        <label className="block text-sm font-semibold">
          Email
          <input name="email" type="email" defaultValue={e?.email ?? ""} className="field mt-1" />
        </label>
        <label className="block text-sm font-semibold sm:col-span-2">
          Website
          <input name="website" type="url" defaultValue={e?.website ?? ""} placeholder="https://" className="field mt-1" />
        </label>
        <label className="block text-sm font-semibold sm:col-span-2">
          Products <span className="font-normal text-mute">(comma separated, used in search)</span>
          <textarea name="products" defaultValue={e?.products.join(", ")} rows={2} className="field mt-1" placeholder="German hanger tent, pagoda tent, aluminium structure" />
        </label>
        <label className="block text-sm font-semibold sm:col-span-2">
          Description
          <textarea name="description" defaultValue={e?.description ?? ""} rows={3} className="field mt-1" />
        </label>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Sectors</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {sectors.map((s) => (
            <label key={s.slug} className="chip cursor-pointer has-[:checked]:bg-sign">
              <input type="checkbox" name="sectors" value={s.slug} defaultChecked={e?.sectors.includes(s.slug)} className="accent-ink" />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        Logo <span className="font-normal text-mute">(PNG/JPG/SVG, under 2 MB)</span>
        <input type="file" name="logo" accept="image/*" className="mt-1 block text-sm" />
        {e?.logoUrl && <input type="hidden" name="logo_url" value={e.logoUrl} />}
      </label>
      <FormStatus state={state} />
      <button className="btn btn-sign" disabled={pending}>{pending ? "Saving…" : "Save exhibitor"}</button>
    </form>
  );
}
