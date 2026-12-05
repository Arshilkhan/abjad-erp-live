import type { Allocation, Customer, Invoice, Payment } from "./types";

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
