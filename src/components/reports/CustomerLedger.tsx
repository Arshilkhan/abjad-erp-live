import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportCard } from "./shared/ReportCard";
import { today } from "./shared/report-utils";
import { LedgerFinancialYearFilter } from "./shared/ledger-filters";
import { LedgerCustomerList } from "./ledger-customer-list";
import { LedgerDetailView } from "./ledger-detail-view";
import { useCustomerLedgerData } from "@/hooks/use-customer-ledger-data";
import {
  downloadCustomerLedgerXLSX,
  downloadCompanyLedgerXLSX,
  downloadCustomerLedgerSummaryXLSX,
} from "./shared/ledger-export";

export function CustomerLedger() {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const data = useCustomerLedgerData(selectedCustomerId, deferredSearch);

  const {
    financialYears,
    selectedFinancialYear,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    financialYearsLoading,
    financialYearsError,
    companyProfile,
    companyProfileLoading,
    companyProfileError,
    customersLoading,
    customersError,
    invoicesLoading,
    invoicesError,
    notesLoading,
    notesError,
    paymentsLoading,
    paymentsError,
    openingBalances,
    openingBalancesLoading,
    openingBalancesError,
    summary,
    selectedCustomer,
    financialYearEnd,
    financialYearInvoices,
    customerFinancialYearInvoices,
    selectedCustomerOpeningBalance,
    customerFinancialYearPayments,
    financialYearPayments,
    customerLedgerRows,
  } = data;

  const filteredCustomers = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase();
    if (!term) return summary;
    return summary.filter((customer) =>
      [
        customer.customer,
        customer.customer_name,
        customer.company_name,
        customer.mobile,
        customer.email,
      ]
        .filter(Boolean)
        .join("\\n")
        .toLowerCase()
        .includes(term),
    );
  }, [summary, deferredSearch]);

  const isExportLoading =
    companyProfileLoading ||
    customersLoading ||
    invoicesLoading ||
    notesLoading ||
    paymentsLoading ||
    openingBalancesLoading;

  const canExport = Boolean(companyProfile);
  const exportCustomerLedger = useCallback(() => {
    if (!selectedFinancialYear || !companyProfile || !selectedCustomer) return;
    void downloadCustomerLedgerXLSX(
      companyProfile,
      selectedCustomer,
      customerFinancialYearInvoices,
      customerFinancialYearPayments,
      Number(selectedCustomerOpeningBalance?.opening_balance ?? 0),
      selectedFinancialYear,
      financialYearEnd,
      today(),
    );
  }, [
    selectedFinancialYear,
    companyProfile,
    selectedCustomer,
    customerFinancialYearInvoices,
    customerFinancialYearPayments,
    selectedCustomerOpeningBalance,
    financialYearEnd,
  ]);

  const exportSummary = useCallback(() => {
    void downloadCustomerLedgerSummaryXLSX(summary, today());
  }, [summary]);

  const exportCompanyLedger = useCallback(() => {
    if (!selectedFinancialYear || !companyProfile) return;
    void downloadCompanyLedgerXLSX(
      companyProfile,
      summary,
      financialYearInvoices,
      financialYearPayments,
      openingBalances,
      selectedFinancialYear,
      financialYearEnd,
      today(),
    );
  }, [
    selectedFinancialYear,
    companyProfile,
    summary,
    financialYearInvoices,
    financialYearPayments,
    openingBalances,
    financialYearEnd,
  ]);

  const hasError =
    customersError ||
    invoicesError ||
    notesError ||
    paymentsError ||
    openingBalancesError ||
    financialYearsError ||
    companyProfileError;

  if (hasError) {
    return (
      <ReportCard title="Customer Ledger">
        <p className="py-6 text-center text-sm text-destructive">
          Failed to load customer ledger. Please try again.
        </p>
      </ReportCard>
    );
  }

  if (selectedCustomerId && selectedCustomer) {
    return (
      <LedgerDetailView
        customer={selectedCustomer}
        financialYears={financialYears}
        selectedFinancialYearId={selectedFinancialYearId}
        onFinancialYearChange={setSelectedFinancialYearId}
        financialYearsLoading={financialYearsLoading}
        selectedFinancialYearLabel={selectedFinancialYear?.year_label}
        customerFinancialYearInvoicesCount={customerFinancialYearInvoices.length}
        customerFinancialYearPaymentsCount={customerFinancialYearPayments.length}
        hasOpeningBalance={Boolean(selectedCustomerOpeningBalance)}
        isExportLoading={isExportLoading}
        canExport={canExport}
        onExport={exportCustomerLedger}
        onBack={() => setSelectedCustomerId(null)}
        rows={customerLedgerRows}
      />
    );
  }

  return (
    <ReportCard
      title="Customer Ledger"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={exportSummary}
            disabled={isExportLoading || summary.length === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            Summary XLSX
          </Button>
          <Button
            size="sm"
            onClick={exportCompanyLedger}
            disabled={
              isExportLoading ||
              !canExport ||
              !selectedFinancialYear ||
              (financialYearInvoices.length === 0 &&
                financialYearPayments.length === 0 &&
                openingBalances.length === 0)
            }
          >
            <Download className="mr-2 h-4 w-4" />
            FY Ledger XLSX
          </Button>
        </div>
      }
    >
      <div className="mx-3 mt-3 mb-4 flex flex-col gap-3 rounded-lg border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium">Financial-year export</p>
          <p className="text-xs text-muted-foreground">
            Select a financial year to export customer opening balances, invoices, credit/debit
            notes and payments. Lifetime summary totals remain unchanged.
          </p>
        </div>
        <LedgerFinancialYearFilter
          financialYears={financialYears}
          selectedFinancialYearId={selectedFinancialYearId}
          onChange={setSelectedFinancialYearId}
          disabled={financialYearsLoading}
        />
      </div>

      <LedgerCustomerList
        search={search}
        onSearchChange={setSearch}
        customers={filteredCustomers}
        summaryCount={summary.length}
        isLoading={customersLoading || invoicesLoading || notesLoading}
        onSelect={setSelectedCustomerId}
      />
    </ReportCard>
  );
}
