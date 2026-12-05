
import { memo } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  TableCell,
  TableRow,
} from "@/components/ui/table";
import { formatINR } from "@/lib/format";
import type { CustomerTableRowProps } from "../types";

export const CustomerTableRow = memo(function CustomerTableRow({
  row,
  onEdit,
  onDelete,
}: CustomerTableRowProps) {
  return (
    <TableRow>
      <TableCell>
        <div className="font-medium">{row.customer_name}</div>
        <div className="text-xs text-muted-foreground">{row.company_name}</div>
      </TableCell>

      <TableCell>
        <div className="text-sm">{row.contact_person ?? "—"}</div>
        <div className="text-xs text-muted-foreground">
          {row.mobile} {row.email && `• ${row.email}`}
        </div>
      </TableCell>

      <TableCell className="font-mono text-xs">{row.gst_number ?? "—"}</TableCell>

      <TableCell>
        <span className="text-sm">{row.state}</span>{" "}
        <span className="text-xs text-muted-foreground">({row.state_code})</span>
      </TableCell>

      <TableCell className="text-right tabular-nums">
        {formatINR(row.credit_limit)}
      </TableCell>

      <TableCell>
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" onClick={() => onEdit(row)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>

          <Button
            size="icon"
            variant="ghost"
            onClick={() => confirm("Delete this customer?") && onDelete(row.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
});
