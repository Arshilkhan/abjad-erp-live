import { createFileRoute } from "@tanstack/react-router";
import { InvoiceForm } from "@/features/documents/forms/invoice-form";
import { pageTitle } from "@/lib/branding";
export const Route = createFileRoute("/_authenticated/quotations/new")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "New Quotation") },
      { name: "description", content: "Create a new customer quotation." },
      { property: "og:title", content: pageTitle(matches, "New Quotation") },
      { property: "og:description", content: "Create a new customer quotation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <InvoiceForm documentType="quotation" />,
});
