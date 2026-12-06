import { Link } from "@tanstack/react-router";
import { ArrowLeft, Ban, Copy, Pencil, Printer, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CancelInvoiceDialog } from "@/features/documents/components/cancel-invoice-dialog";
import { billNo } from "@/lib/format";
import type { SalesDocumentKind } from "@/features/documents/api/sales-documents";

type Props = {
  id: string;
  kind: SalesDocumentKind;
  invoice: any;
  isTax: boolean;
  isCancelled: boolean;
  downloading: boolean;
  canPerform: (kind: SalesDocumentKind, action: "duplicate" | "cancel" | "download_pdf") => boolean;
  onBack: () => void;
  onMarkSent: () => void;
  onDuplicate: () => void;
  onCancel: () => void;
  onDownloadPdf: () => void;
  onCancelled: () => void;
};

export function InvoiceActionsBar({
  id,
  kind,
  invoice,
  isTax,
  isCancelled,
  downloading,
  canPerform,
  onBack,
  onMarkSent,
  onDuplicate,
  onCancel,
  onDownloadPdf,
  onCancelled,
}: Props) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-1 h-4 w-4" /> Back
      </Button>
      <div className="flex flex-wrap gap-2">
        {isCancelled && (
          <Badge
            variant="outline"
            className="border-destructive bg-destructive/10 text-destructive uppercase"
          >
            Cancelled
          </Badge>
        )}
        {isTax && invoice.is_imported && (
          <Badge variant="outline" className="uppercase">
            Imported
          </Badge>
        )}
        {invoice.status === "draft" && !isCancelled && (
          <Button variant="outline" size="sm" onClick={onMarkSent}>
            <Send className="mr-1 h-4 w-4" /> Mark Sent
          </Button>
        )}
        {!isCancelled && (
          <Button variant="outline" size="sm" asChild>
            <Link to="/invoices/$id/edit" params={{ id }} search={{ kind }}>
              <Pencil className="mr-1 h-4 w-4" /> Edit
            </Link>
          </Button>
        )}
        {canPerform(kind, "duplicate") && (
          <Button variant="outline" size="sm" onClick={onDuplicate}>
            <Copy className="mr-1 h-4 w-4" /> Duplicate
          </Button>
        )}
        {!isCancelled && !isTax && canPerform(kind, "cancel") && (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={onCancel}
          >
            <Ban className="mr-1 h-4 w-4" /> Cancel
          </Button>
        )}
        {!isCancelled && isTax && canPerform(kind, "cancel") && (
          <CancelInvoiceDialog
            invoiceId={id}
            invoiceNumber={billNo(invoice.invoice_number)}
            onCancelled={onCancelled}
            trigger={
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
              >
                <Ban className="mr-1 h-4 w-4" /> Cancel Invoice
              </Button>
            }
          />
        )}
        {canPerform(kind, "download_pdf") && (
          <Button size="sm" onClick={onDownloadPdf} disabled={downloading}>
            <Printer className="mr-1 h-4 w-4" /> {downloading ? "Preparing…" : "Download PDF"}
          </Button>
        )}
      </div>
    </div>
  );
}
