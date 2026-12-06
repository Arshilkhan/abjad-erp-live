import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatINR, formatDate, billNo } from "@/lib/format";
import { getInvoiceDue } from "../payments-utils";
import type { Invoice } from "../types";

type Props = {
  isLoading: boolean;
  outstanding: Invoice[];
};

export function OutstandingInvoicesTab({ isLoading, outstanding }: Props) {
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Allocated</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  Loading payment data…
                </TableCell>
              </TableRow>
            )}

            {!isLoading && outstanding.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No outstanding tax invoices.
                </TableCell>
              </TableRow>
            )}

            {outstanding.map((invoice) => {
              const due = getInvoiceDue(invoice);

              return (
                <TableRow key={invoice.id}>
                  <TableCell className="font-mono">{billNo(invoice.invoice_number)}</TableCell>
                  <TableCell>{invoice.customer_name_snapshot ?? "—"}</TableCell>
                  <TableCell>{formatDate(invoice.invoice_date)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINR(invoice.grand_total)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINR(invoice.amount_paid)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-semibold">
                    {formatINR(due)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="uppercase text-[10px]">
                      {invoice.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
