import { QrLanding } from "@/components/QrLanding";

export const metadata = { title: "You are here" };

export default async function QrPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QrLanding id={decodeURIComponent(id)} />;
}
