import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

export function Stat({
  label,
  value,
  accent,
  variant = "card",
}: {
  label: string;
  value: ReactNode;
  accent?: string;
  variant?: "card" | "compact";
}) {
  if (variant === "compact") {
    return (
      <div className="rounded-lg border p-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold">{value}</p>
      </div>
    );
  }

  return (
    <Card className="relative overflow-hidden">
      <div
        className={`absolute inset-y-0 left-0 w-1 ${
          accent === "warning" ? "bg-warning" : "bg-primary"
        }`}
      />
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
