import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDocumentItemRows } from "./document-item-payload";
import type { LineItem } from "./types";

export const ATOMIC_DOCUMENT_KINDS: ReadonlySet<string> = new Set([
  "tax_invoice",
  "proforma",
  "quotation",
  "delivery_challan",
  "credit_note",
  "debit_note",
]);

export interface AtomicCustomerInput {
  id: string;
  name: string;
  company: string;
  address: string;
  mobile: string;
  email: string;
  gst: string;
}

export interface SavedDocument {
  id: string;
  invoice_number: string;
  customer_id?: string;
  history_logged?: boolean;
}

interface SaveDocumentAtomicArgs {
  supabase: SupabaseClient;
  documentType: string;
  editId?: string;
  payload: Record<string, unknown>;
  items: LineItem[];
  productTexts: string[];
  customer: AtomicCustomerInput;
  isChallan: boolean;
  imported: boolean;
  /** Let the database assign the next number on save (the user did not type one). */
  autoNumber: boolean;
}

export async function saveDocumentAtomic({
  supabase,
  documentType,
  editId,
  payload,
  items,
  productTexts,
  customer,
  isChallan,
  imported,
  autoNumber,
}: SaveDocumentAtomicArgs): Promise<SavedDocument> {
  const rows = buildDocumentItemRows(items, "", isChallan).map((row, index) => ({
    ...row,
    product_text: (productTexts[index] ?? "").trim(),
  }));

  const { data, error } = await (supabase as any).rpc("save_sales_document", {
    p_kind: documentType,
    p_edit_id: editId ?? null,
    p_payload: payload,
    p_items: rows,
    p_customer: customer,
    p_options: { imported, auto_number: autoNumber },
  });

  if (error) throw error;

  return data as SavedDocument;
}
