"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/map", label: "Map" },
  { href: "/exhibitors", label: "Exhibitors" },
  { href: "/sectors", label: "Sectors" },
  { href: "/3d", label: "3D Walkthrough" },
  { href: "/amenities", label: "Amenities" },
];

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-[5px] bg-ink text-sign">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
          <path d="M12 3 3 20h18L12 3Z" />
          <path d="M8.5 14h7" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="display block text-[15px]">AAKAR 2027</span>
          <span className="eyebrow block text-[9px] !tracking-[0.22em]">Expo Navigator</span>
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
    <header
      className={`no-print sticky top-0 z-40 border-b-[1.5px] border-ink bg-paper/90 backdrop-blur ${isMapLike ? "md:static" : ""}`}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded px-3 py-1.5 text-sm font-semibold transition-colors ${
                path?.startsWith(l.href) ? "bg-ink text-paper" : "hover:bg-paper-2"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <span className="eyebrow hidden lg:block">11–14 Aug · India Expo Mart</span>
      </div>
    </header>
  );
}
