import { billNo } from "@/lib/format";
import type {
  LedgerCompanyProfile,
  LedgerCustomer,
  LedgerInvoice,
  LedgerPayment,
} from "../ledger-types";
import type { FinancialYear } from "@/lib/financial-year/useFinancialYears";
import {
  ALIGN_LEFT,
  createWorkbook,
  addCompanyAndCustomerHeader,
  styleTableHeader,
  setColumnWidths,
  applyLandscapePageSetup,
  downloadWorkbook,
  formatDate,
  safeFilename,
  AMOUNT_FORMAT,
} from "./excel-helpers";
import {
  sortLedgerTransactions,
  documentDebit,
  documentCredit,
  documentLabel,
} from "./ledger-transactions";
import type ExcelJS from "exceljs";

export async function downloadCustomerLedgerXLSX(
  company: LedgerCompanyProfile,
  customer: LedgerCustomer,
  invoices: LedgerInvoice[],
  payments: LedgerPayment[],
  openingBalance: number,
  financialYear: FinancialYear,
  effectiveEndDate: string,
  dateSuffix: string,
) {
  const customerPayments = payments.filter(
    (payment) =>
      payment.customer_id === customer.id &&
      payment.status === "received" &&
      payment.payment_date >= financialYear.start_date &&
      payment.payment_date <= effectiveEndDate,
  );

  if (!invoices.length && !customerPayments.length && openingBalance === 0) return;

  const workbook = await createWorkbook(company.name);
  const sheet = workbook.addWorksheet("Customer Ledger");

  addCompanyAndCustomerHeader(sheet, company, customer, financialYear, effectiveEndDate);

  const header = sheet.addRow([
    "Reference No.",
    "Date",
    "Transaction Type",
    "Debit",
    "Credit",
    "Balance",
  ]);
  styleTableHeader(header);
  header.height = 22.5;
  header.alignment = ALIGN_LEFT;

  let runningTotal = openingBalance;

  const openingRow = sheet.addRow([
    "",
    formatDate(financialYear.start_date),
    "Opening Balance",
    "",
    "",
    runningTotal,
  ]);
  openingRow.alignment = ALIGN_LEFT;

  for (const transaction of sortLedgerTransactions(invoices, customerPayments)) {
    let row: ExcelJS.Row;

    if (transaction.type === "payment") {
      const credit = Number(transaction.payment.amount ?? 0);
      runningTotal -= credit;
      row = sheet.addRow(["", formatDate(transaction.date), "Payment", 0, credit, runningTotal]);
    } else {
      const debit = documentDebit(transaction.document);
      const credit = documentCredit(transaction.document);
      runningTotal += debit - credit;
      row = sheet.addRow([
        billNo(transaction.document.invoice_number),
        formatDate(transaction.date),
        documentLabel(transaction.document.invoice_type),
        debit,
        credit,
        runningTotal,
      ]);
    }

    row.alignment = ALIGN_LEFT;
  }

  // Final column widths (the earlier, overwritten width passes were removed).
  setColumnWidths(sheet, [18, 16, 18, 20, 20, 20]);

  [4, 5, 6].forEach((column) => {
    sheet.getColumn(column).numFmt = AMOUNT_FORMAT;
  });

  sheet.views = [{ state: "frozen", ySplit: 11 }];
  applyLandscapePageSetup(sheet, "F");

  await downloadWorkbook(
    workbook,
    `ledger_${safeFilename(customer.customer)}_${financialYear.year_label}_${dateSuffix}.xlsx`,
  );
}
