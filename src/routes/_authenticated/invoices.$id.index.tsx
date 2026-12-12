import { createFileRoute } from "@tanstack/react-router";
import {
  isSalesDocumentKind,
  type SalesDocumentKind,
} from "@/features/documents/api/sales-documents";
import { InvoiceDetailPage } from "@/features/documents/invoice-detail/invoice-detail-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/invoices/$id/")({
  validateSearch: (search: Record<string, unknown>): { kind?: SalesDocumentKind } => {
    const k = typeof search.kind === "string" ? search.kind : "";
    return isSalesDocumentKind(k) ? { kind: k } : {};
  },
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Document") }] }),
  component: InvoiceDetailRoute,
});

function InvoiceDetailRoute() {
  const { id } = Route.useParams();
  const kind: SalesDocumentKind = Route.useSearch().kind ?? "tax_invoice";

  return <InvoiceDetailPage id={id} kind={kind} />;
}
