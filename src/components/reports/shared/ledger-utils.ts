import type { Customer } from "./ledger-types";

export const customerDisplayName = (customer: Customer) =>
  customer.company_name?.trim() || customer.customer_name?.trim() || "Unnamed customer";

export const documentLabel = (type: string | null) => {
  switch (type) {
    case "tax_invoice":
      return "Tax Invoice";
    case "credit_note":
      return "Credit Note";
    case "debit_note":
      return "Debit Note";
    default:
      return "Document";
  }
};
