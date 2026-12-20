import Link from "next/link";
import type { Metadata } from "next";
import { Coffee, DoorOpen, LogOut, MapPin, Navigation, Toilet, Warehouse } from "lucide-react";
import { venue } from "@/lib/venue";

export const metadata: Metadata = { title: "Amenities" };

const GROUPS = [
  { kind: "washroom", title: "Washrooms", Icon: Toilet },
  { kind: "food", title: "Food & drinks", Icon: Coffee },
  { kind: "registration", title: "Registration & help", Icon: MapPin },
  { kind: "storage", title: "Storage for clients", Icon: Warehouse },
  { kind: "office", title: "Organiser office", Icon: MapPin },
] as const;

function hallOf(x: number, y: number) {
  return venue.halls.find((h) => x >= h.box[0] && x <= h.box[2] && y >= h.box[1] && y <= h.box[3])?.name ?? "Near halls";
}

export default function AmenitiesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="display text-4xl">Amenities</h1>
      <p className="mt-2 text-ink-2">Tap any place for walking directions from where you are.</p>
      {GROUPS.map(({ kind, title, Icon }) => {
        const items = venue.amenities.filter((a) => a.kind === kind);
        if (!items.length) return null;
        return (
          <section key={kind} className="mt-7">
            <div className="flex items-center gap-2">
              <Icon className="h-5 w-5" />
              <h2 className="display-narrow text-2xl">{title}</h2>
            </div>
            <ul className="sign mt-2 divide-y divide-line">
              {items.map((a) => {
                const cx = (a.box[0] + a.box[2]) / 2;
                const cy = (a.box[1] + a.box[3]) / 2;
                return (
                  <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{a.name}</div>
                      <div className="text-xs text-mute">{hallOf(cx, cy)}</div>
                    </div>
                    <Link href={`/map?amenity=${a.id}&go=1`} className="btn btn-sign !px-3 !py-2" aria-label={`Directions to ${a.name}`}>
                      <Navigation className="h-4 w-4" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <section className="mt-7">
        <div className="flex items-center gap-2">
          <DoorOpen className="h-5 w-5" />
          <h2 className="display-narrow text-2xl">Entrances & exits</h2>
        </div>
        <ul className="sign mt-2 divide-y divide-line">
          {venue.gates.map((g) => (
            <li key={g.id} className="flex items-center gap-3 px-4 py-3">
              {g.kind === "exit" ? <LogOut className="h-4 w-4 text-rose" /> : <DoorOpen className="h-4 w-4 text-green-700" />}
              <div className="flex-1 font-semibold">{g.name}</div>
              <Link href={`/map?stall=${encodeURIComponent("gate:" + g.id)}&go=1`} className="btn btn-ghost !px-3 !py-2" aria-label={`Directions to ${g.name}`}>
                <Navigation className="h-4 w-4" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
