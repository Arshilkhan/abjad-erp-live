
import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { CompanyProfile } from "../use-company-profile";

type Props = {
  state: Partial<CompanyProfile>;
  setState: Dispatch<SetStateAction<Partial<CompanyProfile>>>;
  saving: boolean;
  onSave: () => void;
};

export function CompanyInformationSection({
  state,
  setState,
  saving,
  onSave,
}: Props) {
  const setField =
    (key: keyof CompanyProfile) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setState((previous) => ({
        ...previous,
        [key]: event.target.value,
      }));

  const field = (
    key: keyof CompanyProfile,
    label: string,
    type = "text",
    full = false,
  ) => (
    <div className={`space-y-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <Label className="text-xs" htmlFor={`cp-${String(key)}`}>
        {label}
      </Label>
      <Input
        id={`cp-${String(key)}`}
        type={type}
        value={String(state[key] ?? "")}
        onChange={setField(key)}
      />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Company Profile</CardTitle>
        <CardDescription>
          Company details displayed on invoices, quotations and other documents.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-3 sm:grid-cols-2">
        {field("name", "Company Name")}
        {field("website", "Website")}

        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Address</Label>
          <Textarea
            rows={2}
            value={state.address ?? ""}
            onChange={setField("address")}
          />
        </div>

        {field("city", "City")}
        {field("pincode", "Pincode")}
        {field("state", "State")}
        {field("state_code", "State Code")}
        {field("gst_number", "GST Number")}
        {field("pan_number", "PAN Number")}
        {field("mobile", "Mobile")}
        {field("alt_mobile", "Alt Mobile")}
        {field("email", "Email", "email")}
        {field("financial_year", "Financial Year")}

        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Declaration</Label>
          <Textarea
            rows={3}
            value={state.declaration ?? ""}
            onChange={setField("declaration")}
          />
        </div>

        <div className="sm:col-span-2 flex justify-end">
          <Button onClick={onSave} disabled={saving}>
            {saving ? "Saving…" : "Save Company Profile"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
