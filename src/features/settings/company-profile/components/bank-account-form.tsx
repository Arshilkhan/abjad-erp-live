
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { BankForm } from "../use-company-profile";

type Props = {
  form: BankForm;
  setForm: React.Dispatch<React.SetStateAction<BankForm>>;
  editing: boolean;
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
};

export function BankAccountForm({
  form,
  setForm,
  editing,
  saving,
  onCancel,
  onSave,
}: Props) {
  const bankField = (
    key: keyof BankForm,
    label: string,
    placeholder = "",
  ) => (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input
        value={String(form[key] ?? "")}
        placeholder={placeholder}
        onChange={(event) =>
          setForm((previous) => ({
            ...previous,
            [key]: event.target.value,
          }))
        }
      />
    </div>
  );

  return (
    <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
      <div>
        <h3 className="font-semibold">
          {editing ? "Edit Bank Account" : "Add Bank Account"}
        </h3>
        <p className="text-xs text-muted-foreground">
          Enter the bank details exactly as registered with your bank.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {bankField("bank_name", "Bank Name", "e.g. HDFC Bank")}
        {bankField("account_holder_name", "Account Holder Name")}
        {bankField("account_number", "Account Number")}
        {bankField("ifsc_code", "IFSC Code", "e.g. HDFC0001234")}
        {bankField("branch_name", "Branch Name")}
        {bankField("branch_code", "Branch Code")}
        {bankField("upi_id", "UPI ID", "name@bank")}

        <div className="space-y-1.5">
          <Label className="text-xs">Account Type</Label>
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={form.account_type}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                account_type: event.target.value,
              }))
            }
          >
            <option value="Current">Current</option>
            <option value="Savings">Savings</option>
            <option value="Cash Credit">Cash Credit</option>
            <option value="Overdraft">Overdraft</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Notes</Label>
          <Textarea
            rows={2}
            value={form.notes}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                notes: event.target.value,
              }))
            }
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.is_default}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                is_default: event.target.checked,
              }))
            }
          />
          Set as default account
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                is_active: event.target.checked,
                is_default: event.target.checked ? previous.is_default : false,
              }))
            }
          />
          Active
        </label>
      </div>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>

        <Button onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : editing ? "Update Bank Account" : "Add Bank Account"}
        </Button>
      </div>
    </div>
  );
}
