import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { billNo } from "@/lib/format";
import { useFinancialYears } from "@/components/reports/shared/useFinancialYears";
import {
  filterInvoicesByFinancialYear,
  getFinancialYearEndDate,
} from "@/components/reports/shared/financial-year-utils";
import { customerDisplayName, documentLabel } from "@/components/reports/shared/ledger-utils";
import type {
  Customer,
  CustomerOpeningBalance,
  CustomerSummary,
  Invoice,
  LedgerCompanyProfile,
  LedgerDisplayRow,
  LedgerDisplayTransaction,
  Payment,
} from "@/components/reports/shared/ledger-types";

const EMPTY_INVOICES: Invoice[] = [];
const EMPTY_NOTES: Invoice[] = [];
const EMPTY_PAYMENTS: Payment[] = [];
const EMPTY_OPENING_BALANCES: CustomerOpeningBalance[] = [];
const COMPANY_PROFILE_STALE_MS = 10 * 60 * 1000;

export function useCustomerLedgerData(
  selectedCustomerId: string | null,
  deferredSearch: string,
) {
  const {
    financialYears,
    selectedFinancialYear,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    isLoading: financialYearsLoading,
    error: financialYearsError,
  } = useFinancialYears();
  const {
    data: companyProfile,
    isLoading: companyProfileLoading,
    error: companyProfileError,
  } = useQuery({
    queryKey: ["rep-ledger-company-profile"],
    staleTime: COMPANY_PROFILE_STALE_MS,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_profile")
        .select("name, address, city, state, pincode, email, gst_number")
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      return data as LedgerCompanyProfile | null;
    },
  });

  const {
    data: customers = [],
    isLoading: customersLoading,
    error: customersError,
  } = useQuery({
    queryKey: ["rep-ledger-customers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("id, customer_name, company_name, billing_address, mobile, email")
        .order("customer_name");

      if (error) throw error;

      return (data ?? []) as Customer[];
    },
  });

  const {
    data: invoices = EMPTY_INVOICES,
    isLoading: invoicesLoading,
    error: invoicesError,
  } = useQuery({
    queryKey: ["rep-ledger-invoices"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select(
          `
                    id,
                    customer_id,
                    customer_name_snapshot,
                    invoice_number,
                    invoice_date,
                    invoice_type,
                    grand_total,
                    amount_paid,
                    status
                `,
        )
        .eq("invoice_type", "tax_invoice")
        .in("status", ["sent", "paid", "partial"])
        .order("invoice_date", { ascending: false });

      if (error) throw error;

      return (data ?? []) as Invoice[];
    },
  });

  const {
    data: notes = EMPTY_NOTES,
    isLoading: notesLoading,
    error: notesError,
  } = useQuery({
    queryKey: ["rep-ledger-credit-debit-notes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cd_notes")
        .select(
          `
                    id,
                    customer_id,
                    customer_name_snapshot,
                    invoice_number,
                    invoice_date,
                    invoice_type,
                    grand_total,
                    amount_paid,
                    status
                `,
        )
        .in("invoice_type", ["credit_note", "debit_note"])
        .in("status", ["sent", "paid", "partial"])
        .order("invoice_date", { ascending: false });

      if (error) throw error;

      return (data ?? []) as Invoice[];
    },
  });

  const {
    data: payments = EMPTY_PAYMENTS,
    isLoading: paymentsLoading,
    error: paymentsError,
  } = useQuery({
    queryKey: ["rep-ledger-payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("id, customer_id, payment_date, amount, status")
        .eq("status", "received")
        .order("payment_date", { ascending: true });

      if (error) throw error;

      return (data ?? []) as Payment[];
    },
  });
  const {
    data: openingBalances = EMPTY_OPENING_BALANCES,
    isLoading: openingBalancesLoading,
    error: openingBalancesError,
  } = useQuery({
    queryKey: ["rep-ledger-opening-balances", selectedFinancialYear?.year_label],
    enabled: Boolean(selectedFinancialYear?.year_label),
    queryFn: async () => {
      if (!selectedFinancialYear?.year_label) {
        return EMPTY_OPENING_BALANCES;
      }

      const { data, error } = await supabase
        .from("customer_opening_balances")
        .select("customer_id, financial_year, opening_balance")
        .eq("financial_year", selectedFinancialYear.year_label);

      if (error) throw error;

      return (data ?? []) as CustomerOpeningBalance[];
    },
  });

  const documents = useMemo(() => [...invoices, ...notes], [invoices, notes]);

  const invoicesByCustomer = useMemo(() => {
    const groups = new Map<string, Invoice[]>();

    for (const invoice of invoices) {
      if (!invoice.customer_id) continue;

      const group = groups.get(invoice.customer_id);
      if (group) group.push(invoice);
      else groups.set(invoice.customer_id, [invoice]);
    }

    return groups;
  }, [invoices]);
  const summary = useMemo<CustomerSummary[]>(() => {
    return customers
      .map((customer) => {
        let billed = 0;
        let paid = 0;
        const group = invoicesByCustomer.get(customer.id);

        if (group) {
          for (const invoice of group) {
            billed += Number(invoice.grand_total ?? 0);
            paid += Number(invoice.amount_paid ?? 0);
          }
        }

        return {
          ...customer,
          customer: customerDisplayName(customer),
          billed,
          paid,
          invoiceCount: group?.length ?? 0,
          outstanding: billed - paid,
        };
      })
      .sort((a, b) => b.outstanding - a.outstanding);
  }, [customers, invoicesByCustomer]);
  const searchIndex = useMemo(
    () =>
      summary.map((customer) =>
        [
          customer.customer,
          customer.customer_name,
          customer.company_name,
          customer.mobile,
          customer.email,
        ]
          .filter(Boolean)
          .join("\n")
          .toLowerCase(),
      ),
    [summary],
  );
  const filteredCustomers = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase();

    if (!term) return summary;

    return summary.filter((_, index) => searchIndex[index].includes(term));
  }, [summary, searchIndex, deferredSearch]);

  const selectedCustomer = useMemo(
    () => summary.find((customer) => customer.id === selectedCustomerId),
    [summary, selectedCustomerId],
  );
  const financialYearEnd = useMemo(
    () => (selectedFinancialYear ? getFinancialYearEndDate(selectedFinancialYear) : ""),
    [selectedFinancialYear],
  );

  const financialYearInvoices = useMemo(
    () => filterInvoicesByFinancialYear(documents, selectedFinancialYear, financialYearEnd),
    [documents, selectedFinancialYear, financialYearEnd],
  );
  const customerFinancialYearInvoices = useMemo(
    () =>
      selectedCustomerId
        ? financialYearInvoices.filter((invoice) => invoice.customer_id === selectedCustomerId)
        : EMPTY_INVOICES,
    [financialYearInvoices, selectedCustomerId],
  );
  const selectedCustomerOpeningBalance = useMemo(
    () => openingBalances.find((balance) => balance.customer_id === selectedCustomerId) ?? null,
    [openingBalances, selectedCustomerId],
  );

  const customerFinancialYearPayments = useMemo(() => {
    if (!selectedCustomerId) return EMPTY_PAYMENTS;

    const start = selectedFinancialYear?.start_date ?? "";

    return payments.filter(
      (payment) =>
        payment.customer_id === selectedCustomerId &&
        payment.status === "received" &&
        payment.payment_date >= start &&
        payment.payment_date <= financialYearEnd,
    );
  }, [payments, selectedCustomerId, selectedFinancialYear, financialYearEnd]);

  const financialYearPayments = useMemo(() => {
    const start = selectedFinancialYear?.start_date ?? "";
    if (!start || !financialYearEnd) return EMPTY_PAYMENTS;

    return payments.filter(
      (payment) =>
        payment.status === "received" &&
        payment.payment_date >= start &&
        payment.payment_date <= financialYearEnd,
    );
  }, [payments, selectedFinancialYear, financialYearEnd]);

  const customerLedgerRows = useMemo<LedgerDisplayRow[]>(() => {
    if (!selectedCustomerId || !selectedFinancialYear) return [];

    const transactions: LedgerDisplayTransaction[] = [
      ...customerFinancialYearInvoices
        .filter((document) => Boolean(document.invoice_date))
        .map((document) => ({
          id: document.id,
          kind: "document" as const,
          date: document.invoice_date!,
          document,
        })),
      ...customerFinancialYearPayments
        .filter((payment) => Boolean(payment.payment_date))
        .map((payment) => ({
          id: payment.id,
          kind: "payment" as const,
          date: payment.payment_date,
          payment,
        })),
    ];

    transactions.sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return byDate;
      if (a.kind !== b.kind) return a.kind === "document" ? -1 : 1;
      if (a.kind === "document" && b.kind === "document") {
        const priority = (type: string | null) => (type === "credit_note" ? 1 : 0);
        const priorityDifference =
          priority(a.document.invoice_type) - priority(b.document.invoice_type);
        if (priorityDifference !== 0) return priorityDifference;
        return (a.document.invoice_number ?? "").localeCompare(
          b.document.invoice_number ?? "",
          undefined,
          { numeric: true, sensitivity: "base" },
        );
      }
      return a.id.localeCompare(b.id);
    });

    let balance = Number(selectedCustomerOpeningBalance?.opening_balance ?? 0);
    const rows: LedgerDisplayRow[] = [
      {
        id: `opening-${selectedCustomerId}-${selectedFinancialYear.id}`,
        reference: "—",
        date: selectedFinancialYear.start_date,
        type: "Opening Balance",
        status: "—",
        debit: 0,
        credit: 0,
        balance,
      },
    ];

    for (const transaction of transactions) {
      if (transaction.kind === "payment") {
        const amount = Number(transaction.payment.amount ?? 0);
        balance -= amount;
        rows.push({
          id: transaction.id,
          reference: "—",
          date: transaction.date,
          type: "Payment",
          status: "Received",
          debit: 0,
          credit: amount,
          balance,
        });
        continue;
      }

      const document = transaction.document;
      const amount = Number(document.grand_total ?? 0);
      const isCreditNote = document.invoice_type === "credit_note";
      const isDebit =
        document.invoice_type === "debit_note" || document.invoice_type === "tax_invoice";
      const debit = isDebit ? amount : 0;
      const credit = isCreditNote ? amount : 0;
      balance += debit - credit;

      rows.push({
        id: transaction.id,
        reference: billNo(document.invoice_number),
        date: transaction.date,
        type: documentLabel(document.invoice_type),
        status: document.status ?? "—",
        debit,
        credit,
        balance,
      });
    }

    return rows;
  }, [
    selectedCustomerId,
    selectedFinancialYear,
    customerFinancialYearInvoices,
    customerFinancialYearPayments,
    selectedCustomerOpeningBalance,
  ]);
  return {
    financialYears,
    selectedFinancialYear,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    financialYearsLoading,
    financialYearsError,
    companyProfile,
    companyProfileLoading,
    companyProfileError,
    customers,
    customersLoading,
    customersError,
    invoices,
    invoicesLoading,
    invoicesError,
    notes,
    notesLoading,
    notesError,
    payments,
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
  };
}
