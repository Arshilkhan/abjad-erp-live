import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatINR, billNo } from "@/lib/format";
import { toast } from "sonner";
import { logInvoiceEvent } from "@/features/documents/api/invoice-history";
import {
  getCustomerName,
  getInvoiceDue,
  getUnallocatedAmount,
} from "../payments-utils";
import type { Allocation, Invoice, Payment } from "../types";

export function AllocatePaymentDialog({
  payment,
  invoices,
  allocations,
  onClose,
  onSaved,
}: {
  payment: Payment;
  invoices: Invoice[];
  allocations: Allocation[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const remaining = getUnallocatedAmount(payment, allocations);

  const customerInvoices = invoices.filter(
    (invoice) => invoice.customer_id === payment.customer_id && getInvoiceDue(invoice) > 0,
  );

  const selectedInvoice = customerInvoices.find((invoice) => invoice.id === invoiceId);

  const invoiceDue = selectedInvoice ? getInvoiceDue(selectedInvoice) : 0;
  const maximum = Math.min(remaining, invoiceDue);

  const selectInvoice = (id: string) => {
    setInvoiceId(id);
    const invoice = customerInvoices.find((item) => item.id === id);

    if (invoice) {
      setAmount(Math.min(remaining, getInvoiceDue(invoice)).toFixed(2));
    } else {
      setAmount("");
    }
  };

  const save = async () => {
    const parsedAmount = Number(amount);

    if (!invoiceId || !selectedInvoice) {
      toast.error("Select an invoice.");
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a valid allocation amount.");
      return;
    }

    if (parsedAmount > remaining + 0.001) {
      toast.error(
        `Allocation cannot exceed the unallocated receipt balance (${formatINR(remaining)}).`,
      );
      return;
    }

    if (parsedAmount > invoiceDue + 0.001) {
      toast.error(
        `Allocation cannot exceed the invoice outstanding amount (${formatINR(invoiceDue)}).`,
      );
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.from("payment_allocations").insert({
        payment_id: payment.id,
        invoice_id: invoiceId,
        allocated_amount: parsedAmount,
      });

      if (error) throw error;

      await logInvoiceEvent(
        invoiceId,
        "payment_received",
        `Receipt allocation of ${formatINR(parsedAmount)} from receipt ${payment.id}`,
        {
          payment_id: payment.id,
          allocated_amount: parsedAmount,
          payment_mode: payment.mode,
          reference: payment.reference,
        },
      );

      toast.success("Payment allocated to invoice.");
      onSaved();
      onClose();
    } catch (error: any) {
      toast.error(error?.message ?? "Could not allocate payment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(value) => !value && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Allocate Customer Receipt</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Customer</span>
              <span className="text-right font-medium">{getCustomerName(payment.customers)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted-foreground">Receipt Amount</span>
              <span className="tabular-nums">{formatINR(payment.amount)}</span>
            </div>
            <div className="mt-1 flex justify-between font-semibold">
              <span>Available to Allocate</span>
              <span className="tabular-nums">{formatINR(remaining)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Tax Invoice *</Label>
            <Select value={invoiceId} onValueChange={selectInvoice}>
              <SelectTrigger>
                <SelectValue placeholder="Select an outstanding invoice" />
              </SelectTrigger>
              <SelectContent>
                {customerInvoices.map((invoice) => (
                  <SelectItem key={invoice.id} value={invoice.id}>
                    {billNo(invoice.invoice_number)} — {formatINR(getInvoiceDue(invoice))} due
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {customerInvoices.length === 0 && (
              <p className="text-xs text-muted-foreground">
                This customer has no outstanding tax invoices.
              </p>
            )}
          </div>

          {selectedInvoice && (
            <div className="rounded-md border p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invoice Total</span>
                <span>{formatINR(selectedInvoice.grand_total)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-muted-foreground">Already Allocated</span>
                <span>{formatINR(selectedInvoice.amount_paid)}</span>
              </div>
              <div className="mt-1 flex justify-between font-semibold">
                <span>Outstanding</span>
                <span>{formatINR(invoiceDue)}</span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>Maximum allocation</span>
                <span>{formatINR(maximum)}</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Allocation Amount *</Label>
            <Input
              type="number"
              min="0.01"
              max={maximum}
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter allocation amount"
              disabled={!selectedInvoice}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !selectedInvoice || maximum <= 0}>
            {saving ? "Allocating…" : "Allocate Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
