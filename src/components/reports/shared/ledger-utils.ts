import type { Customer } from "./ledger-types";
export { documentLabel } from "@/lib/document-labels";

export const customerDisplayName = (customer: Customer) =>
  customer.company_name?.trim() || customer.customer_name?.trim() || "Unnamed customer";
