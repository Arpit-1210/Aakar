import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { BottomNav } from "@/components/BottomNav";
import { SWRegister } from "@/components/SWRegister";
import { venue } from "@/lib/venue";

export const metadata: Metadata = {
  title: { default: "AAKAR 2027 Navigator", template: "%s · AAKAR 2027 Navigator" },
  description: `Find any exhibitor, product or stall at ${venue.event.name}, ${venue.event.venue} (${venue.event.dates}). Indoor directions and a 3D walkthrough of Halls 9–17.`,
  applicationName: "AAKAR Navigator",
  appleWebApp: { capable: true, title: "AAKAR Nav", statusBarStyle: "default" },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
};

export const viewport: Viewport = {
  themeColor: "#17152b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <SiteHeader />
        <main className="pb-20 md:pb-0">{children}</main>
        <BottomNav />
        <SWRegister />
      </body>
    </html>
  );
}
