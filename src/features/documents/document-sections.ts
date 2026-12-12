import type { SalesDocumentKind } from "@/features/documents/api/sales-documents";

/**
 * One entry per document section in the sidebar. Every section uses the same
 * list page (folders / all documents), folder page and table; only these
 * settings differ.
 */
export type DocumentSection =
  "tax_invoice" | "proforma" | "quotation" | "delivery_challan" | "cd_note";

export type DocumentSectionTable = "invoices" | "performa" | "quotation" | "challan" | "cd_notes";

export type DocumentSectionConfig = {
  table: DocumentSectionTable;
  /** Document kinds listed in this section (its rows' invoice_type). */
  kinds: readonly SalesDocumentKind[];
  title: string;
  description: string;
  /** Heading of the number column. */
  numberLabel: string;
  /** Plural used in empty states, e.g. "No quotations here yet." */
  plural: string;
  /** Challans carry no amount. */
  showTotal: boolean;
  /** Credit / debit notes share a section, so their rows show a Type column. */
  showType: boolean;
  basePath: string;
  folderPath: string;
};

export const DOCUMENT_SECTIONS: Record<DocumentSection, DocumentSectionConfig> = {
  tax_invoice: {
    table: "invoices",
    kinds: ["tax_invoice"],
    title: "Invoices",
    description: "Tax invoices, organised into a folder per company.",
    numberLabel: "Invoice #",
    plural: "tax invoices",
    showTotal: true,
    showType: false,
    basePath: "/invoices",
    folderPath: "/invoices/folder",
  },
  proforma: {
    table: "performa",
    kinds: ["proforma"],
    title: "Proforma Invoices",
    description: "Proforma invoices, organised into a folder per company.",
    numberLabel: "Proforma #",
    plural: "proforma invoices",
    showTotal: true,
    showType: false,
    basePath: "/proformas",
    folderPath: "/proformas/folder",
  },
  quotation: {
    table: "quotation",
    kinds: ["quotation"],
    title: "Quotations",
    description: "Quotations, organised into a folder per company.",
    numberLabel: "Quotation #",
    plural: "quotations",
    showTotal: true,
    showType: false,
    basePath: "/quotations",
    folderPath: "/quotations/folder",
  },
  delivery_challan: {
    table: "challan",
    kinds: ["delivery_challan"],
    title: "Delivery Challans",
    description: "Delivery challans, organised into a folder per company.",
    numberLabel: "Challan #",
    plural: "delivery challans",
    showTotal: false,
    showType: false,
    basePath: "/challans",
    folderPath: "/challans/folder",
  },
  cd_note: {
    table: "cd_notes",
    kinds: ["credit_note", "debit_note"],
    title: "Credit / Debit Notes",
    description: "Credit and debit notes, organised into a folder per company.",
    numberLabel: "Note #",
    plural: "credit or debit notes",
    showTotal: true,
    showType: true,
    basePath: "/credit-debit-notes",
    folderPath: "/credit-debit-notes/folder",
  },
};

/** The kind of one row: the section's only kind, or the row's own type for notes. */
export function rowKind(section: DocumentSection, row: { invoice_type?: string | null }) {
  const { kinds } = DOCUMENT_SECTIONS[section];
  const own = kinds.find((k) => k === row.invoice_type);
  return own ?? kinds[0]!;
}

/** Rows whose number, customer, PO, challan or status contain the search text. */
export function matchesDocumentSearch(row: any, search: string): boolean {
  const s = search.trim().toLowerCase();
  if (!s) return true;
  return [
    row.invoice_number,
    row.challan_number,
    row.customer_name_snapshot,
    row.po_number,
    row.status,
    String(row.invoice_type ?? "").replace(/_/g, " "),
  ]
    .filter(Boolean)
    .some((v) => String(v).toLowerCase().includes(s));
}
