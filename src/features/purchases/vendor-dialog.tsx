import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export function VendorDialog({
  open,
  onClose,
  vendor,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vendor: any;
  onSaved: () => void;
}) {
  const isEdit = !!vendor;
  const [form, setForm] = useState<any>(vendor ?? {});

  const key = vendor?.id ?? "new";

  if ((form as any).__key !== key) {
    setForm({
      ...(vendor ?? {}),
      __key: key,
    });
  }

  const set = (k: string, v: any) =>
    setForm((f: any) => ({
      ...f,
      [k]: v,
    }));

  const save = async () => {
    if (!form.vendor_name) {
      return toast.error("Vendor name is required");
    }

    const { __key, id, created_at, updated_at, created_by, ...payload } = form;

    if (isEdit) {
      const { error } = await supabase.from("vendors").update(payload).eq("id", vendor.id);

      if (error) {
        return toast.error(error.message);
      }
    } else {
      const { error } = await supabase.from("vendors").insert(payload);

      if (error) {
        return toast.error(error.message);
      }
    }

    toast.success(isEdit ? "Vendor updated" : "Vendor added");
    onSaved();
    onClose();
  };

  const del = async () => {
    if (!confirm("Delete this vendor?")) return;

    const { error } = await supabase.from("vendors").delete().eq("id", vendor.id);

    if (error) {
      return toast.error(error.message);
    }

    toast.success("Deleted");
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Vendor" : "Add Vendor"}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Vendor Name *</Label>
            <Input
              value={form.vendor_name ?? ""}
              onChange={(e) => set("vendor_name", e.target.value)}
            />
          </div>

          <div>
            <Label>Company Name</Label>
            <Input
              value={form.company_name ?? ""}
              onChange={(e) => set("company_name", e.target.value)}
            />
          </div>

          <div>
            <Label>Contact Person</Label>
            <Input
              value={form.contact_person ?? ""}
              onChange={(e) => set("contact_person", e.target.value)}
            />
          </div>

          <div>
            <Label>Mobile</Label>
            <Input value={form.mobile ?? ""} onChange={(e) => set("mobile", e.target.value)} />
          </div>

          <div>
            <Label>Email</Label>
            <Input value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
          </div>

          <div>
            <Label>GSTIN</Label>
            <Input
              value={form.gst_number ?? ""}
              onChange={(e) => set("gst_number", e.target.value)}
            />
          </div>

          <div>
            <Label>PAN</Label>
            <Input
              value={form.pan_number ?? ""}
              onChange={(e) => set("pan_number", e.target.value)}
            />
          </div>

          <div>
            <Label>State</Label>
            <Input value={form.state ?? ""} onChange={(e) => set("state", e.target.value)} />
          </div>

          <div>
            <Label>State Code</Label>
            <Input
              value={form.state_code ?? ""}
              onChange={(e) => set("state_code", e.target.value)}
            />
          </div>

          <div>
            <Label>City</Label>
            <Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} />
          </div>

          <div className="col-span-2">
            <Label>Address</Label>
            <Textarea
              rows={2}
              value={form.address ?? ""}
              onChange={(e) => set("address", e.target.value)}
            />
          </div>

          <div>
            <Label>Bank Name</Label>
            <Input
              value={form.bank_name ?? ""}
              onChange={(e) => set("bank_name", e.target.value)}
            />
          </div>

          <div>
            <Label>Account No.</Label>
            <Input
              value={form.bank_account ?? ""}
              onChange={(e) => set("bank_account", e.target.value)}
            />
          </div>

          <div>
            <Label>IFSC</Label>
            <Input
              value={form.bank_ifsc ?? ""}
              onChange={(e) => set("bank_ifsc", e.target.value)}
            />
          </div>

          <div>
            <Label>Payment Terms</Label>
            <Input
              value={form.payment_terms ?? ""}
              onChange={(e) => set("payment_terms", e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          <div>
            {isEdit && (
              <Button variant="destructive" size="sm" onClick={del}>
                Delete
              </Button>
            )}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>

            <Button onClick={save}>{isEdit ? "Save" : "Add Vendor"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
