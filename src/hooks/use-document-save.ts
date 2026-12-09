import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { extractInvoicePdf } from "@/lib/invoice-pdf.functions";
import { sendInvoiceEmail } from "@/lib/invoice-email.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/auth-context";
import { toast } from "sonner";
import { logInvoiceEvent } from "@/features/documents/api/invoice-history";
import { buildDocumentPayload } from "@/features/documents/forms/shared/document-payload";
import { saveDocument } from "@/features/documents/forms/shared/save-document";
import {
  resolveCustomer,
  resolveProducts,
} from "@/features/documents/forms/shared/resolve-document-data";
import { importInvoicePdf } from "@/features/documents/forms/shared/pdf-import";
import {
  ATOMIC_DOCUMENT_KINDS,
  saveDocumentAtomic,
  type SavedDocument,
} from "@/features/documents/forms/shared/save-document-atomic";

export function useDocumentSave(args: any) {
  const {
    documentType,
    docCfg,
    docTable,
    docItemsTable,
    formConfig,
    isNote,
    isChallan,
    isTaxInvoice,
    isIGST,
    isEdit,
    editId,
    importMode,
    pdfImported,
    cfg,
    invoiceDate,
    customerId,
    customerText,
    custCompany,
    custAddress,
    custMobile,
    custEmail,
    custGst,
    settings,
    challanNumber,
    documentNumber,
    items,
    productTexts,
    workOrder,
    deliveryMode,
    notes,
    referenceChallanNumber,
    referenceChallanDates,
    poNumber,
    poDate,
    challanDates,
    movementReason,
    transporterName,
    placeOfDispatch,
    placeOfDelivery,
    totals,
    freight,
    packing,
    otherCharges,
    transportCharges,
    deliveryCharges,
    paymentTerms,
    customer,
    customers,
    products,
    setReferenceChallanNumber,
    setReferenceChallanDates,
    setPoNumber,
    setPoDate,
    setCustAddress,
    setDocumentNumber,
    setPdfName,
    setPdfImported,
    setExtracting,
    setCustomerId,
    setCustomerText,
    setCustCompany,
    setCustMobile,
    setCustEmail,
    setCustGst,
    setInvoiceDate,
    setWorkOrder,
    setFreight,
    setPacking,
    setOtherCharges,
    setDeliveryMode,
    setPaymentTerms,
    setNotes,
    setItems,
    setProductTexts,
    setExtracting: _setExtracting,
  } = args;
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user, canPerform } = useAuth();
  const runExtract = useServerFn(extractInvoicePdf);
  const sendEmail = useServerFn(sendInvoiceEmail);

  const save = useMutation({
    mutationFn: async (status: "draft" | "sent") => {
      if (!isEdit && !canPerform(documentType, "create"))
        throw new Error(`You do not have permission to create ${docCfg.label}.`);
      const nameTyped = customerText.trim();
      if (!custCompany.trim()) throw new Error("Please enter a company name");
      if (settings?.mandatory_gst_number && !custGst.trim())
        throw new Error("Customer GST Number is mandatory");
      if (isChallan && settings?.mandatory_challan_number && !challanNumber)
        throw new Error("Challan Number is mandatory");
      if (!isChallan && !documentNumber.trim())
        throw new Error(`${docCfg.label} Number is mandatory`);
      if (formConfig.showPaymentTerms) {
        const requireCharge = (key: string, val: number) => {
          const c = cfg(key);
          if (c.visible && c.mandatory && !Number(val))
            throw new Error(`${c.label || key} is mandatory`);
        };
        requireCharge("freight_charges", freight);
        requireCharge("packing_charges", packing);
        requireCharge("other_charges", otherCharges);
        if (isTaxInvoice) {
          requireCharge("transportation_charges", transportCharges);
          requireCharge("delivery_charges", deliveryCharges);
        }
      }
      if (items.length === 0) throw new Error("Add at least one item");
      const buildPayload = (resolved: {
        id: string;
        name: string;
        gst: string | null;
        address: string | null;
      }) =>
        buildDocumentPayload({
          isNote,
          invoiceType: documentType,
          invoiceDate,
          customerId: resolved.id,
          customerName: resolved.name,
          customerGst: resolved.gst,
          customerAddress: resolved.address,
          workOrder,
          deliveryMode,
          contactPerson: nameTyped,
          contactMobile: custMobile,
          notes,
          status,
          referenceChallanNumber,
          referenceChallanDates,
          isChallan,
          isTaxInvoice,
          isIGST,
          challanNumber,
          documentNumber,
          poNumber,
          poDate,
          challanDates,
          movementReason,
          transporterName,
          placeOfDispatch,
          placeOfDelivery,
          totals,
          freight,
          packing,
          otherCharges,
          transportCharges,
          deliveryCharges,
          paymentTerms,
        });
      if (ATOMIC_DOCUMENT_KINDS.has(documentType)) {
        return saveDocumentAtomic({
          supabase,
          documentType,
          editId,
          payload: buildPayload({
            id: "",
            name: custCompany,
            gst: custGst || null,
            address: custAddress || null,
          }),
          items,
          productTexts,
          customer: {
            id: customerId,
            name: customerText,
            company: custCompany,
            address: custAddress,
            mobile: custMobile,
            email: custEmail,
            gst: custGst,
          },
          isChallan,
          imported: !!(isTaxInvoice && (importMode || pdfImported)),
        });
      }
      const [cust, resolvedItems] = await Promise.all([
        resolveCustomer({
          supabase,
          customer,
          customers,
          customerText,
          custCompany,
          custAddress,
          custMobile,
          custEmail,
          custGst,
          createdBy: user?.id,
        }),
        resolveProducts({ supabase, items, productTexts, products }),
      ]);
      const payload = buildPayload({
        id: cust.id,
        name: cust.company_name || cust.customer_name,
        gst: cust.gst_number,
        address: custAddress.trim() || cust.billing_address,
      });
      return saveDocument({
        supabase,
        documentType,
        docTable,
        docItemsTable,
        payload,
        items: resolvedItems,
        isChallan,
        isEdit,
        editId,
        docPrefix: docCfg.prefix,
        customerName:
          custCompany || cust.company_name || cust.customer_name || customerText || "customer",
        createdBy: user?.id,
        isTaxInvoice,
        importMode,
        pdfImported,
      }) as Promise<SavedDocument>;
    },
    onSuccess: async (inv, status) => {
      qc.invalidateQueries({ queryKey: ["customers-list"] });
      qc.invalidateQueries({ queryKey: ["products-list"] });
      if (isTaxInvoice && !inv.history_logged) {
        const [event, message] = isEdit
          ? (["edited", "Invoice edited"] as const)
          : importMode || pdfImported
            ? (["imported", `Imported invoice ${inv.invoice_number}`] as const)
            : (["created", `Created invoice ${inv.invoice_number}`] as const);
        await logInvoiceEvent(inv.id, event, message);
      }
      toast.success(
        `${docCfg.label} ${inv.invoice_number} ${isEdit ? "updated" : importMode ? "imported" : "created"}`,
      );
      if (status === "sent") {
        try {
          const res: any = await sendEmail({ data: { invoiceId: inv.id, kind: documentType }, });
          if (res?.sent) {
            toast.success(`Invoice emailed to ${res.email}`);
            if (isTaxInvoice)
              await logInvoiceEvent(inv.id, "sent", `Invoice emailed to ${res.email}`, );
          } else if (res?.reason === "no_email") {
            toast.info("Saved. No customer email on file, so nothing was sent.",);
          } else if (res?.reason === "recipient_suppressed") {
            toast.warning("Saved. The customer has unsubscribed from emails.",);
          }
        } catch (err: any) {
          const message = err?.message ?? "";
          const isDomainNotVerified =
            /domain is not verified/i.test(message);
            if (isDomainNotVerified) {
            const currentDomain = window.location.hostname;
            toast.error(
              `Email sending is not configured correctly for your ERP domain "${currentDomain}". Please contact your administrator to verify the email-sending domain at https://resend.com/domains.`,
            );
          } else {
            toast.error(`Invoice saved, but the email could not be sent: ${message || "unknown error"}`,
            );
          }
        }
      }
      nav({ to: "/invoices/$id", params: { id: inv.id }, search: { kind: documentType }, });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const saveDraft = useCallback(() => save.mutate("draft"), [save.mutate]);
  const saveAndSend = useCallback(() => save.mutate("sent"), [save.mutate]);
  const handlePdf = useCallback(
    (file: File) =>
      importInvoicePdf({
        setReferenceChallanNumber,
        setReferenceChallanDates,
        setPoNumber,
        setCustAddress,
        setPoDate,
        file,
        runExtract,
        customers,
        products,
        isTaxInvoice,
        setDocumentNumber,
        setPdfName,
        setPdfImported,
        setExtracting,
        setCustomerId,
        setCustomerText,
        setCustCompany,
        setCustMobile,
        setCustEmail,
        setCustGst,
        setInvoiceDate,
        setWorkOrder,
        setFreight,
        setPacking,
        setOtherCharges,
        setDeliveryMode,
        setPaymentTerms,
        setNotes,
        setItems,
        setProductTexts,
        toast,
      }),
    [runExtract, customers, products, isTaxInvoice],
  );
  return { save, saveDraft, saveAndSend, handlePdf };
}
