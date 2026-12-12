import { createFileRoute } from "@tanstack/react-router";
import { InvoiceForm } from "@/features/documents/forms/invoice-form";
import {
  isSalesDocumentKind,
  type SalesDocumentKind,
} from "@/features/documents/api/sales-documents";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/invoices/$id/edit")({
  validateSearch: (search: Record<string, unknown>): { kind?: SalesDocumentKind } => {
    const k = typeof search.kind === "string" ? search.kind : "";
    return isSalesDocumentKind(k) ? { kind: k } : {};
  },
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Edit Invoice") }] }),
  component: EditPage,
});

function EditPage() {
  const { id } = Route.useParams();
  const { kind } = Route.useSearch();
  return <InvoiceForm key={`${kind}-${id}`} editId={id} documentType={kind ?? "tax_invoice"} />;
}
