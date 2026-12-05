import { useEffect, useState } from "react";
import { useFinancialYears } from "@/components/reports/shared/useFinancialYears";
import { ALL_FINANCIAL_YEARS } from "@/features/payments/payments-utils";

export function usePaymentsFinancialYear() {
  const {
    financialYears,
    selectedFinancialYearId: defaultFinancialYearId,
    isLoading: financialYearsLoading,
  } = useFinancialYears();

  const [selectedFinancialYearId, setSelectedFinancialYearId] = useState(() =>
    typeof window !== "undefined"
      ? (window.sessionStorage.getItem("abjad-payments-financial-year") ?? "")
      : "",
  );

  // Use the shared hook's active year as the initial default, while keeping
  // this page's All Financial Years choice independent of other pages.
  useEffect(() => {
    const selectedYearExists = financialYears.some((year) => year.id === selectedFinancialYearId);
    if (
      (!selectedFinancialYearId ||
        (selectedFinancialYearId !== ALL_FINANCIAL_YEARS && !selectedYearExists)) &&
      defaultFinancialYearId
    ) {
      setSelectedFinancialYearId(defaultFinancialYearId);
    }
  }, [defaultFinancialYearId, financialYears, selectedFinancialYearId]);

  useEffect(() => {
    if (selectedFinancialYearId && typeof window !== "undefined") {
      window.sessionStorage.setItem("abjad-payments-financial-year", selectedFinancialYearId);
    }
  }, [selectedFinancialYearId]);

  const selectedFinancialYear = financialYears.find((year) => year.id === selectedFinancialYearId);
  const isAllFinancialYears = selectedFinancialYearId === ALL_FINANCIAL_YEARS;

  return {
    financialYears,
    financialYearsLoading,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    selectedFinancialYear,
    isAllFinancialYears,
  };
}
