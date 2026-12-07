import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { TypeaheadInput } from "@/components/common/typeahead-input";
import { Wallet, CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { localDate } from "../payments-utils";
import type { Customer } from "../types";

function formatDateDisplay(value: string) {
  if (!value) return "";

  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function formatDateStorage(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseDate(value: string) {
  if (!value) return undefined;

  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function RecordReceiptDialog({
  open,
  customers,
  onClose,
  onSaved,
}: {
  open: boolean;
  customers: Customer[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [customerId, setCustomerId] = useState("");
  const [customerText, setCustomerText] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(localDate());
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const parsedAmount = Number(amount);

    if (!customerId) {
      toast.error("Select an existing customer.");
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a valid amount greater than zero.");
      return;
    }

    if (!date) {
      toast.error("Select the receipt date.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.rpc("record_customer_payment", {
        p_customer_id: customerId,
        p_amount: parsedAmount,
        p_payment_date: date,
        p_mode: mode,
        p_reference: reference.trim() || undefined,
        p_notes: notes.trim() || undefined,
        p_auto_allocate: false,
      });

      if (error) throw error;

      toast.success("Customer receipt recorded.");
      onSaved();
      onClose();
    } catch (error: any) {
      toast.error(error?.message ?? "Could not record receipt.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Customer Receipt</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label>Customer *</Label>
            <TypeaheadInput
              value={customerText}
              onChange={(value) => {
                setCustomerText(value);
                setCustomerId("");
              }}
              options={customers.map((customer) => ({
                id: customer.id,
                label: customer.customer_name,
                sublabel: [customer.company_name, customer.mobile, customer.gst_number]
                  .filter(Boolean)
                  .join(" • "),
              }))}
              onSelect={(option) => {
                setCustomerId(option.id);
                setCustomerText(option.label);
              }}
              placeholder="Search and select a customer"
            />
            {!customerId && customerText.trim() && (
              <p className="text-xs text-destructive">Select a customer from the suggestions.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Amount *</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="Enter amount"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Receipt Date *</Label>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-between font-normal"
                  >
                    <span>
                      {date ? formatDateDisplay(date) : "Select receipt date"}
                    </span>
                    <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </PopoverTrigger>

                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={parseDate(date)}
                    onSelect={(selectedDate) => {
                      if (selectedDate) {
                        setDate(formatDateStorage(selectedDate));
                      }
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-1.5">
              <Label>Payment Mode</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Reference / Transaction No.</Label>
              <Input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="UTR / Cheque / UPI ref"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional receipt notes"
            />
          </div>

          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex items-center gap-2 font-medium">
              <Wallet className="h-4 w-4" />
              Receipt allocation
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              This receipt will be recorded against the customer only. It will not automatically be
              applied to any invoice. You can allocate it to one or more invoices afterwards.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Record Receipt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
