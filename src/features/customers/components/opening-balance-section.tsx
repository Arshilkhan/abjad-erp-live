
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OPENING_BALANCE_TYPING, isValidOpeningBalance } from "../constants";
import type { OpeningBalanceSectionProps } from "../types";

export const OpeningBalanceSection = memo(function OpeningBalanceSection({
  financialYears,
  financialYearsLoading,
  yearId,
  onYearChange,
  input,
  onInputChange,
  balanceLoading,
  hasSelectedYear,
  saving,
  onSave,
}: OpeningBalanceSectionProps) {
  return (
    <div className="sm:col-span-2 space-y-3 rounded-lg border p-4">
      <div>
        <h3 className="text-sm font-semibold">Customer Opening Balance</h3>
        <p className="text-xs text-muted-foreground">
          Set the opening balance separately for each financial year. Positive means the customer
          owes us; negative means an advance or credit.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Financial Year</Label>
          <Select
            value={yearId}
            onValueChange={onYearChange}
            disabled={financialYearsLoading || !financialYears.length}
          >
            <SelectTrigger>
              <SelectValue
                placeholder={
                  financialYearsLoading ? "Loading financial years…" : "Select financial year"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {financialYears.map((year) => (
                <SelectItem key={year.id} value={year.id}>
                  {year.year_label}
                  {year.is_active ? " (Current)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Op. bal (₹)</Label>
          <Input
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={input}
            onChange={(e) => {
              const value = e.target.value;
              if (OPENING_BALANCE_TYPING.test(value)) onInputChange(value);
            }}
            disabled={balanceLoading || !hasSelectedYear}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          onClick={onSave}
          disabled={saving || balanceLoading || !hasSelectedYear || !isValidOpeningBalance(input)}
        >
          {saving ? "Saving…" : "Save Opening Balance"}
        </Button>
      </div>
    </div>
  );
});
