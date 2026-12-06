import { ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatINR } from "@/lib/format";
import { ReportCard } from "./shared/ReportCard";
import { ReportTable } from "./shared/ReportTable";
import { FinancialYearSelector } from "@/components/common/FinancialYearSelector";
import { TotalTile } from "./shared/ledger-totals";
import type {
  CustomerSummary,
  FinancialYear,
  LedgerDisplayRow,
} from "./shared/ledger-types";

const TRANSACTION_TABLE_HEADER = (
  <TableHeader>
    <TableRow>
      <TableHead>Reference</TableHead>
      <TableHead>Date</TableHead>
      <TableHead>Transaction</TableHead>
      <TableHead>Status</TableHead>
      <TableHead className="text-right">Debit</TableHead>
      <TableHead className="text-right">Credit</TableHead>
      <TableHead className="text-right">Balance</TableHead>
    </TableRow>
  </TableHeader>
);

export function LedgerDetailView({
  customer,
  financialYears,
  selectedFinancialYearId,
  onFinancialYearChange,
  financialYearsLoading,
  selectedFinancialYearLabel,
  customerFinancialYearInvoicesCount,
  customerFinancialYearPaymentsCount,
  hasOpeningBalance,
  isExportLoading,
  canExport,
  onExport,
  onBack,
  rows,
}: {
  customer: CustomerSummary;
  financialYears: FinancialYear[];
  selectedFinancialYearId: string;
  onFinancialYearChange: (id: string) => void;
  financialYearsLoading: boolean;
  selectedFinancialYearLabel?: string;
  customerFinancialYearInvoicesCount: number;
  customerFinancialYearPaymentsCount: number;
  hasOpeningBalance: boolean;
  isExportLoading: boolean;
  canExport: boolean;
  onExport: () => void;
  onBack: () => void;
  rows: LedgerDisplayRow[];
}) {
  return (
    <ReportCard
      title={
        <div className="flex min-w-0 items-center gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={onBack}
            aria-label="Back to customers"
            className="shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <p className="truncate font-semibold">{customer.customer}</p>
            {customer.email && (
              <p className="truncate text-xs font-normal text-muted-foreground">
                {customer.email}
              </p>
            )}
          </div>
        </div>
      }
    >
      <div className="mx-3 mt-3 mb-4 flex flex-col gap-3 rounded-lg border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium">Export customer ledger</p>
          <p className="text-xs text-muted-foreground">
            Export opening balance, invoices, credit/debit notes and received payments for the
            selected financial year.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FinancialYearSelector
            financialYears={financialYears}
            selectedFinancialYearId={selectedFinancialYearId}
            onChange={onFinancialYearChange}
            disabled={financialYearsLoading}
          />
          <Button
            size="sm"
            onClick={onExport}
            disabled={
              isExportLoading ||
              !canExport ||
              !selectedFinancialYearLabel ||
              (customerFinancialYearInvoicesCount === 0 &&
                customerFinancialYearPaymentsCount === 0 &&
                !hasOpeningBalance)
            }
          >
            <Download className="mr-2 h-4 w-4" />
            Export XLSX
          </Button>
        </div>
      </div>

      <div className="mx-3 mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TotalTile label="Total Billed" value={customer.billed} />
        <TotalTile label="Total Paid" value={customer.paid} />
        <TotalTile label="Outstanding" value={customer.outstanding} valueClassName="text-warning" />
      </div>

      <div className="mx-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Transaction History</h3>
          <span className="text-xs text-muted-foreground">
            {selectedFinancialYearLabel ?? "Select a financial year"}
          </span>
        </div>
        <ReportTable>
          <Table>
            {TRANSACTION_TABLE_HEADER}
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                    No transactions found for this financial year.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.reference}</TableCell>
                    <TableCell>{formatDate(row.date)}</TableCell>
                    <TableCell className="text-xs">{row.type}</TableCell>
                    <TableCell className="text-xs uppercase">{row.status}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.debit ? formatINR(row.debit) : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.credit ? formatINR(row.credit) : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">
                      {formatINR(row.balance)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ReportTable>
      </div>
    </ReportCard>
  );
}
