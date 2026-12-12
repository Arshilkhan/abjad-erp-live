import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { DocumentFolderView } from "@/features/documents/tables/document-folder-view";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/invoices")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Invoices") }] }),
  component: InvoicesLayout,
});

function InvoicesLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  if (path !== "/invoices") return <Outlet />;
  return <DocumentFolderView section="tax_invoice" />;
}
