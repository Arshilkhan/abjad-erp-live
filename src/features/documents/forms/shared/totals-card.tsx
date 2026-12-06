import { memo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { amountInWords, formatINR } from "@/lib/format";
import { Row, ChargeRow } from "./totals-section";
import type { useInvoiceConfig } from "@/lib/invoice-config";

type InvoiceConfigFn = ReturnType<typeof useInvoiceConfig>["cfg"];

interface TotalsCardProps {
  hidden: boolean;
  showTaxes: boolean;
  isIGST: boolean;
  isTaxInvoice: boolean;
  cfg: InvoiceConfigFn;
  totals: { net: number; tax: number; subtotal: number; grand: number; round_off: number };
  freight: number;
  packing: number;
  otherCharges: number;
  transportCharges: number;
  deliveryCharges: number;
  setFreight: (v: number) => void;
  setPacking: (v: number) => void;
  setOtherCharges: (v: number) => void;
  setTransportCharges: (v: number) => void;
  setDeliveryCharges: (v: number) => void;
}

export const TotalsCard = memo(function TotalsCard({
  hidden,
  showTaxes,
  isIGST,
  isTaxInvoice,
  cfg,
  totals,
  freight,
  packing,
  otherCharges,
  transportCharges,
  deliveryCharges,
  setFreight,
  setPacking,
  setOtherCharges,
  setTransportCharges,
  setDeliveryCharges,
}: TotalsCardProps) {
  const halfTax = totals.tax / 2;
  return (
    <Card className={hidden ? "hidden" : undefined}>
      <CardHeader>
        <CardTitle className="text-base">Totals</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <Row label="Net Value" value={formatINR(totals.net)} />
        <ChargeRow
          config={cfg("freight_charges")}
          fallbackLabel="Freight"
          value={freight}
          onChange={setFreight}
        />
        {isTaxInvoice && (
          <>
            <ChargeRow
              config={cfg("transportation_charges")}
              fallbackLabel="Transportation Charges"
              value={transportCharges}
              onChange={setTransportCharges}
            />
            <ChargeRow
              config={cfg("delivery_charges")}
              fallbackLabel="Delivery Charges"
              value={deliveryCharges}
              onChange={setDeliveryCharges}
            />
          </>
        )}
        <ChargeRow
          config={cfg("packing_charges")}
          fallbackLabel="Packing & Forwarding"
          value={packing}
          onChange={setPacking}
        />
        <ChargeRow
          config={cfg("other_charges")}
          fallbackLabel="Other Charges"
          value={otherCharges}
          onChange={setOtherCharges}
        />
        <div className="border-t pt-2">
          <Row label="Subtotal" value={formatINR(totals.subtotal)} />
          {showTaxes &&
            (isIGST ? (
              <Row label="IGST" value={formatINR(totals.tax)} />
            ) : (
              <>
                <Row label="CGST" value={formatINR(halfTax)} />
                <Row label="SGST" value={formatINR(halfTax)} />
              </>
            ))}
          <Row label="Round Off" value={formatINR(totals.round_off)} />
        </div>
        <div className="flex items-center justify-between border-t pt-2 text-base font-bold">
          <span>Grand Total</span>
          <span className="tabular-nums">{formatINR(totals.grand)}</span>
        </div>
        <p className="pt-1 text-xs italic text-muted-foreground">{amountInWords(totals.grand)}</p>
      </CardContent>
    </Card>
  );
});
