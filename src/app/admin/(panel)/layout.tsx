import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, FileSpreadsheet, LayoutGrid, LogOut, QrCode, Store, Users } from "lucide-react";
import { getAdmin } from "@/lib/admin";
import { signOut } from "../actions";
import { Logo } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

const NAV = [
  { href: "/admin", label: "Overview", Icon: BarChart3 },
  { href: "/admin/exhibitors", label: "Exhibitors", Icon: Users },
  { href: "/admin/stalls", label: "Stalls", Icon: Store },
  { href: "/admin/import", label: "Excel import", Icon: FileSpreadsheet },
  { href: "/admin/sectors", label: "Sectors", Icon: LayoutGrid },
  { href: "/admin/qr", label: "QR codes", Icon: QrCode },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (admin.mode === "denied") {
    return (
      <div className="grid min-h-dvh place-items-center p-4">
        <div className="sign max-w-md p-6">
          <h1 className="display text-2xl">No admin access</h1>
          <p className="mt-2 text-sm">
            {admin.email} is signed in but isn&apos;t on the admin list. The owner can add you with:
          </p>
          <pre className="mt-3 overflow-auto rounded bg-ink p-3 text-xs text-paper">
            {`insert into admin_users (user_id, role)\nselect id, 'staff' from auth.users\nwhere email = '${admin.email}';`}
          </pre>
          <form action={signOut} className="mt-4">
            <button className="btn btn-ghost">Sign out</button>
          </form>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[230px_1fr]">
      <aside className="no-print border-b-[1.5px] border-ink bg-ink text-paper md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r-[1.5px]">
        <div className="flex items-center justify-between p-4 md:block">
          <Link href="/" className="[&_.eyebrow]:!text-paper/60"><Logo /></Link>
          <div className="eyebrow mt-0 !text-sign md:mt-6">Organiser panel</div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-2.5 whitespace-nowrap rounded px-3 py-2 text-sm font-semibold hover:bg-white/10">
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>
        <div className="hidden p-4 text-xs text-paper/60 md:absolute md:bottom-0 md:block">
          {admin.mode === "live" ? (
            <>
              <div className="truncate">{admin.email}</div>
              <div className="uppercase">{admin.role}</div>
              <form action={signOut} className="mt-2">
                <button className="flex items-center gap-1.5 font-semibold text-paper hover:underline"><LogOut className="h-3.5 w-3.5" /> Sign out</button>
              </form>
            </>
          ) : (
            <div>Preview mode</div>
          )}
        </div>
      </aside>
      <div className="min-w-0">
        {admin.mode === "demo" && (
          <div className="no-print hazard p-1">
            <div className="bg-sign px-4 py-2 text-sm font-semibold">
              Preview mode: Supabase isn&apos;t connected, so you&apos;re seeing the bundled floor-plan data and changes won&apos;t save. Follow the README to connect it.
            </div>
          </div>
        )}
        <div className="mx-auto max-w-6xl p-4 md:p-8">{children}</div>
      </div>
    </div>
  );
}
