import { createFileRoute } from "@tanstack/react-router";
import { InvoiceForm } from "@/features/documents/forms/invoice-form";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/proformas/new")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "New Proforma Invoice") },
      { name: "description", content: "Create a new proforma invoice." },
      { property: "og:title", content: pageTitle(matches, "New Proforma Invoice") },
      { property: "og:description", content: "Create a new proforma invoice." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <InvoiceForm documentType="proforma" />,
});
