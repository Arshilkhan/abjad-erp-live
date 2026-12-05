import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Allocation, Customer, Invoice, Payment } from "@/features/payments/types";
import {
  getInvoiceDue,
  getUnallocatedAmount,
  localDate,
} from "@/features/payments/payments-utils";

type FinancialYear = {
  start_date: string;
  end_date: string;
};

export function usePaymentsData({
  selectedFinancialYear,
  isAllFinancialYears,
  financialYearsLoading,
}: {
  selectedFinancialYear: FinancialYear | undefined;
  isAllFinancialYears: boolean;
  financialYearsLoading: boolean;
}) {
  const queryClient = useQueryClient();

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
    void queryClient.invalidateQueries({ queryKey: ["payment-invoices"] });
    void queryClient.invalidateQueries({ queryKey: ["payment-history"] });
    void queryClient.invalidateQueries({ queryKey: ["payment-allocations"] });
    void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    void queryClient.invalidateQueries({ queryKey: ["payment-customers"] });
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

  return {
    customers,
    allInvoices,
    payments,
    allocations,
    isLoading,
    refreshData,
    financialYearInvoices,
    financialYearInvoiceIds,
    totalSales,
    outstanding,
    totalOutstanding,
    overdue,
    unallocatedPayments,
    totalUnallocated,
    paymentsCollected,
    visibleHistoryPayments,
  };
}
