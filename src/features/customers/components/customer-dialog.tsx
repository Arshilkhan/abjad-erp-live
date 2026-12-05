
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { OpeningBalanceSection } from "./opening-balance-section";
import { INPUT_FIELDS, TEXTAREA_FIELDS } from "../constants";
import type { BankAccount, CustomerForm } from "../types";
import type { FinancialYear } from "@/components/reports/shared/useFinancialYears";

type CustomerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingId: string | null;
  form: CustomerForm;
  setForm: React.Dispatch<React.SetStateAction<CustomerForm>>;
  bankAccounts: BankAccount[];
  bankAccountsLoading: boolean;
  bankAccountsError: Error | null;
  financialYears: FinancialYear[];
  financialYearsLoading: boolean;
  openingBalanceYearId: string;
  setOpeningBalanceYearId: (id: string) => void;
  openingBalanceInput: string;
  setOpeningBalanceInput: (value: string) => void;
  openingBalanceLoading: boolean;
  saveOpeningBalancePending: boolean;
  savePending: boolean;
  onSave: () => void;
  onSaveOpeningBalance: () => void;
};

export function CustomerDialog({
  open,
  onOpenChange,
  editingId,
  form,
  setForm,
  bankAccounts,
  bankAccountsLoading,
  bankAccountsError,
  financialYears,
  financialYearsLoading,
  openingBalanceYearId,
  setOpeningBalanceYearId,
  openingBalanceInput,
  setOpeningBalanceInput,
  openingBalanceLoading,
  saveOpeningBalancePending,
  savePending,
  onSave,
  onSaveOpeningBalance,
}: CustomerDialogProps) {
  const selectedBankAccount = bankAccounts.find(
    (account) => account.id === form.bank_account_id,
  );

  const setField = (key: keyof CustomerForm, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{editingId ? "Edit Customer" : "New Customer"}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {INPUT_FIELDS.map(({ key, label, type }) => (
              <div key={key} className="min-w-0 space-y-1.5">
                <Label className="text-xs">{label}</Label>
                <Input
                  type={type ?? "text"}
                  className="w-full"
                  value={String(form[key] ?? "")}
                  onChange={(event) => setField(key, event.target.value)}
                />
              </div>
            ))}

            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Company Bank Account</Label>

              <Select
                value={form.bank_account_id || "__none__"}
                onValueChange={(value) =>
                  setField("bank_account_id", value === "__none__" ? "" : value)
                }
                disabled={bankAccountsLoading}
              >
                <SelectTrigger className="w-full min-w-0">
                  <SelectValue
                    placeholder={
                      bankAccountsLoading
                        ? "Loading bank accounts..."
                        : "Select company bank account"
                    }
                  />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="__none__">No bank account assigned</SelectItem>
                  {bankAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.bank_name || "Unnamed Bank"}
                      {account.is_default ? " (Default)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedBankAccount && (
                <p className="text-xs text-muted-foreground">
                  {selectedBankAccount.account_number
                    ? `A/C: ${selectedBankAccount.account_number}`
                    : "Account number not provided"}
                  {selectedBankAccount.branch_name
                    ? ` • ${selectedBankAccount.branch_name}`
                    : ""}
                  {selectedBankAccount.ifsc_code
                    ? ` • IFSC: ${selectedBankAccount.ifsc_code}`
                    : ""}
                </p>
              )}

              {bankAccountsError && (
                <p className="text-xs text-destructive">
                  Failed to load bank accounts: {bankAccountsError.message}
                </p>
              )}

              {!bankAccountsLoading && !bankAccountsError && bankAccounts.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No active bank accounts found. Add one in Company Profile settings.
                </p>
              )}
            </div>

            {TEXTAREA_FIELDS.map(({ key, label }) => (
              <div key={key} className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">{label}</Label>
                <Textarea
                  rows={2}
                  className="w-full resize-y"
                  value={String(form[key] ?? "")}
                  onChange={(event) => setField(key, event.target.value)}
                />
              </div>
            ))}
          </div>

          {editingId && (
            <div className="mt-6 w-full space-y-4 rounded-lg border bg-muted/20 p-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">Customer Opening Balance</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Set the opening balance separately for each financial year. A positive
                  balance means the customer owes us; a negative balance represents an
                  advance or credit.
                </p>
              </div>

              <OpeningBalanceSection
                financialYears={financialYears}
                financialYearsLoading={financialYearsLoading}
                yearId={openingBalanceYearId}
                onYearChange={setOpeningBalanceYearId}
                input={openingBalanceInput}
                onInputChange={setOpeningBalanceInput}
                balanceLoading={openingBalanceLoading}
                hasSelectedYear={Boolean(openingBalanceYearId)}
                saving={saveOpeningBalancePending}
                onSave={onSaveOpeningBalance}
              />
              <p className="text-xs text-muted-foreground">
                Maximum 12 digits before the decimal and 2 after it.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onSave}
            disabled={!form.customer_name.trim() || savePending}
          >
            {savePending ? "Saving..." : "Save Customer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
