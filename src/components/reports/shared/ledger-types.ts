import type { FinancialYear } from "@/lib/financial-year/useFinancialYears";

export type Customer = {
  id: string;
  customer_name: string | null;
  company_name: string | null;
  billing_address: string | null;
  mobile: string | null;
  email: string | null;
};

export type Invoice = {
  id: string;
  customer_id: string | null;
  customer_name_snapshot: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  invoice_type: string | null;
  grand_total: number | null;
  amount_paid: number | null;
  status: string | null;
};

export type Payment = {
  id: string;
  customer_id: string | null;
  payment_date: string;
  amount: number | null;
  status: string;
};

export type CustomerOpeningBalance = {
  customer_id: string;
  financial_year: string;
  opening_balance: number;
};

export type CustomerSummary = Customer & {
  customer: string;
  billed: number;
  paid: number;
  outstanding: number;
  invoiceCount: number;
};

export type LedgerDisplayTransaction =
  | { id: string; kind: "document"; date: string; document: Invoice }
  | { id: string; kind: "payment"; date: string; payment: Payment };

export type LedgerDisplayRow = {
  id: string;
  reference: string;
  date: string;
  type: string;
  status: string;
  debit: number;
  credit: number;
  balance: number;
};

export type LedgerCompanyProfile = {
  name: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  email: string | null;
  gst_number: string | null;
};

export type LedgerCustomer = {
  id: string;
  customer: string;
  customer_name: string | null;
  company_name: string | null;
  billing_address: string | null;
};

export type LedgerInvoice = Invoice;

export type LedgerPayment = Payment;

export type LedgerOpeningBalance = CustomerOpeningBalance;

export type LedgerSummaryCustomer = Pick<
  CustomerSummary,
  "customer" | "mobile" | "invoiceCount" | "billed" | "paid" | "outstanding"
>;

export type { FinancialYear };
