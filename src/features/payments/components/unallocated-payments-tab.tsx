import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatINR, formatDate } from "@/lib/format";
import { getAllocatedAmount, getCustomerName, getUnallocatedAmount } from "../payments-utils";
import type { Allocation, Payment } from "../types";

type Props = {
  isLoading: boolean;
  unallocatedPayments: Payment[];
  allocations: Allocation[];
  onAllocate: (payment: Payment) => void;
};

export function UnallocatedPaymentsTab({
  isLoading,
  unallocatedPayments,
  allocations,
  onAllocate,
}: Props) {
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead className="text-right">Receipt</TableHead>
              <TableHead className="text-right">Allocated</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {!isLoading && unallocatedPayments.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  No unallocated customer advances.
                </TableCell>
              </TableRow>
            )}

            {unallocatedPayments.map((payment) => {
              const allocated = getAllocatedAmount(payment, allocations);
              const available = getUnallocatedAmount(payment, allocations);

              return (
                <TableRow key={payment.id}>
                  <TableCell>{formatDate(payment.payment_date)}</TableCell>
                  <TableCell>{getCustomerName(payment.customers)}</TableCell>
                  <TableCell className="text-xs uppercase">{payment.mode}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {payment.reference ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINR(payment.amount)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(allocated)}</TableCell>
                  <TableCell className="text-right tabular-nums font-semibold">
                    {formatINR(available)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => onAllocate(payment)}>
                      Allocate
                    </Button>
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
