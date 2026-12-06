import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Mail } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatINR, formatDate } from "@/lib/format";
import { buildPOHtml, printPOHtml } from "@/features/purchases/po-print";
import { sendPoEmail } from "@/lib/po-email.functions";
import { PurchaseOrderSummaryRow } from "./purchase-order-summary-row";

export function ViewPODialog({
  po,
  onClose,
  onSent,
}: {
  po: any;
  onClose: () => void;
  onSent?: () => void;
}) {
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["purchase_order_items", po?.id],
    enabled: !!po?.id,
    queryFn: async () =>
      (
        await supabase
          .from("purchase_order_items")
          .select("*")
          .eq("purchase_order_id", po.id)
          .order("sr_no")
      ).data ?? [],
  });

  const { data: company } = useQuery({
    queryKey: ["company_profile"],
    queryFn: async () =>
      (await supabase.from("company_profile").select("*").limit(1).maybeSingle()).data,
  });

  const { data: vendor } = useQuery({
    queryKey: ["vendor", po?.vendor_id],
    enabled: !!po?.vendor_id,
    queryFn: async () =>
      (await supabase.from("vendors").select("*").eq("id", po.vendor_id).maybeSingle()).data,
  });

  const download = () => {
    if (!printPOHtml(buildPOHtml(po, items, company, vendor))) {
      toast.error("Allow pop-ups to download the purchase order");
    }
  };

  const emailPo = useServerFn(sendPoEmail);

  const [sending, setSending] = useState(false);

  const sendToVendor = async () => {
    const email = vendor?.email;

    if (!email) {
      return toast.error("This vendor has no email address on file");
    }

    setSending(true);

    try {
      const res: any = await emailPo({
        data: {
          poId: po.id,
        },
      });

      if (res?.sent) {
        toast.success(`Purchase order emailed to ${res.email}`);

        onSent?.();
      } else {
        toast.warning(`Could not send the purchase order (${res?.reason ?? "unknown"})`);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Could not send the purchase order");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={!!po}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Purchase Order {po?.po_number}</DialogTitle>
        </DialogHeader>

        {po && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-2 sm:grid-cols-2">
              <PurchaseOrderSummaryRow k="Vendor" v={po.vendor_name_snapshot ?? "—"} />

              <PurchaseOrderSummaryRow k="GST" v={po.vendor_gst_snapshot ?? "—"} />

              <PurchaseOrderSummaryRow k="PO Date" v={formatDate(po.po_date)} />

              <PurchaseOrderSummaryRow
                k="Expected"
                v={po.expected_date ? formatDate(po.expected_date) : "—"}
              />

              <PurchaseOrderSummaryRow k="Status" v={String(po.status)} />

              <PurchaseOrderSummaryRow k="Tax type" v={po.is_igst ? "IGST" : "CGST + SGST"} />
            </div>

            {po.vendor_address_snapshot && (
              <p className="text-xs text-muted-foreground">{po.vendor_address_snapshot}</p>
            )}

            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>HSN</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead className="text-right">Tax %</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {isLoading && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                        Loading…
                      </TableCell>
                    </TableRow>
                  )}

                  {!isLoading && items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                        No line items.
                      </TableCell>
                    </TableRow>
                  )}

                  {items.map((it: any) => (
                    <TableRow key={it.id}>
                      <TableCell>{it.sr_no}</TableCell>

                      <TableCell>{it.description}</TableCell>

                      <TableCell className="text-xs">{it.hsn_code ?? "—"}</TableCell>

                      <TableCell className="text-right tabular-nums">
                        {Number(it.quantity)} {it.uom ?? ""}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {formatINR(it.unit_rate)}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {Number(it.tax_pct)}%
                      </TableCell>

                      <TableCell className="text-right tabular-nums font-medium">
                        {formatINR(it.total_amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="ml-auto w-full max-w-xs space-y-1">
              <PurchaseOrderSummaryRow k="Net value" v={formatINR(po.net_value)} />

              <PurchaseOrderSummaryRow k="Sub total" v={formatINR(po.sub_total)} />

              {po.is_igst ? (
                <PurchaseOrderSummaryRow k="IGST" v={formatINR(po.igst_amount)} />
              ) : (
                <>
                  <PurchaseOrderSummaryRow k="CGST" v={formatINR(po.cgst_amount)} />

                  <PurchaseOrderSummaryRow k="SGST" v={formatINR(po.sgst_amount)} />
                </>
              )}

              <PurchaseOrderSummaryRow k="Grand total" v={formatINR(po.grand_total)} strong />
            </div>

            {po.notes && <p className="text-xs text-muted-foreground">Notes: {po.notes}</p>}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>

          <Button variant="outline" onClick={download}>
            <Download className="mr-1 h-4 w-4" />
            Download PDF
          </Button>

          <Button
            onClick={sendToVendor}
            disabled={!vendor?.email || sending}
            title={vendor?.email ? `Send to ${vendor.email}` : "No vendor email on file"}
          >
            <Mail className="mr-1 h-4 w-4" />
            {sending ? "Sending…" : "Send to Vendor"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
