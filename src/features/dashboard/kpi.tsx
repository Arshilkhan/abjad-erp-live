
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  accent?: string;
};

export function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  accent,
}: Props) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className={`absolute inset-y-0 left-0 w-1 ${
          accent ?? "bg-primary"
        }`}
      />

      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </p>

            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {value}
            </p>

            {sub && (
              <p className="mt-1 text-xs text-muted-foreground">
                {sub}
              </p>
            )}
          </div>

          <div className="rounded-md bg-secondary p-2 text-primary">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
