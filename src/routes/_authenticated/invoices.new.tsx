import { createFileRoute } from "@tanstack/react-router";
import { InvoiceForm } from "@/features/documents/forms/invoice-form";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/invoices/new")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "New Tax Invoice") },
      { name: "description", content: "Create a new GST tax invoice." },
      { property: "og:title", content: pageTitle(matches, "New Tax Invoice") },
      { property: "og:description", content: "Create a new GST tax invoice." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <InvoiceForm />,
});
