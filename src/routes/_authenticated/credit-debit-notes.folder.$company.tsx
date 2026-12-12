import { createFileRoute } from "@tanstack/react-router";
import { DocumentFolderPage } from "@/features/documents/document-folder-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/credit-debit-notes/folder/$company")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Credit / Debit Note Folder") }] }),
  component: FolderPage,
});

function FolderPage() {
  const { company } = Route.useParams();
  return <DocumentFolderPage company={company} section="cd_note" />;
}
