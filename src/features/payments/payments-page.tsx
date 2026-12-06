import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FinancialYearSelector } from "@/components/reports/shared/FinancialYearSelector";
import { formatINR } from "@/lib/format";
import { Plus } from "lucide-react";

import { usePaymentsFinancialYear } from "@/hooks/use-payments-financial-year";
import { usePaymentsData } from "@/hooks/use-payments-data";
import type { Allocation, Payment } from "./types";
import { getInvoiceDue } from "./payments-utils";
import { RecordReceiptDialog } from "./components/record-receipt-dialog";
import { AllocatePaymentDialog } from "./components/allocate-payment-dialog";
import { ReverseAllocationDialog } from "./components/reverse-allocation-dialog";
import { CancelPaymentDialog } from "./components/cancel-payment-dialog";
import { PaymentsStats } from "./components/payments-stats";
import { OutstandingInvoicesTab } from "./components/outstanding-invoices-tab";
import { UnallocatedPaymentsTab } from "./components/unallocated-payments-tab";
import { PaymentHistoryTab } from "./components/payment-history-tab";

export function PaymentsPage() {
  const financialYear = usePaymentsFinancialYear();
  const data = usePaymentsData({
    selectedFinancialYear: financialYear.selectedFinancialYear,
    isAllFinancialYears: financialYear.isAllFinancialYears,
    financialYearsLoading: financialYear.financialYearsLoading,
  });

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [allocationPayment, setAllocationPayment] = useState<Payment | null>(null);
  const [reversalAllocation, setReversalAllocation] = useState<Allocation | null>(null);
  const [cancellationPayment, setCancellationPayment] = useState<Payment | null>(null);

  const openReceipt = () => setReceiptOpen(true);

  return (
    <>
      <PageHeader
        title="Payments"
        description="Manage customer receipts, invoice allocations and outstanding receivables."
        actions={
          <Button onClick={openReceipt}>
            <Plus className="mr-1 h-4 w-4" />
            Record Receipt
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {financialYear.isAllFinancialYears
            ? "Showing combined figures across all financial years"
            : financialYear.selectedFinancialYear
              ? `Showing figures for ${financialYear.selectedFinancialYear.year_label}`
              : "Loading financial year…"}
        </p>
        <FinancialYearSelector
          financialYears={financialYear.financialYears}
          selectedFinancialYearId={financialYear.selectedFinancialYearId}
          onChange={financialYear.setSelectedFinancialYearId}
          disabled={financialYear.financialYearsLoading}
          includeAllOption
        />
      </div>

      <PaymentsStats
        totalSales={data.totalSales}
        paymentsCollected={data.paymentsCollected}
        totalOutstanding={data.totalOutstanding}
        openInvoices={data.outstanding.length}
        totalUnallocated={data.totalUnallocated}
        overdue={data.overdue}
        formatCurrency={formatINR}
      />

      <Tabs defaultValue="outstanding">
        <TabsList className="mb-3">
          <TabsTrigger value="outstanding">Outstanding ({data.outstanding.length})</TabsTrigger>
          <TabsTrigger value="unallocated">
            Unallocated ({data.unallocatedPayments.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            Receipt History ({data.visibleHistoryPayments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="outstanding">
          <OutstandingInvoicesTab
            isLoading={data.isLoading}
            outstanding={data.outstanding}
          />
        </TabsContent>
        <TabsContent value="unallocated">
          <UnallocatedPaymentsTab
            isLoading={data.isLoading}
            unallocatedPayments={data.unallocatedPayments}
            allocations={data.allocations}
            onAllocate={setAllocationPayment}
          />
        </TabsContent>
        <TabsContent value="history">
          <PaymentHistoryTab
            isLoading={data.isLoading}
            visibleHistoryPayments={data.visibleHistoryPayments}
            allocations={data.allocations}
            isAllFinancialYears={financialYear.isAllFinancialYears}
            financialYearInvoiceIds={data.financialYearInvoiceIds}
            onAllocate={setAllocationPayment}
            onReverse={setReversalAllocation}
            onCancel={setCancellationPayment}
          />
        </TabsContent>
      </Tabs>

      {receiptOpen && (
        <RecordReceiptDialog
          open={receiptOpen}
          customers={data.customers}
          onClose={() => setReceiptOpen(false)}
          onSaved={data.refreshData}
        />
      )}

      {allocationPayment && (
        <AllocatePaymentDialog
          payment={allocationPayment}
          invoices={data.allInvoices.filter(
            (invoice) =>
              ["sent", "partial"].includes(invoice.status) && getInvoiceDue(invoice) > 0.009,
          )}
          allocations={data.allocations}
          onClose={() => setAllocationPayment(null)}
          onSaved={data.refreshData}
        />
      )}

      {reversalAllocation && (
        <ReverseAllocationDialog
          allocation={reversalAllocation}
          onClose={() => setReversalAllocation(null)}
          onSaved={data.refreshData}
        />
      )}

      {cancellationPayment && (
        <CancelPaymentDialog
          payment={cancellationPayment}
          allocations={data.allocations}
          onClose={() => setCancellationPayment(null)}
          onSaved={data.refreshData}
        />
      )}
    </>
  );
}
