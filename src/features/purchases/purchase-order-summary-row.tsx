type PurchaseOrderSummaryRowProps = {
  k: string;
  v: string;
  strong?: boolean;
};

export function PurchaseOrderSummaryRow({
  k,
  v,
  strong,
}: PurchaseOrderSummaryRowProps) {
  return (
    <div
      className={`flex justify-between ${
        strong ? "border-t pt-1 font-bold text-base" : "text-muted-foreground"
      }`}
    >
      <span>{k}</span>
      <span className="tabular-nums text-foreground">{v}</span>
    </div>
  );
}
