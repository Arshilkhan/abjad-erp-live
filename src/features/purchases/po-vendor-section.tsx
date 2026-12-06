import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TypeaheadInput, type TypeaheadOption } from "@/components/common/typeahead-input";

type Props = {
  vendor: Record<string, any>;
  vendors: Record<string, any>[];
  isNewVendor: boolean;
  setVendorId: (value: string) => void;
  setVendorValue: (key: string, value: any) => void;
  pickVendor: (id: string) => void;
};

export function POVendorSection({
  vendor,
  vendors,
  isNewVendor,
  setVendorId,
  setVendorValue,
  pickVendor,
}: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 [&>div]:min-w-0">
      <div className="col-span-2">
        <Label>Vendor Name *</Label>
        <TypeaheadInput
          value={vendor.vendor_name ?? ""}
          onChange={(value: string) => {
            setVendorId("");
            setVendorValue("vendor_name", value);
          }}
          onSelect={(option: TypeaheadOption) => pickVendor(option.id)}
          options={vendors.map((item: any) => ({
            id: item.id,
            label: item.vendor_name,
            sublabel: item.company_name ?? item.gst_number ?? undefined,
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
          onChange={(event) => setVendorValue("company_name", event.target.value)}
        />
      </div>

      <div>
        <Label>Contact Person</Label>
        <Input
          value={vendor.contact_person ?? ""}
          onChange={(event) => setVendorValue("contact_person", event.target.value)}
        />
      </div>
      <div>
        <Label>Mobile</Label>
        <Input
          value={vendor.mobile ?? ""}
          onChange={(event) => setVendorValue("mobile", event.target.value)}
        />
      </div>
      <div>
        <Label>Email</Label>
        <Input
          value={vendor.email ?? ""}
          onChange={(event) => setVendorValue("email", event.target.value)}
        />
      </div>
      <div>
        <Label>GSTIN</Label>
        <Input
          value={vendor.gst_number ?? ""}
          onChange={(event) => setVendorValue("gst_number", event.target.value)}
        />
      </div>
      <div>
        <Label>PAN</Label>
        <Input
          value={vendor.pan_number ?? ""}
          onChange={(event) => setVendorValue("pan_number", event.target.value)}
        />
      </div>
      <div>
        <Label>State</Label>
        <Input
          value={vendor.state ?? ""}
          onChange={(event) => setVendorValue("state", event.target.value)}
        />
      </div>
      <div>
        <Label>State Code</Label>
        <Input
          value={vendor.state_code ?? ""}
          onChange={(event) => setVendorValue("state_code", event.target.value)}
        />
      </div>
      <div>
        <Label>Payment Terms</Label>
        <Input
          value={vendor.payment_terms ?? ""}
          onChange={(event) => setVendorValue("payment_terms", event.target.value)}
        />
      </div>
      <div className="col-span-2 sm:col-span-4">
        <Label>Address</Label>
        <Textarea
          rows={2}
          value={vendor.address ?? ""}
          onChange={(event) => setVendorValue("address", event.target.value)}
        />
      </div>
    </div>
  );
}
