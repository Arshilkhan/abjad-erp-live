import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatINR, formatDate, billNo } from "@/lib/format";
import { Plus, RotateCcw, Ban } from "lucide-react";
import { useFinancialYears } from "@/components/reports/shared/useFinancialYears";
import { FinancialYearSelector } from "@/components/reports/shared/FinancialYearSelector";
import {
  ALL_FINANCIAL_YEARS,
  getAllocatedAmount,
  getCustomerName,
  getInvoiceDue,
  getUnallocatedAmount,
  localDate,
  type Allocation,
  type Customer,
  type Invoice,
  type Payment,
} from "@/features/payments/payments-utils";
import { RecordReceiptDialog } from "@/features/payments/record-receipt-dialog";
import { AllocatePaymentDialog } from "@/features/payments/allocate-payment-dialog";
import { ReverseAllocationDialog } from "@/features/payments/reverse-allocation-dialog";
import { CancelPaymentDialog } from "@/features/payments/cancel-payment-dialog";

export const Route = createFileRoute("/_authenticated/payments")({
  head: () => ({ meta: [{ title: "Payments — ABJAD ERP" }] }),
  component: PaymentsPage,
});

function PaymentsPage() {
  const qc = useQueryClient();
  const {
    financialYears,
    selectedFinancialYearId: defaultFinancialYearId,
    isLoading: financialYearsLoading,
  } = useFinancialYears();
  const [selectedFinancialYearId, setSelectedFinancialYearId] = useState(() =>
    typeof window !== "undefined"
      ? (window.sessionStorage.getItem("abjad-payments-financial-year") ?? "")
      : "",
  );

  // Use the shared hook's active year as the initial default, while keeping
  // this page's All Financial Years choice independent of other pages.
  useEffect(() => {
    const selectedYearExists = financialYears.some((year) => year.id === selectedFinancialYearId);
    if (
      (!selectedFinancialYearId ||
        (selectedFinancialYearId !== ALL_FINANCIAL_YEARS && !selectedYearExists)) &&
      defaultFinancialYearId
    ) {
      setSelectedFinancialYearId(defaultFinancialYearId);
    }
  }, [defaultFinancialYearId, financialYears, selectedFinancialYearId]);

  useEffect(() => {
    if (selectedFinancialYearId && typeof window !== "undefined") {
      window.sessionStorage.setItem("abjad-payments-financial-year", selectedFinancialYearId);
    }
  }, [selectedFinancialYearId]);

  const selectedFinancialYear = financialYears.find((year) => year.id === selectedFinancialYearId);
  const isAllFinancialYears = selectedFinancialYearId === ALL_FINANCIAL_YEARS;

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [allocationPayment, setAllocationPayment] = useState<Payment | null>(null);
  const [reversalAllocation, setReversalAllocation] = useState<Allocation | null>(null);
  const [cancellationPayment, setCancellationPayment] = useState<Payment | null>(null);

  const customersQuery = useQuery({
    queryKey: ["payment-customers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("id, customer_name, company_name, mobile, gst_number")
        .order("customer_name");

      if (error) throw error;
      return (data ?? []) as Customer[];
    },
  });

  const invoicesQuery = useQuery({
    queryKey: ["payment-invoices"],
    queryFn: async () => {
      const pageSize = 1000;
      const rows: Invoice[] = [];

      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from("invoices")
          .select(
            "id, customer_id, invoice_number, customer_name_snapshot, invoice_date, grand_total, amount_paid, status",
          )
          .eq("invoice_type", "tax_invoice")
          .in("status", ["sent", "partial", "paid"])
          .order("invoice_date", { ascending: true })
          .order("id", { ascending: true })
          .range(from, from + pageSize - 1);

        if (error) throw error;
        rows.push(...((data ?? []) as Invoice[]));
        if (!data || data.length < pageSize) break;
      }

      return rows;
    },
  });

  const paymentsQuery = useQuery({
    queryKey: ["payment-history"],
    queryFn: async () => {
      const pageSize = 1000;
      const rows: Payment[] = [];

      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from("payments")
          .select(
            "id, customer_id, invoice_id, payment_date, amount, mode, reference, notes, status, cancellation_reason, customers(customer_name, company_name)",
          )
          .order("payment_date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(from, from + pageSize - 1);

        if (error) throw error;
        rows.push(...((data ?? []) as unknown as Payment[]));
        if (!data || data.length < pageSize) break;
      }

      return rows;
    },
  });

  const allocationsQuery = useQuery({
    queryKey: ["payment-allocations"],
    queryFn: async () => {
      const pageSize = 1000;
      const rows: Allocation[] = [];

      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from("payment_allocations")
          .select(
            "id, payment_id, invoice_id, allocated_amount, status, reversal_reason, reversed_at, invoices(invoice_number)",
          )
          .order("id", { ascending: true })
          .range(from, from + pageSize - 1);

        if (error) throw error;
        rows.push(...((data ?? []) as unknown as Allocation[]));
        if (!data || data.length < pageSize) break;
      }

      return rows;
    },
  });

  const customers = customersQuery.data ?? [];
  const allInvoices = invoicesQuery.data ?? [];
  const payments = paymentsQuery.data ?? [];
  const allocations = allocationsQuery.data ?? [];

  const isLoading =
    financialYearsLoading ||
    customersQuery.isLoading ||
    invoicesQuery.isLoading ||
    paymentsQuery.isLoading ||
    allocationsQuery.isLoading;

  const refreshData = () => {
    void qc.invalidateQueries({ queryKey: ["payment-invoices"] });
    void qc.invalidateQueries({ queryKey: ["payment-history"] });
    void qc.invalidateQueries({ queryKey: ["payment-allocations"] });
    void qc.invalidateQueries({ queryKey: ["invoices"] });
    void qc.invalidateQueries({ queryKey: ["payment-customers"] });
  };

  const financialYearInvoices = useMemo(() => {
    if (isAllFinancialYears) return allInvoices;
    if (!selectedFinancialYear) return [];

    return allInvoices.filter(
      (invoice) =>
        invoice.invoice_date >= selectedFinancialYear.start_date &&
        invoice.invoice_date <= selectedFinancialYear.end_date,
    );
  }, [allInvoices, isAllFinancialYears, selectedFinancialYear]);

  // Sales are based on finalized tax invoice totals, independent of receipts.
  const totalSales = financialYearInvoices.reduce(
    (total, invoice) => total + Number(invoice.grand_total ?? 0),
    0,
  );

  const outstanding = financialYearInvoices.filter(
    (invoice) => ["sent", "partial"].includes(invoice.status) && getInvoiceDue(invoice) > 0.009,
  );
  const totalOutstanding = outstanding.reduce(
    (total, invoice) => total + getInvoiceDue(invoice),
    0,
  );
  const overdue = outstanding.filter((invoice) => invoice.invoice_date < localDate()).length;

  const financialYearInvoiceIds = useMemo(
    () => new Set(financialYearInvoices.map((invoice) => invoice.id)),
    [financialYearInvoices],
  );

  // Unallocated balances belong to the receipt date. Allocated portions
  // belong to the financial year of the invoice they were applied to.
  const receivedPayments = payments.filter((payment) => payment.status === "received");
  const unallocatedPayments = receivedPayments.filter((payment) => {
    const unallocatedAmount = getUnallocatedAmount(payment, allocations);
    if (unallocatedAmount <= 0.009) return false;
    if (isAllFinancialYears) return true;
    if (!selectedFinancialYear) return false;
    return (
      payment.payment_date >= selectedFinancialYear.start_date &&
      payment.payment_date <= selectedFinancialYear.end_date
    );
  });
  const totalUnallocated = unallocatedPayments.reduce(
    (total, payment) => total + getUnallocatedAmount(payment, allocations),
    0,
  );

  // Allocated portions follow the financial year of their invoice. Only
  // active allocations from received receipts are counted.
  const receivedPaymentIds = new Set(receivedPayments.map((payment) => payment.id));
  const totalAllocatedCollected = allocations.reduce((total, allocation) => {
    if (
      allocation.status !== "active" ||
      !receivedPaymentIds.has(allocation.payment_id) ||
      !financialYearInvoiceIds.has(allocation.invoice_id)
    ) {
      return total;
    }

    return total + Number(allocation.allocated_amount ?? 0);
  }, 0);

  // The collected figure combines allocated amounts by invoice FY and the
  // remaining unallocated balance by the original receipt date.
  const paymentsCollected = totalAllocatedCollected + totalUnallocated;

  const visibleHistoryPayments = payments.filter((payment) => {
    if (isAllFinancialYears) return true;
    if (!selectedFinancialYear) return false;

    const hasAllocationInYear = allocations.some(
      (allocation) =>
        allocation.payment_id === payment.id && financialYearInvoiceIds.has(allocation.invoice_id),
    );
    const hasUnallocatedBalanceInYear =
      getUnallocatedAmount(payment, allocations) > 0.009 &&
      payment.payment_date >= selectedFinancialYear.start_date &&
      payment.payment_date <= selectedFinancialYear.end_date;

    return hasAllocationInYear || hasUnallocatedBalanceInYear;
  });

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
          {isAllFinancialYears
            ? "Showing combined figures across all financial years"
            : selectedFinancialYear
              ? `Showing figures for ${selectedFinancialYear.year_label}`
              : "Loading financial year…"}
        </p>
        <FinancialYearSelector
          financialYears={financialYears}
          selectedFinancialYearId={selectedFinancialYearId}
          onChange={setSelectedFinancialYearId}
          disabled={financialYearsLoading}
          includeAllOption
        />
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Total Sales" value={formatINR(totalSales)} />
        <Stat label="Payments Collected" value={formatINR(paymentsCollected)} />
        <Stat label="Total Outstanding" value={formatINR(totalOutstanding)} accent="warning" />
        <Stat label="Open Invoices" value={String(outstanding.length)} />
        <Stat label="Unallocated Advances" value={formatINR(totalUnallocated)} />
        <Stat
          label="Overdue Invoices"
          value={String(overdue)}
          accent={overdue ? "warning" : undefined}
        />
      </div>

      <Tabs defaultValue="outstanding">
        <TabsList className="mb-3">
          <TabsTrigger value="outstanding">Outstanding ({outstanding.length})</TabsTrigger>
          <TabsTrigger value="unallocated">Unallocated ({unallocatedPayments.length})</TabsTrigger>
          <TabsTrigger value="history">
            Receipt History ({visibleHistoryPayments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="outstanding">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {isLoading && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                        Loading payment data…
                      </TableCell>
                    </TableRow>
                  )}

                  {!isLoading && outstanding.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                        No outstanding tax invoices.
                      </TableCell>
                    </TableRow>
                  )}

                  {outstanding.map((invoice) => {
                    const due = getInvoiceDue(invoice);

                    return (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-mono">
                          {billNo(invoice.invoice_number)}
                        </TableCell>
                        <TableCell>{invoice.customer_name_snapshot ?? "—"}</TableCell>
                        <TableCell>{formatDate(invoice.invoice_date)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(invoice.grand_total)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(invoice.amount_paid)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-semibold">
                          {formatINR(due)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="uppercase text-[10px]">
                            {invoice.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="unallocated">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Receipt</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {!isLoading && unallocatedPayments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        No unallocated customer advances.
                      </TableCell>
                    </TableRow>
                  )}

                  {unallocatedPayments.map((payment) => {
                    const allocated = getAllocatedAmount(payment, allocations);
                    const available = getUnallocatedAmount(payment, allocations);

                    return (
                      <TableRow key={payment.id}>
                        <TableCell>{formatDate(payment.payment_date)}</TableCell>
                        <TableCell>{getCustomerName(payment.customers)}</TableCell>
                        <TableCell className="text-xs uppercase">{payment.mode}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {payment.reference ?? "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(payment.amount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(allocated)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-semibold">
                          {formatINR(available)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setAllocationPayment(payment)}
                          >
                            Allocate
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Invoice Allocations</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {!isLoading && visibleHistoryPayments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        No receipts recorded yet.
                      </TableCell>
                    </TableRow>
                  )}

                  {visibleHistoryPayments.map((payment) => {
                    const paymentAllocations = allocations.filter(
                      (allocation) =>
                        allocation.payment_id === payment.id &&
                        (isAllFinancialYears || financialYearInvoiceIds.has(allocation.invoice_id)),
                    );

                    return (
                      <TableRow key={payment.id}>
                        <TableCell>{formatDate(payment.payment_date)}</TableCell>
                        <TableCell>{getCustomerName(payment.customers)}</TableCell>
                        <TableCell className="text-xs uppercase">{payment.mode}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {payment.reference ?? "—"}
                        </TableCell>
                        <TableCell>
                          {paymentAllocations.length === 0 ? (
                            <span className="text-xs text-muted-foreground">
                              {getUnallocatedAmount(payment, allocations) > 0.009
                                ? "Unallocated balance"
                                : "No allocations in this financial year"}
                            </span>
                          ) : (
                            <div className="space-y-1">
                              {paymentAllocations.map((allocation) => (
                                <div
                                  key={allocation.id}
                                  className="flex flex-wrap items-center gap-1 text-xs"
                                >
                                  <span className="font-mono">
                                    {billNo(allocation.invoices?.invoice_number)}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {formatINR(allocation.allocated_amount)}
                                  </span>

                                  {allocation.status === "reversed" ? (
                                    <Badge variant="outline" className="text-[9px]">
                                      Reversed
                                    </Badge>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 px-2"
                                      title="Reverse allocation"
                                      onClick={() => setReversalAllocation(allocation)}
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-semibold">
                          {formatINR(payment.amount)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={payment.status === "received" ? "outline" : "destructive"}
                            className="uppercase text-[10px]"
                          >
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {payment.status === "received" && (
                            <div className="flex justify-end gap-1">
                              {getUnallocatedAmount(payment, allocations) > 0.009 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setAllocationPayment(payment)}
                                >
                                  Allocate
                                </Button>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Cancel receipt"
                                onClick={() => setCancellationPayment(payment)}
                              >
                                <Ban className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {receiptOpen && (
        <RecordReceiptDialog
          open={receiptOpen}
          customers={customers}
          onClose={() => setReceiptOpen(false)}
          onSaved={refreshData}
        />
      )}

      {allocationPayment && (
        <AllocatePaymentDialog
          payment={allocationPayment}
          invoices={allInvoices.filter(
            (invoice) =>
              ["sent", "partial"].includes(invoice.status) && getInvoiceDue(invoice) > 0.009,
          )}
          allocations={allocations}
          onClose={() => setAllocationPayment(null)}
          onSaved={refreshData}
        />
      )}

      {reversalAllocation && (
        <ReverseAllocationDialog
          allocation={reversalAllocation}
          onClose={() => setReversalAllocation(null)}
          onSaved={refreshData}
        />
      )}

      {cancellationPayment && (
        <CancelPaymentDialog
          payment={cancellationPayment}
          allocations={allocations}
          onClose={() => setCancellationPayment(null)}
          onSaved={refreshData}
        />
      )}
    </>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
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
