import { emptyItem, type LineItem } from "./types";

type Setter<T> = (value: T) => void;

type ExistingDocumentItem = Record<string, unknown>;

interface ExistingDocument {
  invoice: Record<string, unknown>;
  items: ExistingDocumentItem[];
}

interface HydrateDocumentFormArgs {
  existing: ExistingDocument;
  isChallan: boolean;
  isTaxInvoice: boolean;
  showPaymentTerms: boolean;

  setCustomerId: Setter<string>;
  setCustomerText: Setter<string>;
  setInvoiceDate: Setter<string>;
  setDocumentNumber: Setter<string>;

  setPoNumber: Setter<string>;
  setPoDate: Setter<string>;
  setReferenceChallanNumber: Setter<string>;
  setReferenceChallanDates: Setter<string[]>;

  setChallanNumber: Setter<string>;
  setChallanDates: Setter<string[]>;

  setWorkOrder: Setter<string>;

  setFreight: Setter<number>;
  setPacking: Setter<number>;
  setOtherCharges: Setter<number>;
  setTransportCharges: Setter<number>;
  setDeliveryCharges: Setter<number>;

  setDeliveryMode: Setter<string>;
  setPaymentTerms: Setter<string>;
  setNotes: Setter<string>;
  setMovementReason: Setter<string>;
  setTransporterName: Setter<string>;
  setPlaceOfDispatch: Setter<string>;
  setPlaceOfDelivery: Setter<string>;

  setItems: Setter<LineItem[]>;
  setProductTexts: Setter<string[]>;
}

const asString = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const asNumber = (value: unknown, fallback: number): number =>
  Number(value ?? fallback);

const asStringArrayOrLegacyDate = (
  dates: unknown,
  legacyDate: unknown,
): string[] =>
  ((Array.isArray(dates) ? dates : null) as string[] | null) ??
  (typeof legacyDate === "string" && legacyDate ? [legacyDate] : []);

export function hydrateDocumentForm({
  existing,
  isChallan,
  isTaxInvoice,
  showPaymentTerms,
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
}: HydrateDocumentFormArgs): void {
  const inv = existing.invoice;

  setCustomerId(asString(inv.customer_id));
  setCustomerText(asString(inv.customer_name_snapshot));
  setInvoiceDate(asString(inv.invoice_date));

  if (!isChallan) {
    setDocumentNumber(asString(inv.invoice_number));
  }

  if (isTaxInvoice) {
    setPoNumber(asString(inv.po_number));
    setPoDate(asString(inv.po_date));
    setReferenceChallanNumber(asString(inv.reference_challan_number));
    setReferenceChallanDates(
      asStringArrayOrLegacyDate(
        inv.reference_challan_dates,
        inv.reference_challan_date,
      ),
    );
  }

  if (isChallan) {
    setChallanNumber(asString(inv.challan_number));
    setChallanDates(
      asStringArrayOrLegacyDate(inv.challan_dates, inv.challan_date),
    );
  }

  setWorkOrder(asString(inv.work_order_number));

  if (showPaymentTerms) {
    setFreight(asNumber(inv.freight, 0));
    setPacking(asNumber(inv.packing_charges, 0));
    setOtherCharges(asNumber(inv.other_charges, 0));

    if (isTaxInvoice) {
      setTransportCharges(asNumber(inv.transportation_charges, 0));
      setDeliveryCharges(asNumber(inv.delivery_charges, 0));
    }
  }

  setDeliveryMode(asString(inv.delivery_mode));
  setPaymentTerms(asString(inv.payment_terms));
  setNotes(asString(inv.notes));
  setMovementReason(asString(inv.movement_reason, "Delivery / Supply"));
  setTransporterName(asString(inv.transporter_name));
  setPlaceOfDispatch(asString(inv.place_of_dispatch));
  setPlaceOfDelivery(asString(inv.place_of_delivery));

  if (existing.items.length) {
    const nextItems: LineItem[] = [];
    const nextTexts: string[] = [];

    existing.items.forEach((it, i) => {
      nextItems.push({
        sr_no: asNumber(it.sr_no, i + 1),
        product_id: typeof it.product_id === "string" ? it.product_id : null,
        hsn_code: asString(it.hsn_code),
        description: asString(it.description),
        quantity: asNumber(it.quantity, 1),
        uom: asString(it.uom, "NOS"),
        unit_rate: isChallan ? 0 : asNumber(it.unit_rate, 0),
        discount_mode: "pct",
        discount_value: isChallan ? 0 : asNumber(it.discount_pct, 0),
        tax_pct: isChallan ? 0 : asNumber(it.tax_pct, 18),
        serial_batch_number: asString(it.serial_batch_number),
      });

      nextTexts.push(asString(it.description));
    });

    setItems(nextItems);
    setProductTexts(nextTexts);
  } else {
    setItems([emptyItem(1)]);
    setProductTexts([""]);
  }
}
