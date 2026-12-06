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
import { formatINR, billNo } from "@/lib/format";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { logInvoiceEvent } from "@/features/documents/api/invoice-history";
import type { Allocation } from "../types";

export function ReverseAllocationDialog({
  allocation,
  onClose,
  onSaved,
}: {
  allocation: Allocation;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const reverse = async () => {
    if (!reason.trim()) {
      toast.error("Enter a reason for reversing this allocation.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("payment_allocations")
        .update({
          status: "reversed",
          reversal_reason: reason.trim(),
        })
        .eq("id", allocation.id)
        .eq("status", "active");

      if (error) throw error;

      await logInvoiceEvent(
        allocation.invoice_id,
        "adjustment",
        `Payment allocation of ${formatINR(allocation.allocated_amount)} reversed: ${reason.trim()}`,
        {
          allocation_id: allocation.id,
          payment_id: allocation.payment_id,
          reversal_reason: reason.trim(),
        },
      );

      toast.success("Payment allocation reversed.");
      onSaved();
      onClose();
    } catch (error: any) {
      toast.error(error?.message ?? "Could not reverse allocation.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(value) => !value && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reverse Payment Allocation</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Invoice</span>
              <span className="font-mono">{billNo(allocation.invoices?.invoice_number)}</span>
            </div>
            <div className="mt-1 flex justify-between font-semibold">
              <span>Allocation Amount</span>
              <span>{formatINR(allocation.allocated_amount)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Reason for Reversal *</Label>
            <Textarea
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this allocation is being reversed."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={reverse} disabled={saving || !reason.trim()}>
            <RotateCcw className="mr-1 h-4 w-4" />
            {saving ? "Reversing…" : "Reverse Allocation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
