
import { Button } from "@/components/ui/button";
import type { BankAccount } from "../use-company-profile";

type Props = {
  account: BankAccount;
  savingDefault: boolean;
  deleting: boolean;
  onSetDefault: (id: string) => void;
  onEdit: (account: BankAccount) => void;
  onDelete: (id: string) => void;
};

export function BankAccountCard({
  account,
  savingDefault,
  deleting,
  onSetDefault,
  onEdit,
  onDelete,
}: Props) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">
            {account.bank_name || "Unnamed Bank"}
          </span>

          {account.is_default && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              Default
            </span>
          )}

          {!account.is_active && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Inactive
            </span>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          {account.account_holder_name || "Account holder not specified"}
        </p>

        <div className="grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
          <span>
            <strong className="text-foreground">Account:</strong>{" "}
            {account.account_number || "—"}
          </span>
          <span>
            <strong className="text-foreground">IFSC:</strong>{" "}
            {account.ifsc_code || "—"}
          </span>
          <span>
            <strong className="text-foreground">Branch:</strong>{" "}
            {account.branch_name || "—"}
          </span>
          <span>
            <strong className="text-foreground">Account type:</strong>{" "}
            {account.account_type || "—"}
          </span>

          {account.upi_id && (
            <span>
              <strong className="text-foreground">UPI:</strong> {account.upi_id}
            </span>
          )}
        </div>

        {account.notes && (
          <p className="pt-1 text-xs text-muted-foreground">{account.notes}</p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap gap-2">
        {!account.is_default && account.is_active && (
          <Button
            size="sm"
            variant="outline"
            disabled={savingDefault}
            onClick={() => onSetDefault(account.id)}
          >
            Set Default
          </Button>
        )}

        <Button
          size="sm"
          variant="outline"
          onClick={() => onEdit(account)}
        >
          Edit
        </Button>

        <Button
          size="sm"
          variant="destructive"
          disabled={deleting}
          onClick={() => onDelete(account.id)}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}
