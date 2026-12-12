import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderView } from "@/features/documents/tables/document-folder-view";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/quotations/")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "Quotations") },
      {
        name: "description",
        content: "All customer quotations and proforma documents in one place.",
      },
      { property: "og:title", content: pageTitle(matches, "Quotations") },
      {
        property: "og:description",
        content: "All customer quotations and proforma documents in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuotationsPage,
});

function QuotationsPage() {
  return (
    <DocumentFolderView
      title="Quotations"
      description="Quotations are stored separately from invoices."
      table="quotation"
      kind="quotation"
      storageKey="erp-quotations-view"
      folderBasePath="/quotations/folder"
      createPath="/quotations/new"
    />
  );
}
