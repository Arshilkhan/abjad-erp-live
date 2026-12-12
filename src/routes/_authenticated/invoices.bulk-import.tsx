import { createFileRoute } from "@tanstack/react-router";
import { BulkInvoiceImportPage } from "@/features/documents/bulk-import/bulk-invoice-import-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/invoices/bulk-import")({
  head: ({ matches }) => ({
    meta: [{ title: pageTitle(matches, "Bulk Import Invoices") }],
  }),
  component: BulkInvoiceImportPage,
});
