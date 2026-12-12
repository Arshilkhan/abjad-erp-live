import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderView } from "@/features/documents/tables/document-folder-view";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/proformas/")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "Proforma Invoices") },
      { name: "description", content: "Create and manage customer proforma invoices." },
      { property: "og:title", content: pageTitle(matches, "Proforma Invoices") },
      { property: "og:description", content: "Create and manage customer proforma invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProformasPage,
});

function ProformasPage() {
  return (
    <DocumentFolderView
      title="Proforma Invoices"
      description="Proforma invoices are stored separately from tax invoices."
      table="performa"
      kind="proforma"
      storageKey="erp-proformas-view"
      folderBasePath="/proformas/folder"
      createPath="/proformas/new"
    />
  );
}
