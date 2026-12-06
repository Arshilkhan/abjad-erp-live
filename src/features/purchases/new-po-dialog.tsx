import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail } from "lucide-react";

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
import type { TypeaheadOption } from "@/components/common/typeahead-input";
import { sendPoEmail } from "@/lib/po-email.functions";
import { useQueryClient } from "@tanstack/react-query";
import { savePurchaseOrder } from "./api";
import { usePOForm } from "@/hooks/use-po-form";
import { POVendorSection } from "./po-vendor-section";
import { POLinesTable } from "./po-lines-table";
import { POTotalsSection } from "./po-totals-section";

export function NewPODialog({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-select"],
    queryFn: async () =>
      (await supabase.from("vendors").select("*").order("vendor_name")).data ?? [],
  });
  const { data: products = [] } = useQuery({
    queryKey: ["products-po-select"],
    queryFn: async () =>
      (await supabase.from("products").select("*").order("product_name")).data ?? [],
  });

  const productOptions: TypeaheadOption[] = products.map((product: any) => ({
    id: product.id,
    label: product.product_name ?? "",
    sublabel: product.hsn_code ?? undefined,
  }));

  const form = usePOForm(vendors, products);
  const emailPo = useServerFn(sendPoEmail);

  const save = (send = false) =>
    savePurchaseOrder({
      poNumber: form.poNumber,
      poDate: form.poDate,
      expected: form.expected,
      vendorId: form.vendorId,
      vendor: form.vendor,
      vendors,
      isIgst: form.isIgst,
      notes: form.notes,
      lines: form.lines,
      netValue: form.netValue,
      sgst: form.sgst,
      cgst: form.cgst,
      igst: form.igst,
      roundOff: form.roundOff,
      rounded: form.rounded,
      send,
      saving: form.saving,
      emailPo,
      invalidateVendors: () => {
        queryClient.invalidateQueries({ queryKey: ["vendors"] });
        queryClient.invalidateQueries({ queryKey: ["vendors-select"] });
      },
      setSaving: form.setSaving,
      resetForm: form.resetForm,
      onSaved,
      onClose,
    });

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>New Purchase Order</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 [&>div]:min-w-0">
          <div>
            <Label>PO Number *</Label>
            <Input
              value={form.poNumber}
              onChange={(event) => form.setPoNumber(event.target.value)}
              placeholder="PO-2026-001"
            />
          </div>
          <div>
            <Label>PO Date</Label>
            <Input
              type="date"
              value={form.poDate}
              onChange={(event) => form.setPoDate(event.target.value)}
            />
          </div>
          <div>
            <Label>Expected</Label>
            <Input
              type="date"
              value={form.expected}
              onChange={(event) => form.setExpected(event.target.value)}
            />
          </div>
          <div>
            <Label>Tax Type</Label>
            <Select
              value={form.isIgst ? "igst" : "sgst"}
              onValueChange={(value) => form.setIsIgst(value === "igst")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sgst">SGST + CGST (intra-state)</SelectItem>
                <SelectItem value="igst">IGST (inter-state)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <POVendorSection
          vendor={form.vendor}
          vendors={vendors}
          isNewVendor={form.isNewVendor}
          setVendorId={form.setVendorId}
          setVendorValue={form.setVendorValue}
          pickVendor={form.pickVendor}
        />

        <POLinesTable
          lines={form.lines}
          productOptions={productOptions}
          addLine={form.addLine}
          removeLine={form.removeLine}
          setLine={form.setLine}
          changeProductName={form.changeProductName}
          selectProduct={form.selectProduct}
        />

        <POTotalsSection
          notes={form.notes}
          setNotes={form.setNotes}
          isIgst={form.isIgst}
          netValue={form.netValue}
          sgst={form.sgst}
          cgst={form.cgst}
          igst={form.igst}
          roundOff={form.roundOff}
          rounded={form.rounded}
        />

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={form.saving}>
            Cancel
          </Button>
          <Button variant="outline" onClick={() => save(false)} disabled={form.saving}>
            {form.saving ? "Saving…" : "Save as Draft"}
          </Button>
          <Button onClick={() => save(true)} disabled={form.saving}>
            <Mail className="mr-1 h-4 w-4" />
            {form.saving ? "Saving…" : "Save & Send"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
