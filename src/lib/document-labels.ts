export const typeLabels: Record<string, string> = {
  tax_invoice: "TAX INVOICE",
  proforma: "PROFORMA INVOICE",
  quotation: "QUOTATION",
  delivery_challan: "DELIVERY CHALLAN",
  credit_note: "CREDIT NOTE",
  debit_note: "DEBIT NOTE",
};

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
