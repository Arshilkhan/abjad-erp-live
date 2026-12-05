import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { POLine, POVendor } from "@/hooks/use-po-form";

type SavePurchaseOrderArgs = {
  poNumber: string;
  poDate: string;
  expected: string;
  vendorId: string;
  vendor: POVendor;
  vendors: POVendor[];
  isIgst: boolean;
  notes: string;
  lines: POLine[];
  netValue: number;
  sgst: number;
  cgst: number;
  igst: number;
  roundOff: number;
  rounded: number;
  send: boolean;
  saving: boolean;
  emailPo: (args: { data: { poId: string } }) => Promise<any>;
  invalidateVendors: () => void;
  setSaving: (value: boolean) => void;
  resetForm: () => void;
  onSaved: () => void;
  onClose: () => void;
};

export async function savePurchaseOrder(args: SavePurchaseOrderArgs) {
  const {
    poNumber, poDate, expected, vendorId, vendor, vendors, isIgst, notes,
    lines, netValue, sgst, cgst, igst, roundOff, rounded, send, emailPo,
    invalidateVendors, setSaving, resetForm, onSaved, onClose, saving,
  } = args;

  if (saving) return;
  if (!poNumber.trim()) return toast.error("PO number required");

  const name = (vendor.vendor_name ?? "").trim();
  if (!name) return toast.error("Vendor name is required");

  if (lines.some((line) => !line.product_name.trim() && !line.description.trim())) {
    return toast.error("Every line needs a product name");
  }

  setSaving(true);

  try {
    let vId = vendorId;

    if (!vId) {
      const existing = vendors.find(
        (item: any) =>
          (item.vendor_name ?? "").toLowerCase() === name.toLowerCase(),
      );

      if (existing) {
        vId = existing.id;
      } else {
        const { data: newVendor, error: vendorError } = await supabase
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

        if (vendorError || !newVendor) {
          toast.error(vendorError?.message ?? "Could not create vendor");
          return;
        }

        vId = newVendor.id;
        invalidateVendors();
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

    const items = lines.map((line, index) => ({
      purchase_order_id: po.id,
      sr_no: index + 1,
      product_id: line.product_id,
      description: [line.product_name.trim(), line.description.trim()]
        .filter(Boolean)
        .join(" — "),
      hsn_code: line.hsn || null,
      quantity: Number(line.qty) || 0,
      unit_rate: Number(line.rate) || 0,
      tax_pct: Number(line.tax_pct) || 0,
      tax_amount:
        (Number(line.qty) * Number(line.rate) * Number(line.tax_pct)) / 100,
      total_amount:
        Number(line.qty) *
        Number(line.rate) *
        (1 + Number(line.tax_pct) / 100),
    }));

    const { error: itemsError } = await supabase
      .from("purchase_order_items")
      .insert(items);

    if (itemsError) {
      toast.error(itemsError.message);
      return;
    }

    if (send) {
      await supabase.from("company_profile").select("*").limit(1).maybeSingle();

      if (vendor.email) {
        try {
          const result: any = await emailPo({ data: { poId: po.id } });
          if (result?.sent) {
            toast.success(`PO emailed to ${result.email}`);
          } else {
            toast.warning(
              `PO saved, but the email was not sent (${result?.reason ?? "unknown"})`,
            );
          }
        } catch (error: any) {
          toast.error(
            `PO saved, but the email could not be sent: ${error?.message ?? "unknown error"}`,
          );
        }
      } else {
        toast.warning(
          "PO saved and marked sent, but this vendor has no email on file",
        );
      }
    } else {
      toast.success("Purchase order saved as draft");
    }

    resetForm();
    onSaved();
    onClose();
  } catch (error: any) {
    console.error("PO save failed", error);
    toast.error(error?.message ?? "Something went wrong while saving");
  } finally {
    setSaving(false);
  }
}
