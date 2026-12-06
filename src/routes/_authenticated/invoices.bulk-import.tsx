import { createFileRoute } from "@tanstack/react-router";
import { BulkInvoiceImportPage } from "@/features/documents/bulk-import/bulk-invoice-import-page";

export const Route = createFileRoute("/_authenticated/invoices/bulk-import")({
  head: () => ({
    meta: [{ title: "Bulk Import Invoices — ABJAD ERP" }],
  }),
  component: BulkInvoiceImportPage,
});
