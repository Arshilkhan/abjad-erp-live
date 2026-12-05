
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BankAccountCard } from "./bank-account-card";
import { BankAccountForm } from "./bank-account-form";
import {
  EMPTY_BANK_FORM,
  type BankAccount,
  type BankForm,
} from "../use-company-profile";

type Props = {
  companyId: string | undefined;
  bankAccounts: BankAccount[];
  loading: boolean;
  error: Error | null;
  bankForm: BankForm;
  setBankForm: React.Dispatch<React.SetStateAction<BankForm>>;
  editingBankId: string | null;
  bankFormOpen: boolean;
  setBankFormOpen: (open: boolean) => void;
  resetBankForm: () => void;
  editBankAccount: (account: BankAccount) => void;
  saving: boolean;
  deleting: boolean;
  savingDefault: boolean;
  onSave: () => void;
  onDelete: (id: string) => void;
  onSetDefault: (id: string) => void;
};

export function BankAccountsSection({
  companyId,
  bankAccounts,
  loading,
  error,
  bankForm,
  setBankForm,
  editingBankId,
  bankFormOpen,
  setBankFormOpen,
  resetBankForm,
  editBankAccount,
  saving,
  deleting,
  savingDefault,
  onSave,
  onDelete,
  onSetDefault,
}: Props) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Company Bank Accounts</CardTitle>
          <CardDescription>
            Manage the bank accounts used on customer invoices. Assign an account to each customer
            from the Customers section.
          </CardDescription>
        </div>

        <Button
          size="sm"
          onClick={() => {
            resetBankForm();
            setBankFormOpen(true);
          }}
          disabled={!companyId}
        >
          + Add Bank Account
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        {!companyId && (
          <p className="text-sm text-muted-foreground">
            Save your company profile before adding bank accounts.
          </p>
        )}

        {loading && (
          <p className="text-sm text-muted-foreground">Loading bank accounts…</p>
        )}

        {error && (
          <p className="text-sm text-destructive">
            Could not load bank accounts: {error.message}
          </p>
        )}

        {!loading && !error && bankAccounts.length === 0 && companyId && (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <p className="font-medium">No bank accounts added</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your company bank account details to use them on invoices.
            </p>
          </div>
        )}

        {bankAccounts.map((account) => (
          <BankAccountCard
            key={account.id}
            account={account}
            savingDefault={savingDefault}
            deleting={deleting}
            onSetDefault={onSetDefault}
            onEdit={editBankAccount}
            onDelete={onDelete}
          />
        ))}

        {bankFormOpen && (
          <BankAccountForm
            form={bankForm}
            setForm={setBankForm}
            editing={Boolean(editingBankId)}
            saving={saving}
            onCancel={resetBankForm}
            onSave={onSave}
          />
        )}
      </CardContent>
    </Card>
  );
}
