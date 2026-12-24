export function SectorDot({ color, className = "" }: { color: string; className?: string }) {
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-line/60 ${className}`} style={{ background: color }} />;
}
