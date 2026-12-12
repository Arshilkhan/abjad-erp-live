import { createFileRoute } from "@tanstack/react-router";
import { InvoiceForm } from "@/features/documents/forms/invoice-form";
import { pageTitle } from "@/lib/branding";
export const Route = createFileRoute("/_authenticated/challans/new")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "New Delivery Challan") },
      { name: "description", content: "Create a new delivery challan." },
      { property: "og:title", content: pageTitle(matches, "New Delivery Challan") },
      { property: "og:description", content: "Create a new delivery challan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <InvoiceForm documentType="delivery_challan" />,
});
