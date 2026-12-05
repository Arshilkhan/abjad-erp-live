import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Mail } from "lucide-react";
import { toast } from "sonner";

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
import { TypeaheadInput, type TypeaheadOption } from "@/components/typeahead-input";
import { formatINR } from "@/lib/format";
import { sendPoEmail } from "@/lib/po-email.functions";
import { PurchaseOrderSummaryRow } from "./purchase-order-summary-row";

type POLine = {
  product_id: string | null;
  product_name: string;
  description: string;
  hsn: string;
  qty: number;
  rate: number;
  tax_pct: number;
};

const emptyLine = (): POLine => ({
  product_id: null,
  product_name: "",
  description: "",
  hsn: "",
  qty: 1,
  rate: 0,
  tax_pct: 18,
});

export function NewPODialog({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();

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

  const productOptions: TypeaheadOption[] = products.map((p: any) => ({
    id: p.id,
    label: p.product_name ?? "",
    sublabel: p.hsn_code ?? undefined,
  }));

  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState(new Date().toISOString().slice(0, 10));
  const [expected, setExpected] = useState("");
  const [vendorId, setVendorId] = useState<string>("");
  const [vendor, setVendor] = useState<any>({});
  const setV = (k: string, v: any) =>
    setVendor((f: any) => ({
      ...f,
      [k]: v,
    }));

  const [isIgst, setIsIgst] = useState(false);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<POLine[]>([emptyLine()]);
  const [saving, setSaving] = useState(false);

  const emailPo = useServerFn(sendPoEmail);

  const isNewVendor = !vendorId && !!(vendor.vendor_name ?? "").trim();

  const pickVendor = (id: string) => {
    const v = vendors.find((x: any) => x.id === id);

    if (!v) return;

    setVendorId(v.id);
    setVendor({ ...v });
  };

  const addLine = () => setLines((l) => [...l, emptyLine()]);

  const rmLine = (i: number) => setLines((l) => l.filter((_, idx) => idx !== i));

  const setLine = (i: number, k: keyof POLine, v: any) =>
    setLines((l) => l.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)));

  const netValue = lines.reduce((a, l) => a + Number(l.qty) * Number(l.rate), 0);

  const totalTax = lines.reduce(
    (a, l) => a + (Number(l.qty) * Number(l.rate) * Number(l.tax_pct)) / 100,
    0,
  );

  const sgst = isIgst ? 0 : totalTax / 2;
  const cgst = isIgst ? 0 : totalTax / 2;
  const igst = isIgst ? totalTax : 0;

  const rawTotal = netValue + totalTax;
  const rounded = Math.round(rawTotal);
  const roundOff = rounded - rawTotal;

  const save = async (send = false) => {
    if (saving) return;

    if (!poNumber.trim()) {
      return toast.error("PO number required");
    }

    const name = (vendor.vendor_name ?? "").trim();

    if (!name) {
      return toast.error("Vendor name is required");
    }

    if (lines.some((l) => !l.product_name.trim() && !l.description.trim())) {
      return toast.error("Every line needs a product name");
    }

    setSaving(true);

    try {
      let vId = vendorId;

      if (!vId) {
        const existing = vendors.find(
          (v: any) => (v.vendor_name ?? "").toLowerCase() === name.toLowerCase(),
        );

        if (existing) {
          vId = existing.id;
        } else {
          const { data: newVendor, error: vErr } = await supabase
            .from("vendors")
            .insert({
              vendor_name: name,
              company_name: vendor.company_name || null,
              contact_person: vendor.contact_person || null,
              mobile: vendor.mobile || null,
              email: vendor.email || null,
              gst_number: vendor.gst_number || null,
              pan_number: vendor.pan_number || null,
              address: vendor.address || null,
              state: vendor.state || null,
              state_code: vendor.state_code || null,
              payment_terms: vendor.payment_terms || null,
            })
            .select("id")
            .single();

          if (vErr || !newVendor) {
            toast.error(vErr?.message ?? "Could not create vendor");
            return;
          }

          vId = newVendor.id;

          qc.invalidateQueries({
            queryKey: ["vendors"],
          });

          qc.invalidateQueries({
            queryKey: ["vendors-select"],
          });

          toast.success(`Vendor "${name}" added`);
        }
      }

      const { data: po, error } = await supabase
        .from("purchase_orders")
        .insert({
          po_number: poNumber.trim(),
          po_date: poDate,
          expected_date: expected || null,
          vendor_id: vId,
          vendor_name_snapshot: name,
          vendor_gst_snapshot: vendor.gst_number || null,
          vendor_address_snapshot: vendor.address || null,
          is_igst: isIgst,
          net_value: netValue,
          sub_total: netValue,
          sgst_amount: sgst,
          cgst_amount: cgst,
          igst_amount: igst,
          round_off: roundOff,
          grand_total: rounded,
          notes: notes || null,
          status: send ? "sent" : "draft",
        })
        .select("*")
        .single();

      if (error || !po) {
        toast.error(
          error?.message?.includes("duplicate key")
            ? `PO number "${poNumber}" already exists`
            : (error?.message ?? "Could not create purchase order"),
        );
        return;
      }

      const items = lines.map((l, i) => ({
        purchase_order_id: po.id,
        sr_no: i + 1,
        product_id: l.product_id,
        description: [l.product_name.trim(), l.description.trim()].filter(Boolean).join(" — "),
        hsn_code: l.hsn || null,
        quantity: Number(l.qty) || 0,
        unit_rate: Number(l.rate) || 0,
        tax_pct: Number(l.tax_pct) || 0,
        tax_amount: (Number(l.qty) * Number(l.rate) * Number(l.tax_pct)) / 100,
        total_amount: Number(l.qty) * Number(l.rate) * (1 + Number(l.tax_pct) / 100),
      }));

      const { error: iErr } = await supabase.from("purchase_order_items").insert(items);

      if (iErr) {
        toast.error(iErr.message);
        return;
      }

      if (send) {
        await supabase.from("company_profile").select("*").limit(1).maybeSingle();

        if (vendor.email) {
          try {
            const res: any = await emailPo({
              data: { poId: po.id },
            });

            if (res?.sent) {
              toast.success(`PO emailed to ${res.email}`);
            } else {
              toast.warning(`PO saved, but the email was not sent (${res?.reason ?? "unknown"})`);
            }
          } catch (e: any) {
            toast.error(
              `PO saved, but the email could not be sent: ${e?.message ?? "unknown error"}`,
            );
          }
        } else {
          toast.warning("PO saved and marked sent, but this vendor has no email on file");
        }
      } else {
        toast.success("Purchase order saved as draft");
      }

      setPoNumber("");
      setNotes("");
      setVendorId("");
      setVendor({});
      setLines([emptyLine()]);

      onSaved();
      onClose();
    } catch (e: any) {
      console.error("PO save failed", e);

      toast.error(e?.message ?? "Something went wrong while saving");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>New Purchase Order</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 [&>div]:min-w-0">
          <div>
            <Label>PO Number *</Label>
            <Input
              value={poNumber}
              onChange={(e) => setPoNumber(e.target.value)}
              placeholder="PO-2026-001"
            />
          </div>

          <div>
            <Label>PO Date</Label>
            <Input type="date" value={poDate} onChange={(e) => setPoDate(e.target.value)} />
          </div>

          <div>
            <Label>Expected</Label>
            <Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
          </div>

          <div>
            <Label>Tax Type</Label>

            <Select value={isIgst ? "igst" : "sgst"} onValueChange={(v) => setIsIgst(v === "igst")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="sgst">SGST + CGST (intra-state)</SelectItem>

                <SelectItem value="igst">IGST (inter-state)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-2">
            <Label>Vendor Name *</Label>

            <TypeaheadInput
              value={vendor.vendor_name ?? ""}
              onChange={(v: string) => {
                setVendorId("");
                setV("vendor_name", v);
              }}
              onSelect={(o: TypeaheadOption) => pickVendor(o.id)}
              options={vendors.map((v: any) => ({
                id: v.id,
                label: v.vendor_name,
                sublabel: v.company_name ?? v.gst_number ?? undefined,
              }))}
              placeholder="Type to search or add new vendor"
            />

            {isNewVendor && (
              <p className="mt-1 text-xs text-muted-foreground">
                New vendor — will be saved for reuse.
              </p>
            )}
          </div>

          <div className="col-span-2">
            <Label>Company Name</Label>
            <Input
              value={vendor.company_name ?? ""}
              onChange={(e) => setV("company_name", e.target.value)}
            />
          </div>

          <div>
            <Label>Contact Person</Label>
            <Input
              value={vendor.contact_person ?? ""}
              onChange={(e) => setV("contact_person", e.target.value)}
            />
          </div>

          <div>
            <Label>Mobile</Label>
            <Input value={vendor.mobile ?? ""} onChange={(e) => setV("mobile", e.target.value)} />
          </div>

          <div>
            <Label>Email</Label>
            <Input value={vendor.email ?? ""} onChange={(e) => setV("email", e.target.value)} />
          </div>

          <div>
            <Label>GSTIN</Label>
            <Input
              value={vendor.gst_number ?? ""}
              onChange={(e) => setV("gst_number", e.target.value)}
            />
          </div>

          <div>
            <Label>PAN</Label>
            <Input
              value={vendor.pan_number ?? ""}
              onChange={(e) => setV("pan_number", e.target.value)}
            />
          </div>

          <div>
            <Label>State</Label>
            <Input value={vendor.state ?? ""} onChange={(e) => setV("state", e.target.value)} />
          </div>

          <div>
            <Label>State Code</Label>
            <Input
              value={vendor.state_code ?? ""}
              onChange={(e) => setV("state_code", e.target.value)}
            />
          </div>

          <div>
            <Label>Payment Terms</Label>
            <Input
              value={vendor.payment_terms ?? ""}
              onChange={(e) => setV("payment_terms", e.target.value)}
            />
          </div>

          <div className="col-span-2 sm:col-span-4">
            <Label>Address</Label>
            <Textarea
              rows={2}
              value={vendor.address ?? ""}
              onChange={(e) => setV("address", e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <Label>Line Items</Label>

            <Button type="button" size="sm" variant="outline" onClick={addLine}>
              <Plus className="mr-1 h-3 w-3" />
              Add Line
            </Button>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-muted/50 text-xs uppercase">
                <tr>
                  <th className="p-2 text-left">Product Name</th>

                  <th className="p-2 text-left">Description</th>

                  <th className="p-2 w-20">HSN</th>

                  <th className="p-2 w-20">Qty</th>

                  <th className="p-2 w-24">Rate</th>

                  <th className="p-2 w-20">GST%</th>

                  <th className="p-2 w-24 text-right">Total</th>

                  <th className="p-2 w-10"></th>
                </tr>
              </thead>

              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-1">
                      <TypeaheadInput
                        value={l.product_name}
                        options={productOptions}
                        placeholder="Product name"
                        onChange={(v) =>
                          setLines((ls) =>
                            ls.map((r, idx) =>
                              idx === i
                                ? {
                                    ...r,
                                    product_name: v,
                                    product_id: null,
                                  }
                                : r,
                            ),
                          )
                        }
                        onSelect={(opt) => {
                          const p: any = products.find((x: any) => x.id === opt.id);

                          setLines((ls) =>
                            ls.map((r, idx) =>
                              idx === i
                                ? {
                                    ...r,
                                    product_id: opt.id,
                                    product_name: opt.label,
                                    description: r.description || (p?.description ?? ""),
                                    hsn: r.hsn || (p?.hsn_code ?? ""),
                                    rate: r.rate || Number(p?.purchase_price ?? 0),
                                    tax_pct:
                                      p?.gst_percentage != null
                                        ? Number(p.gst_percentage)
                                        : r.tax_pct,
                                  }
                                : r,
                            ),
                          );
                        }}
                      />
                    </td>

                    <td className="p-1">
                      <Input
                        value={l.description}
                        onChange={(e) => setLine(i, "description", e.target.value)}
                      />
                    </td>

                    <td className="p-1">
                      <Input value={l.hsn} onChange={(e) => setLine(i, "hsn", e.target.value)} />
                    </td>

                    <td className="p-1">
                      <Input
                        type="number"
                        value={l.qty}
                        onChange={(e) => setLine(i, "qty", Number(e.target.value))}
                      />
                    </td>

                    <td className="p-1">
                      <Input
                        type="number"
                        step="0.01"
                        value={l.rate}
                        onChange={(e) => setLine(i, "rate", Number(e.target.value))}
                      />
                    </td>

                    <td className="p-1">
                      <Input
                        type="number"
                        value={l.tax_pct}
                        onChange={(e) => setLine(i, "tax_pct", Number(e.target.value))}
                      />
                    </td>

                    <td className="p-1 text-right tabular-nums">
                      {formatINR(l.qty * l.rate * (1 + l.tax_pct / 100), {
                        withSymbol: false,
                      })}
                    </td>

                    <td className="p-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => rmLine(i)}
                        disabled={lines.length === 1}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <Label>Notes</Label>

            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="space-y-1 text-sm">
            <PurchaseOrderSummaryRow k="Net Value" v={formatINR(netValue)} />

            {isIgst ? (
              <PurchaseOrderSummaryRow k="IGST" v={formatINR(igst)} />
            ) : (
              <>
                <PurchaseOrderSummaryRow k="SGST" v={formatINR(sgst)} />

                <PurchaseOrderSummaryRow k="CGST" v={formatINR(cgst)} />
              </>
            )}

            <PurchaseOrderSummaryRow k="Round Off" v={formatINR(roundOff)} />

            <PurchaseOrderSummaryRow k="Grand Total" v={formatINR(rounded)} strong />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>

          <Button variant="outline" onClick={() => save(false)} disabled={saving}>
            {saving ? "Saving…" : "Save as Draft"}
          </Button>

          <Button onClick={() => save(true)} disabled={saving}>
            <Mail className="mr-1 h-4 w-4" />
            {saving ? "Saving…" : "Save & Send"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
