
import { useMemo, useState } from "react";
import {
  IndianRupee,
  TrendingUp,
  AlertCircle,
  Users,
  Package,
  FileSpreadsheet,
  ShoppingCart,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { useAuth } from "@/features/auth/auth-context";
import { formatINR, formatCompactINR } from "@/lib/format";
import { currentFyStart } from "@/lib/financial-year/financial-year-utils";
import { useDashboardData } from "./use-dashboard-data";
import { Kpi } from "./kpi";
import { MonthlySalesChart } from "./monthly-sales-chart";
import { RecentInvoices } from "./recent-invoices";

export function DashboardPage() {
  const { isAdmin } = useAuth();

  const [fyStart, setFyStart] = useState<number>(
    currentFyStart(),
  );

  const { data, isLoading } = useDashboardData(fyStart);

  const fyOptions = useMemo(() => {
    const current = currentFyStart();

    return [
      current - 2,
      current - 1,
      current,
      current + 1,
    ];
  }, []);

  const fyLabel = `${fyStart}-${String(fyStart + 1).slice(-2)}`;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          isAdmin
            ? "Live snapshot of sales, inventory, and receivables."
            : "Your most recent invoices."
        }
      />

      {isAdmin && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label="Today's Sales"
            value={formatINR(data?.todaySales ?? 0)}
            icon={IndianRupee}
          />

          <Kpi
            label="Monthly Sales"
            value={formatCompactINR(data?.monthSales ?? 0)}
            sub={formatINR(data?.monthSales ?? 0)}
            icon={TrendingUp}
            accent="bg-chart-2"
          />

          <Kpi
            label="Outstanding"
            value={formatCompactINR(data?.outstandingTotal ?? 0)}
            sub={formatINR(data?.outstandingTotal ?? 0)}
            icon={AlertCircle}
            accent="bg-warning"
          />

          <Kpi
            label="Total Customers"
            value={String(data?.customersCount ?? 0)}
            icon={Users}
            accent="bg-chart-3"
          />

          <Kpi
            label="Inventory Value"
            value={formatCompactINR(data?.inventoryValue ?? 0)}
            sub={formatINR(data?.inventoryValue ?? 0)}
            icon={Package}
            accent="bg-chart-2"
          />

          <Kpi
            label="Pending Quotations"
            value={String(data?.pendingQuotesCount ?? 0)}
            icon={FileSpreadsheet}
            accent="bg-chart-4"
          />

          <Kpi
            label="Pending POs"
            value="0"
            icon={ShoppingCart}
            accent="bg-chart-5"
          />

          <Kpi
            label="Financial Year"
            value={fyLabel}
            sub="April – March"
            icon={TrendingUp}
          />
        </div>
      )}

      <div className={`mt-6 grid gap-4 ${isAdmin ? "lg:grid-cols-3" : ""}`}>
        {isAdmin && (
          <MonthlySalesChart
            fyLabel={fyLabel}
            fyStart={fyStart}
            fyOptions={fyOptions}
            chart={data?.chart ?? []}
            onFinancialYearChange={setFyStart}
          />
        )}

        <RecentInvoices
          invoices={data?.recent ?? []}
          isLoading={isLoading}
        />
      </div>
    </>
  );
}
