import { createFileRoute } from "@tanstack/react-router";
import { InvoiceForm } from "@/features/documents/forms/invoice-form";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/invoices/import")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Import Invoice") }] }),
  component: () => <InvoiceForm importMode />,
});
