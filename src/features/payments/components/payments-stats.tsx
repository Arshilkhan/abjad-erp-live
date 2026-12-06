import { Stat } from "@/components/common/stat";

type Props = {
  totalSales: number;
  paymentsCollected: number;
  totalOutstanding: number;
  openInvoices: number;
  totalUnallocated: number;
  overdue: number;
  formatCurrency: (value: number) => string;
};

export function PaymentsStats({
  totalSales,
  paymentsCollected,
  totalOutstanding,
  openInvoices,
  totalUnallocated,
  overdue,
  formatCurrency,
}: Props) {
  return (
    <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <Stat label="Total Sales" value={formatCurrency(totalSales)} />
      <Stat label="Payments Collected" value={formatCurrency(paymentsCollected)} />
      <Stat label="Total Outstanding" value={formatCurrency(totalOutstanding)} accent="warning" />
      <Stat label="Open Invoices" value={String(openInvoices)} />
      <Stat label="Unallocated Advances" value={formatCurrency(totalUnallocated)} />
      <Stat
        label="Overdue Invoices"
        value={String(overdue)}
        accent={overdue ? "warning" : undefined}
      />
    </div>
  );
}
