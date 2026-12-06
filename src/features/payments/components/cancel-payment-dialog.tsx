import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatINR } from "@/lib/format";
import { toast } from "sonner";
import { logInvoiceEvent } from "@/features/documents/api/invoice-history";
import { getCustomerName } from "../payments-utils";
import type { Allocation, Payment } from "../types";

export function CancelPaymentDialog({
  payment,
  allocations,
  onClose,
  onSaved,
}: {
  payment: Payment;
  allocations: Allocation[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const activeAllocations = allocations.filter(
    (allocation) => allocation.payment_id === payment.id && allocation.status === "active",
  );

  const cancel = async () => {
    if (!reason.trim()) {
      toast.error("Enter a reason for cancelling this receipt.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("payments")
        .update({
          status: "cancelled",
          cancellation_reason: reason.trim(),
        })
        .eq("id", payment.id)
        .eq("status", "received");

      if (error) throw error;

      for (const allocation of activeAllocations) {
        await logInvoiceEvent(
          allocation.invoice_id,
          "adjustment",
          `Receipt ${payment.id} cancelled. Its allocation of ${formatINR(allocation.allocated_amount)} is no longer counted: ${reason.trim()}`,
          {
            payment_id: payment.id,
            allocation_id: allocation.id,
            cancellation_reason: reason.trim(),
          },
        );
      }

      toast.success("Receipt cancelled. Its allocations are no longer counted as paid.");
      onSaved();
      onClose();
    } catch (error: any) {
      toast.error(error?.message ?? "Could not cancel receipt.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(value) => !value && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel Customer Receipt</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Customer</span>
              <span>{getCustomerName(payment.customers)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted-foreground">Receipt Amount</span>
              <span className="font-semibold">{formatINR(payment.amount)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted-foreground">Active Allocations</span>
              <span>{activeAllocations.length}</span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            Cancelling this receipt will cause its allocations to stop contributing to invoice paid
            amounts. The receipt and allocation records will remain in the system for audit
            purposes.
          </p>

          <div className="space-y-1.5">
            <Label>Cancellation Reason *</Label>
            <Textarea
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this receipt is being cancelled."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Keep Receipt
          </Button>
          <Button variant="destructive" onClick={cancel} disabled={saving || !reason.trim()}>
            {saving ? "Cancelling…" : "Confirm Cancellation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
