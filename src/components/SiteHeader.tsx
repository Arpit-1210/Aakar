"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/map", label: "Floor map" },
  { href: "/exhibitors", label: "Exhibitors" },
  { href: "/sectors", label: "Sectors" },
  { href: "/3d", label: "3D tour" },
  { href: "/amenities", label: "Visitor info" },
];

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-white">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M12 4 4.5 19.5h15L12 4Z" />
          <path d="M8.7 14.5h6.6" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className={`block text-[15px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>AAKAR 2027</span>
          <span className={`block text-[11px] font-medium ${light ? "text-white/60" : "text-mute"}`}>Visitor guide</span>
        </span>
      )}
    </span>
  );
}

export function SiteHeader() {
  const path = usePathname();
  if (path?.startsWith("/admin")) return null;
  const isMapLike = path === "/map" || path === "/3d";
  return (
    <header className={`no-print sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur ${isMapLike ? "md:static" : ""}`}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-0.5 md:flex">
          {LINKS.map((l) => {
            const active = path?.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`relative rounded-md px-3 py-2 text-[14px] font-semibold transition-colors ${
                  active ? "text-accent" : "text-ink-2 hover:text-ink"
                }`}
              >
                {l.label}
                {active && <span className="absolute inset-x-3 -bottom-[9px] h-[2px] rounded bg-accent" />}
              </Link>
            );
          })}
        </nav>
        <Link href="/map" className="btn btn-sign hidden !py-2 text-sm lg:inline-flex">
          Find a stall
        </Link>
      </div>
    </header>
  );
}
