import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { FinancialYearSelector } from "@/components/common/FinancialYearSelector";
import type { FinancialYear } from "@/lib/financial-year/useFinancialYears";

/** Search box and financial-year picker, laid out the same on every document page. */
export function DocumentToolbar({
  search,
  onSearchChange,
  placeholder,
  financialYears,
  selectedFinancialYearId,
  onFinancialYearChange,
  financialYearsLoading,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder: string;
  financialYears: FinancialYear[];
  selectedFinancialYearId: string;
  onFinancialYearChange: (id: string) => void;
  financialYearsLoading?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="h-9 pl-9"
          placeholder={placeholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <FinancialYearSelector
        className="sm:shrink-0"
        financialYears={financialYears}
        selectedFinancialYearId={selectedFinancialYearId}
        onChange={onFinancialYearChange}
        disabled={financialYearsLoading}
      />
    </div>
  );
}
