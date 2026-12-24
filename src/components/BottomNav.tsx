"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Map, Search, Box, LayoutGrid } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/map", label: "Map", Icon: Map },
  { href: "/search", label: "Search", Icon: Search },
  { href: "/3d", label: "3D", Icon: Box },
  { href: "/sectors", label: "Sectors", Icon: LayoutGrid },
];

export function BottomNav() {
  const path = usePathname() ?? "/";
  if (path.startsWith("/admin")) return null;
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold">
                <span className={`grid h-7 w-11 place-items-center rounded-full transition-colors ${active ? "bg-sign text-accent" : "text-ink-2"}`}>
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
