import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderPage } from "@/features/documents/document-folder-page";

export const Route = createFileRoute("/_authenticated/challans/folder/$company")({
  head: () => ({ meta: [{ title: "Challan Company Folder — ABJAD ERP" }] }),
  component: FolderPage,
});

function FolderPage() {
  const { company } = Route.useParams();
  return <DocumentFolderPage company={company} kind="challan" />;
}
