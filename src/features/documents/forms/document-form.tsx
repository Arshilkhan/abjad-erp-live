import {
  salesDocumentConfig,
  type SalesDocumentKind,
} from "@/features/documents/api/sales-documents";
import { useRouter } from "@tanstack/react-router";
import { useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useInvoiceConfig } from "@/lib/invoice-config";
import { ProductLineItems } from "@/features/documents/forms/shared/product-line-items";
import { DocumentDetails } from "@/features/documents/forms/shared/document-details";
import { AdditionalDetails } from "@/features/documents/forms/shared/additional-details";
import { DocumentFormCore } from "@/features/documents/forms/shared/document-form-core";
import { TotalsCard } from "@/features/documents/forms/shared/totals-card";
import { getDocumentFormConfig } from "./shared/document-config";
import { useDocumentFormState } from "@/hooks/use-document-form-state";
import { useDocumentLookups } from "@/hooks/use-document-lookups";
import { useDocumentTotals } from "@/hooks/use-document-totals";
import { useDocumentLoad } from "@/hooks/use-document-load";
import { useDocumentSave } from "@/hooks/use-document-save";

const DOCUMENT_NUMBER_LABELS: Record<string, string> = {
  tax_invoice: "Invoice Number",
  proforma: "Proforma Invoice Number",
  quotation: "Quotation Number",
  credit_note: "Credit Note Number",
  debit_note: "Debit Note Number",
};

const getDocumentNumberLabel = (type: string) => DOCUMENT_NUMBER_LABELS[type] ?? "Document Number";

export interface DocumentFormProps {
  editId?: string;
  importMode?: boolean;
  documentType?: SalesDocumentKind;
}

