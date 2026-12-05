import type { Tables } from "@/integrations/supabase/types";

export type Customer = Pick<
  Tables<"customers">,
  "id" | "customer_name" | "company_name" | "mobile" | "gst_number"
>;

export type Invoice = Pick<
  Tables<"invoices">,
  | "id"
  | "customer_id"
  | "invoice_number"
  | "customer_name_snapshot"
  | "invoice_date"
  | "grand_total"
  | "amount_paid"
  | "status"
>;

export type Payment = Pick<
  Tables<"payments">,
  | "id"
  | "customer_id"
  | "invoice_id"
  | "payment_date"
  | "amount"
  | "mode"
  | "reference"
  | "notes"
  | "status"
  | "cancellation_reason"
> & {
  customers: Pick<Tables<"customers">, "customer_name" | "company_name"> | null;
};

export type Allocation = Pick<
  Tables<"payment_allocations">,
  | "id"
  | "payment_id"
  | "invoice_id"
  | "allocated_amount"
  | "status"
  | "reversal_reason"
  | "reversed_at"
> & {
  invoices: Pick<Tables<"invoices">, "invoice_number"> | null;
};
