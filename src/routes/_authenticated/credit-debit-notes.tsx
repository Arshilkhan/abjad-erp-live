import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { DocumentFolderView } from "@/features/documents/tables/document-folder-view";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/credit-debit-notes")({
  head: ({ matches }) => ({
    meta: [{ title: pageTitle(matches, "Credit / Debit Notes") }],
  }),
  component: CreditDebitNotesLayout,
});

function CreditDebitNotesLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  if (path !== "/credit-debit-notes") return <Outlet />;
  return <DocumentFolderView section="cd_note" />;
}
