import { formatINR } from "@/lib/format";

export function TotalTile({
  label,
  value,
  valueClassName = "",
}: {
  label: string;
  value: number;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold tabular-nums ${valueClassName}`}>{formatINR(value)}</p>
    </div>
  );
}
