import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderPage } from "@/features/documents/document-folder-page";

export const Route = createFileRoute("/_authenticated/proformas/folder/$company")({
  head: () => ({ meta: [{ title: "Proforma Company Folder — ABJAD ERP" }] }),
  component: FolderPage,
});

function FolderPage() {
  const { company } = Route.useParams();
  return <DocumentFolderPage company={company} kind="proforma" />;
}
