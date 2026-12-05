import { collator } from "./excel-helpers";
import type { LedgerInvoice, LedgerPayment } from "../ledger-types";

type LedgerTransaction =
  | { type: "document"; date: string; document: LedgerInvoice }
  | { type: "payment"; date: string; payment: LedgerPayment };

export function documentLabel(type: string | null) {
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
}

export function documentDebit(document: LedgerInvoice) {
  return document.invoice_type === "tax_invoice" || document.invoice_type === "debit_note"
    ? Number(document.grand_total ?? 0)
    : 0;
}

export function documentCredit(document: LedgerInvoice) {
  return document.invoice_type === "credit_note" ? Number(document.grand_total ?? 0) : 0;
}

export function sortLedgerTransactions(documents: LedgerInvoice[], payments: LedgerPayment[]) {
  const transactions: LedgerTransaction[] = [];

  for (const document of documents) {
    if (document.invoice_date) {
      transactions.push({ type: "document", date: document.invoice_date, document });
    }
  }
  for (const payment of payments) {
    if (payment.status === "received" && payment.payment_date) {
      transactions.push({ type: "payment", date: payment.payment_date, payment });
    }
  }

  return transactions.sort((a, b) => {
    const dateComparison = collator.compare(a.date, b.date);
    if (dateComparison !== 0) return dateComparison;
    if (a.type !== b.type) return a.type === "document" ? -1 : 1;
    if (a.type === "document" && b.type === "document") {
      const priority = (type: string | null) => (type === "credit_note" ? 1 : 0);
      const priorityDifference =
        priority(a.document.invoice_type) - priority(b.document.invoice_type);
      if (priorityDifference !== 0) return priorityDifference;
      return collator.compare(a.document.invoice_number ?? "", b.document.invoice_number ?? "");
    }
    if (a.type === "payment" && b.type === "payment") {
      return collator.compare(a.payment.id, b.payment.id);
    }

    return 0;
  });
}
