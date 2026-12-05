
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getLocalDateString } from "@/components/reports/shared/financial-year-utils";

export type DashboardInvoice = {
  id: string;
  invoice_number: string;
  customer_name_snapshot: string | null;
  grand_total: number;
  status: string;
  invoice_date: string;
};

export type MonthlySales = {
  month: string;
  sales: number;
};

export type DashboardData = {
  todaySales: number;
  monthSales: number;
  outstandingTotal: number;
  customersCount: number;
  inventoryValue: number;
  pendingQuotesCount: number;
  recent: DashboardInvoice[];
  chart: MonthlySales[];
};

export function useDashboardData(fyStart: number) {
  return useQuery<DashboardData>({
    queryKey: ["dashboard", fyStart],

    queryFn: async () => {
      const today = new Date();

      const todayDate = getLocalDateString(today);

      const startMonth = getLocalDateString(
        new Date(today.getFullYear(), today.getMonth(), 1),
      );

      const fyFrom = `${fyStart}-04-01`;
      const fyTo = `${fyStart + 1}-04-01`;

      const [
        todaySales,
        monthSales,
        outstanding,
        customersCount,
        productsInv,
        pendingQuotes,
        recentInvoices,
        monthly,
      ] = await Promise.all([
        supabase
          .from("invoices")
          .select("grand_total")
          .eq("invoice_type", "tax_invoice")
          .eq("invoice_date", todayDate),

        supabase
          .from("invoices")
          .select("grand_total")
          .eq("invoice_type", "tax_invoice")
          .gte("invoice_date", startMonth)
          .lte("invoice_date", todayDate),

        supabase
          .from("invoices")
          .select("grand_total, amount_paid")
          .in("status", ["sent", "partial"]),

        supabase
          .from("customers")
          .select("id", { count: "exact", head: true }),

        supabase
          .from("products")
          .select("stock_quantity, purchase_price"),

        supabase
          .from("quotation")
          .select("id", { count: "exact", head: true })
          .eq("status", "sent"),

        supabase
          .from("invoices")
          .select(
            "id, invoice_number, customer_name_snapshot, grand_total, status, invoice_date",
          )
          .order("created_at", { ascending: false })
          .limit(5),

        supabase
          .from("invoices")
          .select("invoice_date, grand_total, status")
          .gte("invoice_date", fyFrom)
          .lt("invoice_date", fyTo)
          .neq("status", "cancelled"),
      ]);

      const sum = (
        rows: { grand_total: number | null }[] | null,
      ) =>
        (rows ?? []).reduce(
          (total, row) => total + Number(row.grand_total ?? 0),
          0,
        );

      const outstandingTotal = (outstanding.data ?? []).reduce(
        (total, row) =>
          total +
          (Number(row.grand_total ?? 0) -
            Number(row.amount_paid ?? 0)),
        0,
      );

      const inventoryValue = (productsInv.data ?? []).reduce(
        (total, row) =>
          total +
          Number(row.stock_quantity ?? 0) *
            Number(row.purchase_price ?? 0),
        0,
      );

      const monthMap = new Map<string, number>();

      for (let i = 0; i < 12; i++) {
        const date = new Date(fyStart, 3 + i, 1);

        const key = `${date.getFullYear()}-${String(
          date.getMonth() + 1,
        ).padStart(2, "0")}`;

        monthMap.set(key, 0);
      }

      (monthly.data ?? []).forEach((row) => {
        const key = String(row.invoice_date).slice(0, 7);

        if (monthMap.has(key)) {
          monthMap.set(
            key,
            (monthMap.get(key) ?? 0) +
              Number(row.grand_total ?? 0),
          );
        }
      });

      const chart = Array.from(monthMap.entries()).map(
        ([key, value]) => ({
          month: new Date(`${key}-01T00:00:00`).toLocaleDateString(
            "en-IN",
            { month: "short" },
          ),
          sales: value,
        }),
      );

      return {
        todaySales: sum(todaySales.data),
        monthSales: sum(monthSales.data),
        outstandingTotal,
        customersCount: customersCount.count ?? 0,
        inventoryValue,
        pendingQuotesCount: pendingQuotes.count ?? 0,
        recent: (recentInvoices.data ?? []) as DashboardInvoice[],
        chart,
      };
    },
  });
}
