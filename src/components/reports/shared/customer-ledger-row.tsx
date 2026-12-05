import { memo } from "react";
import { formatINR } from "@/lib/format";
import {
  TableCell,
  TableRow,
} from "@/components/ui/table";
import type { CustomerSummary } from "./ledger-types";

export const CustomerRow = memo(function CustomerRow({
  customer,
  onSelect,
}: {
  customer: CustomerSummary;
  onSelect: (id: string) => void;
}) {
  return (
    <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => onSelect(customer.id)}>
      <TableCell>
        <div className="font-medium">{customer.customer}</div>

        {customer.company_name &&
          customer.customer_name &&
          customer.company_name !== customer.customer_name && (
            <div className="text-xs text-muted-foreground">{customer.customer_name}</div>
          )}
      </TableCell>

      <TableCell>{customer.mobile ?? "—"}</TableCell>

      <TableCell className="text-right tabular-nums">{customer.invoiceCount}</TableCell>

      <TableCell className="text-right tabular-nums">{formatINR(customer.billed)}</TableCell>

      <TableCell className="text-right tabular-nums">{formatINR(customer.paid)}</TableCell>

      <TableCell
        className={`text-right tabular-nums font-semibold ${
          customer.outstanding > 0 ? "text-warning" : ""
        }`}
      >
        {formatINR(customer.outstanding)}
      </TableCell>
    </TableRow>
  );
});
