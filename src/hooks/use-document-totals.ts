import { useMemo } from "react";
import { computeItem, type LineItem } from "@/features/documents/forms/shared/types";

export function useDocumentTotals(args: {
  items: LineItem[];
  freight: number;
  packing: number;
  otherCharges: number;
  transportCharges: number;
  deliveryCharges: number;
}) {
  const { items, freight, packing, otherCharges, transportCharges, deliveryCharges } = args;
  return useMemo(() => {
    let net = 0,
      tax = 0,
      disc = 0;
    for (const it of items) {
      const c = computeItem(it);
      net += c.net;
      tax += c.tax_amount;
      disc += c.discount_amount;
    }
    const subtotal =
      net +
      Number(freight || 0) +
      Number(packing || 0) +
      Number(otherCharges || 0) +
      Number(transportCharges || 0) +
      Number(deliveryCharges || 0);
    const preRound = subtotal + tax;
    const grand = Math.round(preRound);
    return { net, tax, disc, subtotal, grand, round_off: grand - preRound };
  }, [items, freight, packing, otherCharges, transportCharges, deliveryCharges]);
}
