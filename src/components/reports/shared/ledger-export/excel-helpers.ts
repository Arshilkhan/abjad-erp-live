import type ExcelJS from "exceljs";
import type { LedgerCompanyProfile, LedgerCustomer } from "../ledger-types";
import type { FinancialYear } from "@/lib/financial-year/useFinancialYears";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const AMOUNT_FORMAT = "#,##0.00;[Red]-#,##0.00";
export const collator = new Intl.Collator();
export const ALIGN_LEFT = { horizontal: "left", vertical: "middle" } as const;
const ALIGN_RIGHT = { horizontal: "right", vertical: "middle" } as const;
const ALIGN_INFO = { horizontal: "left", vertical: "middle", wrapText: true } as const;

const PAGE_MARGINS = {
  left: 0.25,
  right: 0.25,
  top: 0.45,
  bottom: 0.45,
  header: 0.2,
  footer: 0.2,
};
export function safeFilename(value: string) {
  return value
    .trim()
    .replace(/[^a-z0-9_-]/gi, "_")
    .replace(/_+/g, "_");
}

function fullBusinessAddress(company: LedgerCompanyProfile) {
  return [company.address, company.city, company.state, company.pincode]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(", ");
}

export function formatDate(date: string | null | undefined) {
  if (!date) return "";

  const [year, month, day] = date.slice(0, 10).split("-");
  if (!year || !month || !day) return "";

  return `${day}-${month}-${year}`;
}

export async function createWorkbook(creator?: string | null): Promise<ExcelJS.Workbook> {
  const { default: Excel } = await import("exceljs");
  const workbook = new Excel.Workbook();
  if (creator) workbook.creator = creator;
  workbook.created = new Date();
  return workbook;
}

export function styleTitle(cell: ExcelJS.Cell) {
  cell.font = { bold: true, size: 16 };
  cell.alignment = { vertical: "middle" };
}

export function styleTableHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF334155" },
  };
  row.alignment = { vertical: "middle", horizontal: "center" };
}

export function setColumnWidths(sheet: ExcelJS.Worksheet, widths: number[]) {
  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });
}

/** A4 landscape, fit to one page wide. Applied BEFORE the workbook is written. */
export function applyLandscapePageSetup(sheet: ExcelJS.Worksheet, lastColumn: string) {
  sheet.pageSetup = {
    paperSize: 9, // A4
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: PAGE_MARGINS,
    horizontalDpi: 300,
    verticalDpi: 300,
    printArea: `A1:${lastColumn}${sheet.rowCount}`,
  };
}

export function addCompanyAndCustomerHeader(
  sheet: ExcelJS.Worksheet,
  company: LedgerCompanyProfile,
  customer: LedgerCustomer,
  financialYear: FinancialYear,
  effectiveEndDate: string,
) {
  // Row 1: Company name
  sheet.mergeCells("A1:C1");
  sheet.getCell("A1").value = company.name || "Company";

  // Row 2: Company address
  sheet.mergeCells("A2:E2");
  sheet.getCell("A2").value = fullBusinessAddress(company);

  // Row 3: Company email
  sheet.mergeCells("A3:B3");
  sheet.getCell("A3").value = company.email ?? "";

  // Row 4: GSTIN
  sheet.mergeCells("A4:B4");
  sheet.getCell("A4").value = company.gst_number ?? "";

  // Row 5: Blank spacing

  // Row 6: Customer company name
  sheet.mergeCells("A6:D6");
  sheet.getCell("A6").value = customer.customer;

  // Row 7: Customer address
  sheet.mergeCells("A7:E7");
  sheet.getCell("A7").value = customer.billing_address ?? "";

  // Row 8: Blank spacing

  // Row 9: Financial period
  sheet.getCell("A9").value = "Period";
  sheet.mergeCells("B9:C9");
  sheet.getCell("B9").value =
    `${formatDate(financialYear.start_date)} to ${formatDate(effectiveEndDate)}`;

  // Row heights converted from pixels to points.
  const rowHeights = [21, 37.5, 22.5, 21, 8, 18.75, 18.75, 8, 18.75, 8];
  rowHeights.forEach((height, index) => {
    sheet.getRow(index + 1).height = height;
  });

  // Left alignment and vertical centering for information.
  for (const address of ["A1", "A2", "A3", "A4", "A6", "A7", "A9", "B9"]) {
    sheet.getCell(address).alignment = ALIGN_INFO;
  }

  sheet.getCell("A1").font = { bold: true, size: 12 };
  sheet.getCell("A6").font = { bold: true, size: 12 };
  sheet.getCell("A9").font = { bold: true };
  // (Column widths are set once, by the caller, after the data rows exist.)
}

export function addCompanyHeader(
  sheet: ExcelJS.Worksheet,
  company: LedgerCompanyProfile,
  financialYear: FinancialYear,
  effectiveEndDate: string,
) {
  sheet.mergeCells("A1:H1");

  sheet.getCell("A1").value = company.name || "Company";
  styleTitle(sheet.getCell("A1"));

  const info = [
    ["Business Address", fullBusinessAddress(company)],
    ["Email", company.email ?? ""],
    ["GSTIN", company.gst_number ?? ""],
    ["Financial Year", financialYear.year_label],
    ["Period Start", financialYear.start_date],
    ["Period End", effectiveEndDate],
  ];

  info.forEach(([label, value], index) => {
    const row = index + 2;

    sheet.getCell(`A${row}`).value = label;
    sheet.mergeCells(`B${row}:H${row}`);
    sheet.getCell(`B${row}`).value = value;

    sheet.getCell(`A${row}`).font = { bold: true };
    sheet.getCell(`B${row}`).alignment = ALIGN_INFO;

    sheet.getRow(row).height = index === 0 ? 36 : 24;
  });

  sheet.addRow([]);
}

/** Applies the amount number format and right alignment to data rows (one row lookup per row, not per cell). */
export function formatAmountColumns(sheet: ExcelJS.Worksheet, columns: number[], startRow: number) {
  columns.forEach((column) => {
    sheet.getColumn(column).numFmt = AMOUNT_FORMAT;
  });

  const lastRow = sheet.rowCount;
  for (let rowNumber = startRow; rowNumber <= lastRow; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    for (const column of columns) {
      row.getCell(column).alignment = ALIGN_RIGHT;
    }
  }
}

export async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: XLSX_MIME });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}
