import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderView } from "@/features/documents/tables/document-folder-view";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/challans/")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "Delivery Challans") },
      {
        name: "description",
        content: "Every delivery challan issued to customers, filed in one place.",
      },
      { property: "og:title", content: pageTitle(matches, "Delivery Challans") },
      {
        property: "og:description",
        content: "Every delivery challan issued to customers, filed in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChallansPage,
});

function ChallansPage() {
  return (
    <DocumentFolderView
      title="Delivery Challans"
      description="Delivery challans are filed here and are not given a bill number."
      table="challan"
      kind="delivery_challan"
      storageKey="erp-challans-view"
      folderBasePath="/challans/folder"
      createPath="/challans/new"
    />
  );
}
