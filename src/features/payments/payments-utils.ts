export type Customer = {
  id: string;
  customer_name: string;
  company_name: string | null;
  mobile: string | null;
  gst_number: string | null;
};

export type Invoice = {
  id: string;
  customer_id: string | null;
  invoice_number: string;
  customer_name_snapshot: string | null;
  invoice_date: string;
  grand_total: number | null;
  amount_paid: number | null;
  status: string;
};

export type Payment = {
  id: string;
  customer_id: string;
  invoice_id: string | null;
  payment_date: string;
  amount: number;
  mode: string;
  reference: string | null;
  notes: string | null;
  status: string;
  cancellation_reason: string | null;
  customers: {
    customer_name: string;
    company_name: string | null;
  } | null;
};

export type Allocation = {
  id: string;
  payment_id: string;
  invoice_id: string;
  allocated_amount: number;
  status: string;
  reversal_reason: string | null;
  reversed_at: string | null;
  invoices: {
    invoice_number: string;
  } | null;
};

export function localDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCustomerName(customer: Customer | Payment["customers"] | null) {
  if (!customer) return "—";
  return customer.company_name?.trim() || customer.customer_name?.trim() || "—";
}

export function getInvoiceDue(invoice: Invoice) {
  return Math.max(Number(invoice.grand_total ?? 0) - Number(invoice.amount_paid ?? 0), 0);
}

export function getAllocatedAmount(payment: Payment, allocations: Allocation[]) {
  if (payment.status !== "received") return 0;

  return allocations
    .filter((allocation) => allocation.payment_id === payment.id && allocation.status === "active")
    .reduce((total, allocation) => total + Number(allocation.allocated_amount), 0);
}

export function getUnallocatedAmount(payment: Payment, allocations: Allocation[]) {
  if (payment.status !== "received") return 0;

  return Math.max(Number(payment.amount) - getAllocatedAmount(payment, allocations), 0);
}

export const ALL_FINANCIAL_YEARS = "__all_financial_years__";
