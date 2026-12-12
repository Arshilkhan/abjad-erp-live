import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderPage } from "@/features/documents/document-folder-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/proformas/folder/$company")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Proforma Company Folder") }] }),
  component: FolderPage,
});

function FolderPage() {
  const { company } = Route.useParams();
  return <DocumentFolderPage company={company} section="proforma" />;
}
