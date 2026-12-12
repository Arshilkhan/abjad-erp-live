import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;
const CUSTOMER_COLUMNS =
  "id, customer_name, company_name, gst_number, billing_address, state, state_code, contact_person, mobile, email, bank_account_id";
const PRODUCT_COLUMNS =
  "id, product_name, product_code, hsn_code, unit, gst_percentage, selling_price";
const REFERENCE_STALE_MS = 5 * 60 * 1000;

export function useDocumentLookups(args: any) {
  const {
    documentType,
    invoiceDate,
    editId,
    isEdit,
    importMode,
    isChallan,
    docTable,
    docItemsTable,
    customerId,
    pdfImported,
    manuallyEditedDocumentNumberRef,
    setDocumentNumber,
  } = args;

  const { data: customers = [] } = useQuery({
    queryKey: ["customers-list"],
    staleTime: REFERENCE_STALE_MS,
    queryFn: async () => {
      const { data, error } = await db.from("customers").select(CUSTOMER_COLUMNS);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const { data: products = [] } = useQuery({
    queryKey: ["products-list"],
    staleTime: REFERENCE_STALE_MS,
    queryFn: async () => (await supabase.from("products").select(PRODUCT_COLUMNS)).data ?? [],
  });
  const { data: settings } = useQuery({
    queryKey: ["invoice-settings"],
    staleTime: REFERENCE_STALE_MS,
    queryFn: async () =>
      (await supabase.from("invoice_settings").select("*").limit(1).maybeSingle()).data,
  });
  const { data: company } = useQuery({
    queryKey: ["company"],
    staleTime: REFERENCE_STALE_MS,
    queryFn: async () =>
      (await supabase.from("company_profile").select("state_code").limit(1).maybeSingle()).data,
  });
  // A preview only: the number is assigned when the document is saved
  // (save_sales_document), so two people saving at once never collide.
  const { data: suggestedDocumentNumber } = useQuery({
    queryKey: ["document-number-suggestion", documentType, invoiceDate],
    enabled: !isEdit && !importMode && !isChallan && Boolean(invoiceDate),
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await db.rpc("preview_document_number", {
        p_kind: documentType,
        p_date: invoiceDate,
      });
      if (error) throw error;
      return data as string;
    },
  });
  useEffect(() => {
    if (
      isEdit ||
      importMode ||
      pdfImported ||
      isChallan ||
      manuallyEditedDocumentNumberRef.current ||
      !suggestedDocumentNumber
    )
      return;
    setDocumentNumber(suggestedDocumentNumber);
  }, [suggestedDocumentNumber, isEdit, importMode, pdfImported, isChallan]);

  const { data: existing } = useQuery({
    queryKey: ["invoice-edit", documentType, editId],
    enabled: isEdit,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const [inv, its] = await Promise.all([
        supabase.from(docTable).select("*").eq("id", editId!).single(),
        supabase.from(docItemsTable).select("*").eq("invoice_id", editId!).order("sr_no"),
      ]);
      if (inv.error) throw inv.error;
      return { invoice: inv.data, items: its.data ?? [] };
    },
  });
  const customerById = useMemo(() => new Map(customers.map((c: any) => [c.id, c])), [customers]);
  const productById = useMemo(() => new Map(products.map((p: any) => [p.id, p])), [products]);
  const customer: any = customerById.get(customerId);
  const isIGST = !!(
    customer?.state_code &&
    company?.state_code &&
    customer.state_code !== company.state_code
  );
  return {
    customers,
    products,
    settings,
    company,
    suggestedDocumentNumber,
    existing,
    customer,
    productById,
    isIGST,
  };
}
