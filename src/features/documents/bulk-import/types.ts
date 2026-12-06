import type { LineItem } from "@/features/documents/forms/shared/types";

export type ExtractedInvoice = {
  customer_name?: string;
  company_name?: string;
  customer_address?: string;
  gst_number?: string;
  invoice_number?: string;
  invoice_date?: string;
  po_number?: string;
  po_date?: string;
  reference_challan_number?: string;
  reference_challan_dates?: string[];
  work_order_number?: string;
  freight?: number;
  packing_charges?: number;
  other_charges?: number;
  transportation_charges?: number;
  delivery_charges?: number;
  delivery_mode?: string;
  payment_terms?: string;
  notes?: string;
  items?: Array<{
    description?: string;
    quantity?: number;
    uom?: string;
    unit_rate?: number;
    discount_pct?: number;
    tax_pct?: number;
    hsn_code?: string;
  }>;
  [key: string]: unknown;
};

export type ImportFile = {
  id: string;
  file: File;
  status: "pending" | "processing" | "success" | "error" | "saved";
  data?: ExtractedInvoice;
  items: LineItem[];
  customerId: string;
  customerName: string;
  customerCompany: string;
  customerAddress: string;
  customerGst: string;
  error?: string;
  duplicate?: boolean;
  saving?: boolean;
};
