
import type { Tables } from "@/integrations/supabase/types";
import type { FinancialYear } from "@/components/reports/shared/useFinancialYears";

export type CustomerRow = Tables<"customers"> & {
  bank_account_id: string | null;
};

export type BankAccount = {
  id: string;
  bank_name: string | null;
  account_holder_name: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  branch_name: string | null;
  is_active: boolean;
  is_default: boolean;
  display_order: number;
};

export type CustomerForm = {
  customer_name: string;
  company_name: string;
  billing_address: string;
  shipping_address: string;
  contact_person: string;
  mobile: string;
  email: string;
  gst_number: string;
  pan_number: string;
  state: string;
  state_code: string;
  place_of_supply: string;
  credit_limit: number | string;
  payment_terms: string;
  notes: string;
  bank_account_id: string;
};

export type FormKey = keyof CustomerForm;

export type OpeningBalanceSectionProps = {
  financialYears: FinancialYear[];
  financialYearsLoading: boolean;
  yearId: string;
  onYearChange: (id: string) => void;
  input: string;
  onInputChange: (value: string) => void;
  balanceLoading: boolean;
  hasSelectedYear: boolean;
  saving: boolean;
  onSave: () => void;
};

export type CustomerTableRowProps = {
  row: CustomerRow;
  onEdit: (row: CustomerRow) => void;
  onDelete: (id: string) => void;
};
