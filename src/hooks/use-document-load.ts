import { useEffect } from "react";
import { emptyItem, type LineItem } from "@/features/documents/forms/shared/types";

export function useDocumentLoad(args: any) {
  const {
    existing,
    hydratedRef,
    isChallan,
    isTaxInvoice,
    formConfig,
    customer,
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
  } = args;

  useEffect(() => {
    if (!existing || hydratedRef.current) return;
    hydratedRef.current = true;
    const inv = existing.invoice as Record<string, any>;
    setCustomerId(inv.customer_id ?? "");
    setCustomerText(inv.customer_name_snapshot ?? "");
    setInvoiceDate(inv.invoice_date);
    if (!isChallan) setDocumentNumber(inv.invoice_number ?? "");
    if (isTaxInvoice) {
      setPoNumber(inv.po_number ?? "");
      setPoDate(inv.po_date ?? "");
      setReferenceChallanNumber(inv.reference_challan_number ?? "");
      setReferenceChallanDates(
        (inv.reference_challan_dates as string[] | null) ??
          (inv.reference_challan_date ? [inv.reference_challan_date] : []),
      );
    }
    if (isChallan) {
      setChallanNumber(inv.challan_number ?? "");
      setChallanDates(
        (inv.challan_dates as string[] | null) ?? (inv.challan_date ? [inv.challan_date] : []),
      );
    }
    setWorkOrder(inv.work_order_number ?? "");
    if (formConfig.showPaymentTerms) {
      setFreight(Number(inv.freight ?? 0));
      setPacking(Number(inv.packing_charges ?? 0));
      setOtherCharges(Number(inv.other_charges ?? 0));
      if (isTaxInvoice) {
        setTransportCharges(Number(inv.transportation_charges ?? 0));
        setDeliveryCharges(Number(inv.delivery_charges ?? 0));
      }
    }
    setDeliveryMode(inv.delivery_mode ?? "");
    setPaymentTerms(inv.payment_terms ?? "");
    setNotes(inv.notes ?? "");
    setMovementReason(inv.movement_reason ?? "Delivery / Supply");
    setTransporterName(inv.transporter_name ?? "");
    setPlaceOfDispatch(inv.place_of_dispatch ?? "");
    setPlaceOfDelivery(inv.place_of_delivery ?? "");
    if (existing.items.length) {
      const nextItems: LineItem[] = [];
      const nextTexts: string[] = [];
      existing.items.forEach((it: any, i: number) => {
        nextItems.push({
          sr_no: it.sr_no ?? i + 1,
          product_id: it.product_id,
          hsn_code: it.hsn_code ?? "",
          description: it.description ?? "",
          quantity: Number(it.quantity ?? 1),
          uom: it.uom ?? "NOS",
          unit_rate: isChallan ? 0 : Number(it.unit_rate ?? 0),
          discount_mode: "pct" as const,
          discount_value: isChallan ? 0 : Number(it.discount_pct ?? 0),
          tax_pct: isChallan ? 0 : Number(it.tax_pct ?? 18),
          serial_batch_number: it.serial_batch_number ?? "",
        });
        nextTexts.push(it.description ?? "");
      });
      setItems(nextItems);
      setProductTexts(nextTexts);
    } else {
      setItems([emptyItem(1)]);
      setProductTexts([""]);
    }
  }, [existing]);

  useEffect(() => {
    if (!customer) return;
    setCustomerText(customer.customer_name || customer.company_name || "");
    setCustCompany(customer.company_name ?? "");
    setCustAddress(customer.billing_address ?? "");
    setCustMobile(customer.mobile ?? "");
    setCustEmail(customer.email ?? "");
    setCustGst(customer.gst_number ?? "");
  }, [args.customerId, customer]);
}
