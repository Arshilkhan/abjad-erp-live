
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR, formatDate, billNo } from "@/lib/format";
import type { DashboardInvoice } from "./use-dashboard-data";

const statusStyles: Record<string, string> = {
  paid: "bg-[color:oklch(0.92_0.06_155)] text-[color:oklch(0.35_0.14_155)] border-transparent",
  sent: "bg-secondary text-secondary-foreground",
  partial: "bg-[color:oklch(0.94_0.09_75)] text-[color:oklch(0.40_0.15_75)] border-transparent",
  draft: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive border-transparent",
};

type Props = {
  invoices: DashboardInvoice[];
  isLoading: boolean;
};

export function RecentInvoices({
  invoices,
  isLoading,
}: Props) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Recent Invoices</CardTitle>

        <Link
          to="/invoices"
          className="text-xs font-medium text-primary hover:underline"
        >
          View all
        </Link>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <p className="p-5 text-sm text-muted-foreground">
            Loading…
          </p>
        ) : invoices.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">
            No invoices yet.{" "}
            <Link to="/invoices" className="text-primary hover:underline">
              Create one
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y">
            {invoices.map((invoice) => (
              <li
                key={invoice.id}
                className="flex items-center justify-between px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {billNo(invoice.invoice_number)}
                  </p>

                  <p className="truncate text-xs text-muted-foreground">
                    {invoice.customer_name_snapshot ?? "—"} •{" "}
                    {formatDate(invoice.invoice_date)}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums">
                    {formatINR(invoice.grand_total)}
                  </p>

                  <Badge
                    variant="outline"
                    className={`mt-1 text-[10px] font-medium uppercase ${
                      statusStyles[invoice.status] ?? ""
                    }`}
                  >
                    {invoice.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
