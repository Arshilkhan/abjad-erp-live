import { useCallback, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { extractInvoicePdfBulk } from "@/lib/invoice-pdf.functions";
import { saveBulkImportedInvoice } from "@/features/documents/bulk-import/bulk-invoice-import";
import {
  resolveCustomer,
  resolveProducts,
} from "@/features/documents/forms/shared/resolve-document-data";
import { emptyItem, computeItem, type LineItem } from "@/features/documents/forms/shared/types";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/auth-context";
import { amountInWords } from "@/lib/format";
import { toast } from "sonner";
import {
  ALLOWED_EXTENSIONS,
  CUSTOMER_COLUMNS,
  MAX_FILE_SIZE,
  MAX_FILES,
  PRODUCT_COLUMNS,
  REFERENCE_STALE_MS,
  getFinancialYear,
  invoiceDuplicateKey,
  normalized,
  readFileAsDataUrl,
  runPool,
  toNumber,
} from "@/features/documents/bulk-import/bulk-import-utils";
import type { ExtractedInvoice, ImportFile } from "@/features/documents/bulk-import/types";

export function useBulkImport() {
  const runExtract = useServerFn(extractInvoicePdfBulk);
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [files, setFiles] = useState<ImportFile[]>([]);
  const [processing, setProcessing] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  const customerResolutionCacheRef = useRef(new Map<string, Promise<any>>());

  const { data: customers = [] } = useQuery({
    queryKey: ["customers-list"],
    staleTime: REFERENCE_STALE_MS,
    queryFn: async () => {
      const { data, error } = await supabase.from("customers").select(CUSTOMER_COLUMNS);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: products = [] } = useQuery({
    queryKey: ["products-list"],
    staleTime: REFERENCE_STALE_MS,
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select(PRODUCT_COLUMNS);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: existingInvoices = [] } = useQuery({
    queryKey: ["bulk-import-existing-invoice-numbers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select("invoice_number, invoice_date")
        .not("invoice_number", "is", null);
      if (error) throw error;
      return data ?? [];
    },
  });
  const existingKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const invoice of existingInvoices) {
      const key = invoiceDuplicateKey(invoice.invoice_number, invoice.invoice_date);
      if (key) keys.add(key);
    }
    return keys;
  }, [existingInvoices]);

  const latest = useRef({ customers, products, userId: user?.id, existingKeys, runExtract });
  latest.current = { customers, products, userId: user?.id, existingKeys, runExtract };

  const filesRef = useRef(files);
  filesRef.current = files;

  const updateFile = useCallback((id: string, patch: Partial<ImportFile>) => {
    setFiles((current) => current.map((file) => (file.id === id ? { ...file, ...patch } : file)));
  }, []);

  const checkDuplicates = useCallback((list: ImportFile[]) => {
    const existing = latest.current.existingKeys;
    const seen = new Set<string>();

    return list.map((file) => {
      const key = invoiceDuplicateKey(file.data?.invoice_number, file.data?.invoice_date);
      const duplicate = !!key && (existing.has(key) || seen.has(key));
      if (key) seen.add(key);
      return { ...file, duplicate };
    });
  }, []);

  const updateExtractedField = useCallback(
    (id: string, field: keyof ExtractedInvoice, value: unknown) => {
      const affectsDuplicates = field === "invoice_number" || field === "invoice_date";

      setFiles((current) => {
        const next = current.map((file) =>
          file.id === id ? { ...file, data: { ...file.data, [field]: value } } : file,
        );
        return affectsDuplicates ? checkDuplicates(next) : next;
      });
    },
    [checkDuplicates],
  );

  const updateItem = useCallback(
    (fileId: string, itemIndex: number, field: keyof LineItem, value: string | number) => {
      setFiles((current) =>
        current.map((file) =>
          file.id === fileId
            ? {
                ...file,
                items: file.items.map((item, index) =>
                  index === itemIndex ? { ...item, [field]: value } : item,
                ),
              }
            : file,
        ),
      );
    },
    [],
  );

  const addItem = useCallback((fileId: string) => {
    setFiles((current) =>
      current.map((file) =>
        file.id === fileId
          ? { ...file, items: [...file.items, emptyItem(file.items.length + 1)] }
          : file,
      ),
    );
  }, []);

  const removeItem = useCallback((fileId: string, itemIndex: number) => {
    setFiles((current) =>
      current.map((file) =>
        file.id === fileId
          ? { ...file, items: file.items.filter((_, i) => i !== itemIndex) }
          : file,
      ),
    );
  }, []);

  const removeFile = useCallback((id: string) => {
    setFiles((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const extractFile = useCallback(
    async (entry: ImportFile) => {
      updateFile(entry.id, { status: "processing", error: undefined });

      try {
        const fileData = await readFileAsDataUrl(entry.file);

        const result = (await latest.current.runExtract({
          data: { fileData, fileName: entry.file.name },
        })) as ExtractedInvoice;

        const items = (result.items ?? []).map((item, index) => ({
          ...emptyItem(index + 1),
          description: item.description ?? "",
          quantity: toNumber(item.quantity, 1),
          uom: item.uom ?? "PCS",
          unit_rate: toNumber(item.unit_rate),
          tax_pct: toNumber(item.tax_pct, 18),
          discount_mode: "pct" as const,
          discount_value: toNumber(item.discount_pct),
          hsn_code: item.hsn_code ?? "",
        }));

        setFiles((current) =>
          checkDuplicates(
            current.map((file) =>
              file.id === entry.id
                ? {
                    ...file,
                    status: "success" as const,
                    data: result,
                    items,
                    customerName: result.customer_name ?? "",
                    customerCompany: result.company_name ?? "",
                    customerAddress: result.customer_address ?? "",
                    customerGst: result.gst_number ?? "",
                  }
                : file,
            ),
          ),
        );
      } catch (error) {
        updateFile(entry.id, {
          status: "error",
          error: error instanceof Error ? error.message : "Extraction failed.",
        });
      }
    },
    [updateFile, checkDuplicates],
  );

  const handleFilesSelected = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    const remaining = MAX_FILES - filesRef.current.length;

    const additions: ImportFile[] = selected
      .slice(0, remaining)
      .filter((file) => {
        const extension = file.name.split(".").pop()?.toLowerCase();
        return ALLOWED_EXTENSIONS.has(extension ?? "") && file.size <= MAX_FILE_SIZE;
      })
      .map((file) => ({
        id: crypto.randomUUID(),
        file,
        status: "pending" as const,
        items: [],
        customerId: "",
        customerName: "",
        customerCompany: "",
        customerAddress: "",
        customerGst: "",
      }));

    if (additions.length !== selected.length) {
      toast.warning("Some files were skipped. Check the supported formats and 15 MB limit.");
    }

    setFiles((current) => [...current, ...additions]);
    event.target.value = "";
  }, []);

  const startExtraction = useCallback(async () => {
    const queue = files.filter((file) => file.status === "pending");
    if (!queue.length || processing) return;

    setProcessing(true);
    try {
      await runPool(queue, extractFile);
    } finally {
      setProcessing(false);
    }
  }, [files, processing, extractFile]);

  const refreshAll = useCallback(async () => {
    const queue = files.filter((file) => file.status === "error" && !file.saving);

    if (!queue.length || processing || bulkSaving) {
      if (!queue.length && files.length > 0) {
        toast.info("There are no extraction failures to retry.");
      }
      return;
    }

    if (
      !window.confirm(
        `Retry Gemini extraction for ${queue.length} failed document(s)? Successfully extracted invoices and imported invoices will not be changed.`,
      )
    ) {
      return;
    }

    setProcessing(true);
    try {
      await runPool(queue, extractFile);
      toast.success(`Retried extraction for ${queue.length} failed document(s).`);
    } finally {
      setProcessing(false);
    }
  }, [files, processing, bulkSaving, extractFile]);

  const discardAll = useCallback(
    (resetInput?: () => void) => {
      if (!files.length || processing || bulkSaving) return;

      const importedCount = files.filter((file) => file.status === "saved").length;
      const message =
        importedCount > 0
          ? `Discard all ${files.length} document(s) from this page? The ${importedCount} already imported invoice(s) will remain saved in the ERP.`
          : `Discard all ${files.length} document(s) from this import queue?`;

      if (!window.confirm(message)) return;

      setFiles([]);
      resetInput?.();
      toast.success("All documents were removed from the import queue.");
    },
    [files, processing, bulkSaving],
  );

  const approveInvoice = useCallback(
    async (file: ImportFile) => {
      if (!file.data) throw new Error("Invoice extraction is missing.");
      if (!file.data.invoice_number?.trim()) throw new Error("Invoice number is required.");
      if (!file.data.invoice_date) throw new Error("Invoice date is required.");
      if (!getFinancialYear(file.data.invoice_date)) {
        throw new Error("Enter a valid invoice date to determine its financial year.");
      }
      if (!file.customerCompany.trim()) throw new Error("Customer company name is required.");
      if (!file.items.length) throw new Error("Add at least one invoice item.");

      const { customers, products, userId } = latest.current;

      const fileGst = normalized(file.customerGst);
      const fileCompany = normalized(file.customerCompany);
      const fileName = normalized(file.customerCompany || file.customerName);

      const findCustomer = () =>
        customers.find((customer: any) => {
          if (fileGst && normalized(customer.gst_number) === fileGst) return true;
          return (
            !!fileName &&
            (normalized(customer.company_name) === fileName ||
              normalized(customer.customer_name) === fileName)
          );
        });

      const matchedCustomer =
        customers.find((customer: any) => customer.id === file.customerId) ?? findCustomer();
      const cache = customerResolutionCacheRef.current;
      const customerKey = file.customerGst
        ? `gst:${fileGst}`
        : file.customerCompany
          ? `company:${fileCompany}`
          : "";
      let customerPromise = customerKey ? cache.get(customerKey) : undefined;

      if (!customerPromise) {
        customerPromise = resolveCustomer({
          supabase,
          customer: matchedCustomer,
          customers,
          customerText: file.customerName || file.customerCompany,
          custCompany: file.customerCompany,
          custAddress: file.customerAddress,
          custMobile: "",
          custEmail: "",
          custGst: file.customerGst,
          createdBy: userId,
        });
        if (customerKey) cache.set(customerKey, customerPromise);
      }

      let customer: any;
      try {
        customer = await customerPromise;
      } catch (error) {
        if (customerKey && cache.get(customerKey) === customerPromise) cache.delete(customerKey);
        throw error;
      }
      if (customerKey) cache.set(customerKey, Promise.resolve(customer));

      queryClient.setQueryData<any[]>(["customers-list"], (current = []) => {
        const existing = current.find((entry) => entry.id === customer.id);
        if (!existing) return [...current, customer];
        const unchanged = Object.keys(customer).every((k) => existing[k] === customer[k]);
        return unchanged
          ? current
          : current.map((entry) => (entry.id === customer.id ? { ...entry, ...customer } : entry));
      });

      setFiles((current) =>
        current.map((entry) => {
          const entryGst = normalized(entry.customerGst);
          const sameCustomer =
            fileGst && entryGst
              ? fileGst === entryGst
              : !!fileCompany && normalized(entry.customerCompany) === fileCompany;

          return sameCustomer && entry.customerId !== customer.id
            ? { ...entry, customerId: customer.id }
            : entry;
        }),
      );

      const resolvedItems = await resolveProducts({
        supabase,
        items: file.items,
        productTexts: file.items.map((item) => item.description),
        products,
      });

      let net = 0;
      let discount = 0;
      let tax = 0;
      for (const item of resolvedItems) {
        const c = computeItem(item);
        net += c.net;
        discount += c.discount_amount;
        tax += c.tax_amount;
      }

      const freight = toNumber(file.data.freight);
      const packing = toNumber(file.data.packing_charges);
      const other = toNumber(file.data.other_charges);
      const transport = toNumber(file.data.transportation_charges);
      const delivery = toNumber(file.data.delivery_charges);

      const subtotal = net + freight + packing + other + transport + delivery;
      const preRound = subtotal + tax;
      const grand = Math.round(preRound);
      const roundOff = grand - preRound;

      const companyState = await queryClient.fetchQuery({
        queryKey: ["company-state-code"],
        staleTime: REFERENCE_STALE_MS,
        queryFn: async () => {
          const result = await supabase
            .from("company_profile")
            .select("state_code")
            .limit(1)
            .maybeSingle();
          if (result.error) throw result.error;
          return result.data?.state_code ?? null;
        },
      });

      const customerState = customer.state_code;
      const isIGST = !!(customerState && companyState && customerState !== companyState);

      const invoice = {
        invoice_number: file.data.invoice_number.trim(),
        invoice_date: file.data.invoice_date,
        customer_id: customer.id,
        customer_name_snapshot: customer.company_name || customer.customer_name,
        customer_gst_snapshot: customer.gst_number || null,
        customer_address_snapshot: file.customerAddress || customer.billing_address || null,
        po_number: file.data.po_number || null,
        po_date: file.data.po_date || null,
        work_order_number: file.data.work_order_number || null,
        is_igst: isIGST,
        net_value: net,
        discount_amount: discount,
        freight,
        packing_charges: packing,
        other_charges: other,
        subtotal,
        sgst_amount: isIGST ? 0 : tax / 2,
        cgst_amount: isIGST ? 0 : tax / 2,
        igst_amount: isIGST ? tax : 0,
        round_off: roundOff,
        grand_total: grand,
        amount_in_words: amountInWords(grand),
        delivery_mode: file.data.delivery_mode || null,
        payment_terms: file.data.payment_terms || null,
        contact_person: file.customerName || null,
        contact_mobile: null,
        notes: file.data.notes || null,
        transportation_charges: transport,
        delivery_charges: delivery,
        reference_challan_number: file.data.reference_challan_number?.trim() || null,
        reference_challan_date: file.data.reference_challan_dates?.[0] || null,
        reference_challan_dates: file.data.reference_challan_dates ?? [],
      };

      return saveBulkImportedInvoice(invoice, resolvedItems);
    },
    [queryClient],
  );

  const refreshInvoiceQueries = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bulk-import-existing-invoice-numbers"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      ]),
    [queryClient],
  );

  const importOne = useCallback(
    async (file: ImportFile): Promise<boolean> => {
      if (file.status !== "success" || file.duplicate || file.saving) return false;

      updateFile(file.id, { saving: true, error: undefined });

      try {
        await approveInvoice(file);
        updateFile(file.id, { status: "saved", saving: false });
        toast.success(`Invoice ${file.data?.invoice_number} imported.`);
        return true;
      } catch (error) {
        updateFile(file.id, {
          saving: false,
          error: error instanceof Error ? error.message : "Import failed.",
        });
        return false;
      }
    },
    [updateFile, approveInvoice],
  );

  const approveOne = useCallback(
    async (file: ImportFile) => {
      if (await importOne(file)) await refreshInvoiceQueries();
    },
    [importOne, refreshInvoiceQueries],
  );

  const approveAll = async () => {
    const eligible = files.filter(
      (file) => file.status === "success" && !file.duplicate && !file.saving,
    );

    if (!eligible.length || bulkSaving) return;

    setBulkSaving(true);

    try {
      let importedAny = false;
      for (const file of eligible) {
        if (await importOne(file)) importedAny = true;
      }
      if (importedAny) await refreshInvoiceQueries();
    } finally {
      setBulkSaving(false);
    }
  };

  const stats = useMemo(() => {
    const s = {
      total: files.length,
      extracted: 0,
      failed: 0,
      saved: 0,
      duplicates: 0,
      pending: 0,
      retryable: 0,
    };
    for (const file of files) {
      if (file.status === "success") s.extracted++;
      else if (file.status === "error") {
        s.failed++;
        if (!file.saving) s.retryable++;
      } else if (file.status === "saved") s.saved++;
      else if (file.status === "pending") s.pending++;
      if (file.duplicate) s.duplicates++;
    }
    return s;
  }, [files]);

  return {
    files,
    processing,
    bulkSaving,
    stats,
    customers,
    updateFile,
    updateExtractedField,
    updateItem,
    addItem,
    removeItem,
    removeFile,
    extractFile,
    approveOne,
    handleFilesSelected,
    startExtraction,
    refreshAll,
    discardAll,
    approveAll,
  };
}
