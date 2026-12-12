import { billNo } from "@/lib/format";
import type {
  LedgerCompanyProfile,
  LedgerCustomer,
  LedgerInvoice,
  LedgerPayment,
  LedgerOpeningBalance,
} from "../ledger-types";
import type { FinancialYear } from "@/lib/financial-year/useFinancialYears";
import {
  ALIGN_LEFT,
  createWorkbook,
  addCompanyHeader,
  styleTableHeader,
  setColumnWidths,
  formatAmountColumns,
  applyLandscapePageSetup,
  downloadWorkbook,
  formatDate,
  collator,
} from "./excel-helpers";
import { documentDebit, documentCredit, documentLabel } from "./ledger-transactions";
import type ExcelJS from "exceljs";

export async function downloadCompanyLedgerXLSX(
  company: LedgerCompanyProfile,
  customers: LedgerCustomer[],
  invoices: LedgerInvoice[],
  payments: LedgerPayment[],
  openingBalances: LedgerOpeningBalance[],
  financialYear: FinancialYear,
  effectiveEndDate: string,
  dateSuffix: string,
) {
  if (!invoices.length && !payments.length && !openingBalances.length) return;

  const workbook = await createWorkbook(company.name);
  const sheet = workbook.addWorksheet("Company Ledger");

  addCompanyHeader(sheet, company, financialYear, effectiveEndDate);

  // Merge opening balances, documents and receipts into one chronological ledger per customer.
  type CompanyLedgerEntry =
    | {
        type: "opening";
        customer: LedgerCustomer;
        name: string;
        date: string;
        openingBalance: number;
      }
    | {
        type: "document";
        customer: LedgerCustomer | undefined;
        name: string;
        date: string;
        document: LedgerInvoice;
      }
    | {
        type: "payment";
        customer: LedgerCustomer | undefined;
        name: string;
        date: string;
        payment: LedgerPayment;
      };

  const customerMap = new Map(customers.map((customer) => [customer.id, customer]));
  const entries: CompanyLedgerEntry[] = [];

  for (const balance of openingBalances) {
    const customer = customerMap.get(balance.customer_id);
    if (!customer) continue;
    const name =
      customer.company_name?.trim() || customer.customer_name?.trim() || "Unnamed customer";
    entries.push({
      type: "opening",
      customer,
      name,
      date: financialYear.start_date,
      openingBalance: Number(balance.opening_balance ?? 0),
    });
  }

  for (const document of invoices) {
    if (!document.invoice_date) continue;
    const customer = customerMap.get(document.customer_id ?? "");
    const name =
      customer?.company_name?.trim() ||
      customer?.customer_name?.trim() ||
      document.customer_name_snapshot ||
      "Unknown Customer";
    entries.push({ type: "document", document, customer, name, date: document.invoice_date });
  }

  for (const payment of payments) {
    if (payment.status !== "received" || !payment.payment_date) continue;
    const customer = customerMap.get(payment.customer_id ?? "");
    const name =
      customer?.company_name?.trim() || customer?.customer_name?.trim() || "Unknown Customer";
    entries.push({ type: "payment", payment, customer, name, date: payment.payment_date });
  }

  entries.sort((a, b) => {
    const nameComparison = collator.compare(a.name, b.name);
    if (nameComparison !== 0) return nameComparison;
    if (a.type === "opening" || b.type === "opening") {
      if (a.type === "opening" && b.type !== "opening") return -1;
      if (b.type === "opening" && a.type !== "opening") return 1;
      return 0;
    }
    const dateComparison = collator.compare(a.date, b.date);
    if (dateComparison !== 0) return dateComparison;
    if (a.type !== b.type) return a.type === "document" ? -1 : 1;
    if (a.type === "document" && b.type === "document") {
      const priority = (type: string | null) => (type === "credit_note" ? 1 : 0);
      const priorityDifference =
        priority(a.document.invoice_type) - priority(b.document.invoice_type);
      if (priorityDifference !== 0) return priorityDifference;
      return collator.compare(a.document.invoice_number ?? "", b.document.invoice_number ?? "");
    }
    if (a.type === "payment" && b.type === "payment") {
      return collator.compare(a.payment.id, b.payment.id);
    }

    return 0;
  });

  const runningTotals = new Map<string, number>();
  const header = sheet.addRow([
    "Customer Name",
    "Billing Address",
    "Reference No.",
    "Date",
    "Transaction Type",
    "Debit",
    "Credit",
    "Balance",
  ]);
  styleTableHeader(header);

  for (const entry of entries) {
    const customerKey = entry.customer?.id ?? `snapshot:${entry.name}`;
    let row: ExcelJS.Row;

    if (entry.type === "opening") {
      runningTotals.set(customerKey, entry.openingBalance);
      row = sheet.addRow([
        entry.name,
        entry.customer.billing_address ?? "",
        "",
        formatDate(entry.date),
        "Opening Balance",
        0,
        0,
        entry.openingBalance,
      ]);
    } else if (entry.type === "payment") {
      const credit = Number(entry.payment.amount ?? 0);
      const balance = (runningTotals.get(customerKey) ?? 0) - credit;
      runningTotals.set(customerKey, balance);
      row = sheet.addRow([
        entry.name,
        entry.customer?.billing_address ?? "",
        "",
        formatDate(entry.date),
        "Payment",
        0,
        credit,
        balance,
      ]);
    } else {
      const debit = documentDebit(entry.document);
      const credit = documentCredit(entry.document);
      const balance = (runningTotals.get(customerKey) ?? 0) + debit - credit;
      runningTotals.set(customerKey, balance);
      row = sheet.addRow([
        entry.name,
        entry.customer?.billing_address ?? "",
        billNo(entry.document.invoice_number),
        formatDate(entry.date),
        documentLabel(entry.document.invoice_type),
        debit,
        credit,
        balance,
      ]);
    }
    row.alignment = ALIGN_LEFT;
  }

  setColumnWidths(sheet, [28, 36, 20, 16, 18, 20, 20, 20]);

  formatAmountColumns(sheet, [6, 7, 8], 10);
  sheet.views = [{ state: "frozen", ySplit: 9 }];
  applyLandscapePageSetup(sheet, "H");

  await downloadWorkbook(
    workbook,
    `company_customer_ledger_${financialYear.year_label}_${dateSuffix}.xlsx`,
  );
}
