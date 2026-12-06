
import { useRouter } from "@tanstack/react-router";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PackageX, History as HistoryIcon } from "lucide-react";
import {
  salesDocumentConfig,
  type SalesDocumentKind,
} from "@/features/documents/api/sales-documents";
import { useInvoiceDetail } from "@/hooks/use-invoice-detail";
import { InvoiceActionsBar } from "@/components/invoices/invoice-actions-bar";
import { PrintableChallan } from "@/components/invoices/printable-challan";
import { PrintableInvoice } from "@/components/invoices/printable-invoice";
import { InvoiceHistoryTab } from "./invoice-history-tab";
import { RejectedItemsPanel } from "./rejected-items-panel";
import { useAuth } from "@/features/auth/auth-context";

interface InvoiceDetailPageProps {
  id: string;
  kind: SalesDocumentKind;
}

export function InvoiceDetailPage({ id, kind }: InvoiceDetailPageProps) {
  const cfg = salesDocumentConfig(kind);
  const isTax = kind === "tax_invoice";
  const router = useRouter();
  const { canPerform } = useAuth();
  const detail = useInvoiceDetail(id, kind);

  const {
    data,
    isLoading,
    invoice,
    items,
    typeLabel,
    isCancelled,
    downloading,
    downloadPdf,
    duplicate,
    markSent,
    cancelOther,
    invalidateInvoice,
  } = detail;

  if (isLoading) {
    return <div className="text-muted-foreground">Loading…</div>;
  }

  if (!data?.invoice || !invoice) {
    return <div className="text-muted-foreground">Invoice not found.</div>;
  }

  const { company, customerBankAccount } = data;

  return (
    <>
      <InvoiceActionsBar
        id={id}
        kind={kind}
        invoice={invoice}
        isTax={isTax}
        isCancelled={isCancelled}
        downloading={downloading}
        canPerform={canPerform}
        onBack={() => router.history.back()}
        onMarkSent={markSent}
        onDuplicate={duplicate}
        onCancel={cancelOther}
        onDownloadPdf={downloadPdf}
        onCancelled={invalidateInvoice}
      />

      <Tabs defaultValue="invoice" className="print:contents">
        <TabsList className="print:hidden">
          <TabsTrigger value="invoice">
            {isTax ? "Invoice" : cfg.label}
          </TabsTrigger>

          {isTax && (
            <TabsTrigger value="rejected">
              <PackageX className="mr-1 h-3.5 w-3.5" />
              Rejected Items
            </TabsTrigger>
          )}

          {isTax && (
            <TabsTrigger value="history">
              <HistoryIcon className="mr-1 h-3.5 w-3.5" />
              History
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="invoice" className="print:block">
          <div
            className={`print-page relative mx-auto bg-white text-black shadow-sm print:shadow-none ${
              isCancelled ? "cancelled-invoice" : ""
            }`}
            style={{ maxWidth: "210mm", padding: "10mm" }}
          >
            {isCancelled && (
              <div className="cancelled-watermark pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                <span
                  className="select-none text-[140px] font-extrabold uppercase tracking-widest opacity-20"
                  style={{
                    color: "#dc2626",
                    transform: "rotate(-25deg)",
                    border: "8px solid #dc2626",
                    padding: "0 24px",
                  }}
                >
                  Cancelled
                </span>
              </div>
            )}

            {kind === "delivery_challan" ? (
              <PrintableChallan
                invoice={invoice}
                items={items}
                company={company}
              />
            ) : (
              <PrintableInvoice
                invoice={invoice}
                items={items}
                company={company}
                customerBankAccount={customerBankAccount}
                typeLabel={typeLabel}
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="rejected" className="print:hidden">
          <RejectedItemsPanel
            invoiceId={id}
            items={items}
            invoice={invoice}
            disabled={isCancelled}
          />
        </TabsContent>

        <TabsContent value="history" className="print:hidden">
          <InvoiceHistoryTab invoiceId={id} />
        </TabsContent>
      </Tabs>

      <style>{`
        @media print {
          @page { size: A4; margin: 8mm; }
          body { background: white !important; }
          .print-page {
            box-shadow: none !important;
            max-width: 100% !important;
            padding: 0 !important;
          }
          [role="tablist"] { display: none !important; }
        }
      `}</style>
    </>
  );
}