export function DocumentForm({
  editId,
  importMode,
  documentType = "tax_invoice",
}: DocumentFormProps) {
  const formConfig = getDocumentFormConfig(documentType);
  const docCfg = salesDocumentConfig(documentType);
  const docTable = docCfg.table as "invoices";
  const docItemsTable = docCfg.itemsTable as "invoice_items";
  const { isTaxInvoice, isChallan, isNote } = formConfig;
  const isEdit = !!editId;
  const router = useRouter();
  const { cfg } = useInvoiceConfig();
  const state = useDocumentFormState();
  const {
    items,
    setItems,
    productTexts,
    setProductTexts,
    invoiceDate,
    setInvoiceDate,
    customerId,
    setCustomerId,
    customerText,
    setCustomerText,
    custCompany,
    setCustCompany,
    custAddress,
    setCustAddress,
    custMobile,
    setCustMobile,
    custEmail,
    setCustEmail,
    custGst,
    setCustGst,
    referenceChallanNumber,
    setReferenceChallanNumber,
    referenceChallanDates,
    setReferenceChallanDates,
    referenceChallanDateInput,
    setReferenceChallanDateInput,
    challanNumber,
    setChallanNumber,
    challanDates,
    setChallanDates,
    challanDateInput,
    setChallanDateInput,
    documentNumber,
    setDocumentNumber,
    manuallyEditedDocumentNumberRef,
    hydratedRef,
    poNumber,
    setPoNumber,
    poDate,
    setPoDate,
    workOrder,
    setWorkOrder,
    freight,
    setFreight,
    packing,
    setPacking,
    otherCharges,
    setOtherCharges,
    transportCharges,
    setTransportCharges,
    deliveryCharges,
    setDeliveryCharges,
    deliveryMode,
    setDeliveryMode,
    paymentTerms,
    setPaymentTerms,
    notes,
    setNotes,
    movementReason,
    setMovementReason,
    transporterName,
    setTransporterName,
    placeOfDispatch,
    setPlaceOfDispatch,
    placeOfDelivery,
    setPlaceOfDelivery,
    extracting,
    setExtracting,
    pdfName,
    setPdfName,
    pdfImported,
    setPdfImported,
    handleDocumentNumberChange,
    addChallanDate,
    addReferenceChallanDate,
    setItem,
    addItem,
    removeItem,
    setProductText,
  } = state;

  const lookups = useDocumentLookups({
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
  });
  const { customers, products, settings, company, existing, customer, isIGST, productById } =
    lookups;
  useDocumentLoad({
    existing,
    hydratedRef,
    isChallan,
    isTaxInvoice,
    formConfig,
    customer,
    customerId,
    setCustomerId,
    setCustomerText,
    setInvoiceDate,
    setDocumentNumber,
    setPoNumber,
    setPoDate,
    setReferenceChallanNumber,
    setReferenceChallanDates,
    setChallanNumber,
    setChallanDates,
    setWorkOrder,
    setFreight,
    setPacking,
    setOtherCharges,
    setTransportCharges,
    setDeliveryCharges,
    setDeliveryMode,
    setPaymentTerms,
    setNotes,
    setMovementReason,
    setTransporterName,
    setPlaceOfDispatch,
    setPlaceOfDelivery,
    setItems,
    setProductTexts,
    setCustCompany,
    setCustAddress,
    setCustMobile,
    setCustEmail,
    setCustGst,
  });
  const applyProduct = useCallback(
    (idx: number, pid: string) => {
      const product: any = productById.get(pid);
      if (!product) return;
      setItem(idx, {
        product_id: product.id,
        hsn_code: product.hsn_code ?? "",
        description: product.product_name,
        unit_rate: Number(product.selling_price ?? 0),
        uom: product.unit ?? "NOS",
        tax_pct: Number(product.gst_percentage ?? 18),
      });
    },
    [productById, setItem],
  );
  const totals = useDocumentTotals({
    items,
    freight,
    packing,
    otherCharges,
    transportCharges,
    deliveryCharges,
  });
  const { save, saveDraft, saveAndSend, handlePdf } = useDocumentSave({
    documentType,
    manuallyEditedDocumentNumberRef,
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
  });
  // Back always returns to this document type's section, wherever the user came from.
  const goBack = useCallback(
    () => router.navigate({ to: docCfg.panelPath }),
    [router, docCfg.panelPath],
  );
  const lowerLabel = docCfg.label.toLowerCase();
  const title = isEdit
    ? `Edit ${docCfg.label}${(existing?.invoice as any)?.invoice_number ? ` — ${(existing?.invoice as any)?.invoice_number}` : ""}`
    : importMode
      ? "Import Invoice"
      : `New ${docCfg.label}`;
  const description = importMode
    ? "Record an invoice that was created outside the software. It'll be tagged 'Imported' and behaves like a normal invoice."
    : isEdit
      ? `Update ${lowerLabel} details.`
      : isTaxInvoice
        ? "Create a GST tax invoice. Field visibility and mandatory rules follow your Settings."
        : `Create a ${lowerLabel}.`;

  return (
    <DocumentFormCore
      header={
        <PageHeader
          title={title}
          description={description}
          actions={
            <div className="flex gap-2">
              <Button variant="outline" onClick={goBack}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Back
              </Button>
              <Button variant="outline" onClick={saveDraft} disabled={save.isPending}>
                Save Draft
              </Button>
              <Button onClick={saveAndSend} disabled={save.isPending}>
                {save.isPending ? "Saving…" : isEdit ? "Save Changes" : "Save & Send"}
              </Button>
            </div>
          }
        />
      }
      details={
        <DocumentDetails
          isNote={isNote}
          referenceChallanNumber={referenceChallanNumber}
          referenceChallanDates={referenceChallanDates}
          referenceChallanDateInput={referenceChallanDateInput}
          setReferenceChallanDateInput={setReferenceChallanDateInput}
          setReferenceChallanDates={setReferenceChallanDates}
          addReferenceChallanDate={addReferenceChallanDate}
          setReferenceChallanNumber={setReferenceChallanNumber}
          isChallan={isChallan}
          isEdit={isEdit}
          isTaxInvoice={isTaxInvoice}
          isIGST={isIGST}
          docLabel={docCfg.label}
          customers={customers}
          settings={settings}
          customerId={customerId}
          customerText={customerText}
          custCompany={custCompany}
          custAddress={custAddress}
          custMobile={custMobile}
          custEmail={custEmail}
          custGst={custGst}
          invoiceDate={invoiceDate}
          movementReason={movementReason}
          challanNumber={challanNumber}
          challanDates={challanDates}
          challanDateInput={challanDateInput}
          workOrder={workOrder}
          extracting={extracting}
          pdfName={pdfName}
          pdfImported={pdfImported}
          setCustomerId={setCustomerId}
          setCustomerText={setCustomerText}
          setCustCompany={setCustCompany}
          setCustAddress={setCustAddress}
          setCustMobile={setCustMobile}
          setCustEmail={setCustEmail}
          setCustGst={setCustGst}
          setInvoiceDate={setInvoiceDate}
          setMovementReason={setMovementReason}
          setChallanNumber={setChallanNumber}
          setChallanDateInput={setChallanDateInput}
          setWorkOrder={setWorkOrder}
          setChallanDates={setChallanDates}
          addChallanDate={addChallanDate}
          handlePdf={handlePdf}
          documentNumber={documentNumber}
          setDocumentNumber={handleDocumentNumberChange}
          poNumber={poNumber}
          setPoNumber={setPoNumber}
          poDate={poDate}
          setPoDate={setPoDate}
          documentNumberLabel={getDocumentNumberLabel(documentType)}
        />
      }
      items={
        <ProductLineItems
          items={items}
          productTexts={productTexts}
          products={products}
          isChallan={isChallan}
          setItem={setItem}
          setProductText={setProductText}
          applyProduct={applyProduct}
          removeItem={removeItem}
          addItem={addItem}
        />
      }
      additionalDetails={
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <AdditionalDetails
            showPaymentTerms={formConfig.showPaymentTerms}
            showTransportDetails={formConfig.showTransportDetails}
            isEdit={isEdit}
            showDelivery={settings?.show_delivery}
            deliveryMode={deliveryMode}
            paymentTerms={paymentTerms}
            transporterName={transporterName}
            placeOfDispatch={placeOfDispatch}
            placeOfDelivery={placeOfDelivery}
            notes={notes}
            setDeliveryMode={setDeliveryMode}
            setPaymentTerms={setPaymentTerms}
            setTransporterName={setTransporterName}
            setPlaceOfDispatch={setPlaceOfDispatch}
            setPlaceOfDelivery={setPlaceOfDelivery}
            setNotes={setNotes}
          />

          <TotalsCard
            hidden={!formConfig.showPricing}
            showTaxes={formConfig.showTaxes}
            isIGST={isIGST}
            isTaxInvoice={isTaxInvoice}
            cfg={cfg}
            totals={totals}
            freight={freight}
            packing={packing}
            otherCharges={otherCharges}
            transportCharges={transportCharges}
            deliveryCharges={deliveryCharges}
            setFreight={setFreight}
            setPacking={setPacking}
            setOtherCharges={setOtherCharges}
            setTransportCharges={setTransportCharges}
            setDeliveryCharges={setDeliveryCharges}
          />
        </div>
      }
    />
  );
}
