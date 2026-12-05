
import type { CustomerForm, FormKey } from "./types";
import type { FinancialYear } from "@/components/reports/shared/useFinancialYears";

export const EMPTY_FORM: CustomerForm = {
  customer_name: "",
  company_name: "",
  billing_address: "",
  shipping_address: "",
  contact_person: "",
  mobile: "",
  email: "",
  gst_number: "",
  pan_number: "",
  state: "Maharashtra",
  state_code: "27",
  place_of_supply: "Maharashtra",
  credit_limit: 0,
  payment_terms: "30 Days",
  notes: "",
  bank_account_id: "",
};

export const INPUT_FIELDS: ReadonlyArray<{
  key: FormKey;
  label: string;
  type?: string;
}> = [
  { key: "customer_name", label: "Customer Name *" },
  { key: "company_name", label: "Company Name" },
  { key: "contact_person", label: "Contact Person" },
  { key: "mobile", label: "Mobile" },
  { key: "email", label: "Email" },
  { key: "gst_number", label: "GST Number" },
  { key: "pan_number", label: "PAN Number" },
  { key: "state", label: "State" },
  { key: "state_code", label: "State Code" },
  { key: "place_of_supply", label: "Place of Supply" },
  { key: "credit_limit", label: "Credit Limit (₹)", type: "number" },
  { key: "payment_terms", label: "Payment Terms" },
];

export const TEXTAREA_FIELDS: ReadonlyArray<{
  key: FormKey;
  label: string;
}> = [
  { key: "billing_address", label: "Billing Address" },
  { key: "shipping_address", label: "Shipping Address" },
  { key: "notes", label: "Notes" },
];

export const OPENING_BALANCE_PATTERN = /^-?\d{1,12}(\.\d{1,2})?$/;
export const OPENING_BALANCE_TYPING = /^-?\d*\.?\d{0,2}$/;

export const isValidOpeningBalance = (value: string) =>
  OPENING_BALANCE_PATTERN.test(value.trim());

export const pickDefaultYear = (years: FinancialYear[]) =>
  years.find((year) => year.is_active) ?? years[0];
