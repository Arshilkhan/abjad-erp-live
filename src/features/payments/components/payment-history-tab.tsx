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
import { Button } from "@/components/ui/button";
import { formatINR, formatDate, billNo } from "@/lib/format";
import { getCustomerName, getUnallocatedAmount } from "../payments-utils";
import type { Allocation, Payment } from "../types";

import { Ban, RotateCcw } from "lucide-react";

type Props = {
  isLoading: boolean;
  visibleHistoryPayments: Payment[];
  allocations: Allocation[];
  isAllFinancialYears: boolean;
  financialYearInvoiceIds: Set<string>;
  onAllocate: (payment: Payment) => void;
  onReverse: (allocation: Allocation) => void;
  onCancel: (payment: Payment) => void;
};

export function PaymentHistoryTab({
  isLoading,
  visibleHistoryPayments,
  allocations,
  isAllFinancialYears,
  financialYearInvoiceIds,
  onAllocate,
  onReverse,
  onCancel,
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
              <TableHead>Invoice Allocations</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {!isLoading && visibleHistoryPayments.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  No receipts recorded yet.
                </TableCell>
              </TableRow>
            )}

            {visibleHistoryPayments.map((payment) => {
              const paymentAllocations = allocations.filter(
                (allocation) =>
                  allocation.payment_id === payment.id &&
                  (isAllFinancialYears || financialYearInvoiceIds.has(allocation.invoice_id)),
              );

              return (
                <TableRow key={payment.id}>
                  <TableCell>{formatDate(payment.payment_date)}</TableCell>
                  <TableCell>{getCustomerName(payment.customers)}</TableCell>
                  <TableCell className="text-xs uppercase">{payment.mode}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {payment.reference ?? "—"}
                  </TableCell>
                  <TableCell>
                    {paymentAllocations.length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        {getUnallocatedAmount(payment, allocations) > 0.009
                          ? "Unallocated balance"
                          : "No allocations in this financial year"}
                      </span>
                    ) : (
                      <div className="space-y-1">
                        {paymentAllocations.map((allocation) => (
                          <div
                            key={allocation.id}
                            className="flex flex-wrap items-center gap-1 text-xs"
                          >
                            <span className="font-mono">
                              {billNo(allocation.invoices?.invoice_number)}
                            </span>
                            <span className="text-muted-foreground">
                              {formatINR(allocation.allocated_amount)}
                            </span>

                            {allocation.status === "reversed" ? (
                              <Badge variant="outline" className="text-[9px]">
                                Reversed
                              </Badge>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2"
                                title="Reverse allocation"
                                onClick={() => onReverse(allocation)}
                              >
                                <RotateCcw className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-semibold">
                    {formatINR(payment.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={payment.status === "received" ? "outline" : "destructive"}
                      className="uppercase text-[10px]"
                    >
                      {payment.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {payment.status === "received" && (
                      <div className="flex justify-end gap-1">
                        {getUnallocatedAmount(payment, allocations) > 0.009 && (
                          <Button size="sm" variant="outline" onClick={() => onAllocate(payment)}>
                            Allocate
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Cancel receipt"
                          onClick={() => onCancel(payment)}
                        >
                          <Ban className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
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
