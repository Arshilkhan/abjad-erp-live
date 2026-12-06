import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FinancialYearSelector } from "@/components/common/FinancialYearSelector";
import type { FinancialYear } from "./ledger-types";

export function LedgerFinancialYearFilter({
  financialYears,
  selectedFinancialYearId,
  onChange,
  disabled,
}: {
  financialYears: FinancialYear[];
  selectedFinancialYearId: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <FinancialYearSelector
      financialYears={financialYears}
      selectedFinancialYearId={selectedFinancialYearId}
      onChange={onChange}
      disabled={disabled}
    />
  );
}

export function CustomerSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative mb-3 mx-3">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search customers by name, mobile or email..."
        className="pl-9"
      />
    </div>
  );
}
