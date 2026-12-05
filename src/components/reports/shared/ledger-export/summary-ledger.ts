import type { LedgerSummaryCustomer } from "../ledger-types";
import {
  createWorkbook,
  styleTitle,
  styleTableHeader,
  setColumnWidths,
  formatAmountColumns,
  downloadWorkbook,
} from "./excel-helpers";

export async function downloadCustomerLedgerSummaryXLSX(
  customers: LedgerSummaryCustomer[],
  dateSuffix: string,
) {
  if (!customers.length) return;

  const workbook = await createWorkbook();
  const sheet = workbook.addWorksheet("Customer Summary");

  sheet.mergeCells("A1:F1");
  sheet.getCell("A1").value = "CUSTOMER LEDGER SUMMARY";
  styleTitle(sheet.getCell("A1"));

  const header = sheet.addRow([
    "Customer",
    "Mobile",
    "Invoice Count",
    "Total Billed",
    "Total Paid",
    "Outstanding",
  ]);
  styleTableHeader(header);

  sheet.addRows(
    customers.map((customer) => [
      customer.customer,
      customer.mobile ?? "",
      customer.invoiceCount,
      customer.billed,
      customer.paid,
      customer.outstanding,
    ]),
  );

  setColumnWidths(sheet, [30, 18, 16, 20, 20, 20]);

  formatAmountColumns(sheet, [4, 5, 6], 3);
  sheet.views = [{ state: "frozen", ySplit: 2 }];

  await downloadWorkbook(workbook, `customer_ledger_summary_${dateSuffix}.xlsx`);
}

