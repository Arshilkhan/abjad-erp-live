import { useState } from "react";

export type POLine = {
  product_id: string | null;
  product_name: string;
  description: string;
  hsn: string;
  qty: number;
  rate: number;
  tax_pct: number;
};

export type POVendor = Record<string, any>;

export const emptyLine = (): POLine => ({
  product_id: null,
  product_name: "",
  description: "",
  hsn: "",
  qty: 1,
  rate: 0,
  tax_pct: 18,
});

export function usePOForm(
  vendors: POVendor[],
  products: Array<Record<string, any>>,
) {
  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState(new Date().toISOString().slice(0, 10));
  const [expected, setExpected] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [vendor, setVendor] = useState<POVendor>({});
  const [isIgst, setIsIgst] = useState(false);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<POLine[]>([emptyLine()]);
  const [saving, setSaving] = useState(false);

  const setVendorValue = (key: string, value: any) =>
    setVendor((current) => ({ ...current, [key]: value }));

  const isNewVendor = !vendorId && !!(vendor.vendor_name ?? "").trim();

  const pickVendor = (id: string) => {
    const selected = vendors.find((item: any) => item.id === id);
    if (!selected) return;
    setVendorId(selected.id);
    setVendor({ ...selected });
  };

  const addLine = () => setLines((current) => [...current, emptyLine()]);
  const removeLine = (index: number) =>
    setLines((current) => current.filter((_, rowIndex) => rowIndex !== index));

  const setLine = (index: number, key: keyof POLine, value: any) =>
    setLines((current) =>
      current.map((line, rowIndex) =>
        rowIndex === index ? { ...line, [key]: value } : line,
      ),
    );

  const changeProductName = (index: number, value: string) =>
    setLines((current) =>
      current.map((line, rowIndex) =>
        rowIndex === index
          ? { ...line, product_name: value, product_id: null }
          : line,
      ),
    );

  const selectProduct = (index: number, productId: string, label: string) => {
    const product: any = products.find((item: any) => item.id === productId);
    setLines((current) =>
      current.map((line, rowIndex) =>
        rowIndex === index
          ? {
              ...line,
              product_id: productId,
              product_name: label,
              description: line.description || (product?.description ?? ""),
              hsn: line.hsn || (product?.hsn_code ?? ""),
              rate: line.rate || Number(product?.purchase_price ?? 0),
              tax_pct:
                product?.gst_percentage != null
                  ? Number(product.gst_percentage)
                  : line.tax_pct,
            }
          : line,
      ),
    );
  };

  const netValue = lines.reduce(
    (total, line) => total + Number(line.qty) * Number(line.rate),
    0,
  );
  const totalTax = lines.reduce(
    (total, line) =>
      total +
      (Number(line.qty) * Number(line.rate) * Number(line.tax_pct)) / 100,
    0,
  );
  const sgst = isIgst ? 0 : totalTax / 2;
  const cgst = isIgst ? 0 : totalTax / 2;
  const igst = isIgst ? totalTax : 0;
  const rawTotal = netValue + totalTax;
  const rounded = Math.round(rawTotal);
  const roundOff = rounded - rawTotal;

  const resetForm = () => {
    setPoNumber("");
    setNotes("");
    setVendorId("");
    setVendor({});
    setLines([emptyLine()]);
  };

  return {
    poNumber, setPoNumber,
    poDate, setPoDate,
    expected, setExpected,
    vendorId, setVendorId,
    vendor, setVendor,
    setVendorValue,
    isIgst, setIsIgst,
    notes, setNotes,
    lines, setLines,
    saving, setSaving,
    isNewVendor,
    pickVendor,
    addLine,
    removeLine,
    setLine,
    changeProductName,
    selectProduct,
    netValue,
    totalTax,
    sgst,
    cgst,
    igst,
    rounded,
    roundOff,
    resetForm,
  };
}
