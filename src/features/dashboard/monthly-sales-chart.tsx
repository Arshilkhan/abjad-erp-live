
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatINR, formatCompactINR } from "@/lib/format";
import type { MonthlySales } from "./use-dashboard-data";

type Props = {
  fyLabel: string;
  fyStart: number;
  fyOptions: number[];
  chart: MonthlySales[];
  onFinancialYearChange: (year: number) => void;
};

export function MonthlySalesChart({
  fyLabel,
  fyStart,
  fyOptions,
  chart,
  onFinancialYearChange,
}: Props) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">
          Monthly Sales — FY {fyLabel}
        </CardTitle>

        <Select
          value={String(fyStart)}
          onValueChange={(value) =>
            onFinancialYearChange(Number(value))
          }
        >
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            {fyOptions.map((year) => (
              <SelectItem key={year} value={String(year)}>
                FY {year}-{String(year + 1).slice(-2)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
                vertical={false}
              />

              <XAxis
                dataKey="month"
                stroke="#64748b"
                fontSize={12}
              />

              <YAxis
                stroke="#64748b"
                fontSize={12}
                tickFormatter={(value) =>
                  formatCompactINR(value as number)
                }
              />

              <Tooltip
                formatter={(value) => [
                  formatINR(Number(value)),
                  "Sales",
                ]}
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                }}
              />

              <Bar
                dataKey="sales"
                fill="#2563eb"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
