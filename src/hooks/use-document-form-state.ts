import { useCallback, useRef, useState } from "react";
import { emptyItem, type LineItem } from "@/features/documents/forms/shared/types";

const todayISO = () => new Date().toISOString().slice(0, 10);
const addSortedUnique = (list: string[], value: string) =>
  list.includes(value) ? list : [...list, value].sort();

export function useDocumentFormState() {
  const [items, setItems] = useState<LineItem[]>(() => [emptyItem(1)]);
  const [productTexts, setProductTexts] = useState<string[]>([""]);
  const [invoiceDate, setInvoiceDate] = useState(todayISO);
  const [customerId, setCustomerId] = useState("");
  const [customerText, setCustomerText] = useState("");
  const [custCompany, setCustCompany] = useState("");
  const [custAddress, setCustAddress] = useState("");
  const [custMobile, setCustMobile] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custGst, setCustGst] = useState("");
  const [referenceChallanNumber, setReferenceChallanNumber] = useState("");
  const [referenceChallanDates, setReferenceChallanDates] = useState<string[]>([]);
  const [referenceChallanDateInput, setReferenceChallanDateInput] = useState("");
  const [challanNumber, setChallanNumber] = useState("");
  const [challanDates, setChallanDates] = useState<string[]>([]);
  const [challanDateInput, setChallanDateInput] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const manuallyEditedDocumentNumberRef = useRef(false);
  const hydratedRef = useRef(false);
  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState("");
  const [workOrder, setWorkOrder] = useState("");
  const [freight, setFreight] = useState(0);
  const [packing, setPacking] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);
  const [transportCharges, setTransportCharges] = useState(0);
  const [deliveryCharges, setDeliveryCharges] = useState(0);
  const [deliveryMode, setDeliveryMode] = useState("By Road");
  const [paymentTerms, setPaymentTerms] = useState("30 Days");
  const [notes, setNotes] = useState("");
  const [movementReason, setMovementReason] = useState("Delivery / Supply");
  const [transporterName, setTransporterName] = useState("");
  const [placeOfDispatch, setPlaceOfDispatch] = useState("");
  const [placeOfDelivery, setPlaceOfDelivery] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [pdfName, setPdfName] = useState("");
  const [pdfImported, setPdfImported] = useState(false);

  const handleDocumentNumberChange = useCallback((value: string) => {
    manuallyEditedDocumentNumberRef.current = true;
    setDocumentNumber(value);
  }, []);
  const addChallanDate = useCallback(() => {
    if (!challanDateInput) return;
    setChallanDates((prev) => addSortedUnique(prev, challanDateInput));
    setChallanDateInput("");
  }, [challanDateInput]);
  const addReferenceChallanDate = useCallback(() => {
    if (!referenceChallanDateInput) return;
    setReferenceChallanDates((prev) => addSortedUnique(prev, referenceChallanDateInput));
    setReferenceChallanDateInput("");
  }, [referenceChallanDateInput]);
  const setItem = useCallback((idx: number, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }, []);
  const addItem = useCallback(() => {
    setItems((p) => [...p, emptyItem(p.length + 1)]);
    setProductTexts((p) => [...p, ""]);
  }, []);
  const removeItem = useCallback((idx: number) => {
    setItems((p) => p.filter((_, i) => i !== idx).map((it, i) => ({ ...it, sr_no: i + 1 })));
    setProductTexts((p) => p.filter((_, i) => i !== idx));
  }, []);
  const setProductText = useCallback((idx: number, value: string) => {
    setProductTexts((prev) => prev.map((text, i) => (i === idx ? value : text)));
  }, []);

  return {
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
  };
}
