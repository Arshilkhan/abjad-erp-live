import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatINR } from "@/lib/format";
import { PurchaseOrderSummaryRow } from "./purchase-order-summary-row";

type Props = {
  notes: string;
  setNotes: (value: string) => void;
  isIgst: boolean;
  netValue: number;
  sgst: number;
  cgst: number;
  igst: number;
  roundOff: number;
  rounded: number;
};

export function POTotalsSection({
  notes,
  setNotes,
  isIgst,
  netValue,
  sgst,
  cgst,
  igst,
  roundOff,
  rounded,
}: Props) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-4">
      <div>
        <Label>Notes</Label>
        <Textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </div>
      <div className="space-y-1 text-sm">
        <PurchaseOrderSummaryRow k="Net Value" v={formatINR(netValue)} />
        {isIgst ? (
          <PurchaseOrderSummaryRow k="IGST" v={formatINR(igst)} />
        ) : (
          <>
            <PurchaseOrderSummaryRow k="SGST" v={formatINR(sgst)} />
            <PurchaseOrderSummaryRow k="CGST" v={formatINR(cgst)} />
          </>
        )}
        <PurchaseOrderSummaryRow k="Round Off" v={formatINR(roundOff)} />
        <PurchaseOrderSummaryRow k="Grand Total" v={formatINR(rounded)} strong />
      </div>
    </div>
  );
}
