import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ReportTable } from "./shared/ReportTable";
import { CustomerSearch } from "./shared/ledger-filters";
import { CustomerRow } from "./shared/customer-ledger-row";
import type { CustomerSummary } from "./shared/ledger-types";

const CUSTOMER_TABLE_HEADER = (
  <TableHeader>
    <TableRow>
      <TableHead>Customer</TableHead>
      <TableHead>Mobile</TableHead>
      <TableHead className="text-right">Invoices</TableHead>
      <TableHead className="text-right">Billed</TableHead>
      <TableHead className="text-right">Paid</TableHead>
      <TableHead className="text-right">Outstanding</TableHead>
    </TableRow>
  </TableHeader>
);

export function LedgerCustomerList({
  search,
  onSearchChange,
  customers,
  summaryCount,
  isLoading,
  onSelect,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  customers: CustomerSummary[];
  summaryCount: number;
  isLoading: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      <CustomerSearch value={search} onChange={onSearchChange} />
      <div className="mx-3">
        <ReportTable>
          <Table>
            {CUSTOMER_TABLE_HEADER}
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                    Loading customer ledger...
                  </TableCell>
                </TableRow>
              ) : customers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                    {summaryCount === 0 ? "No customers found." : "No customers match your search."}
                  </TableCell>
                </TableRow>
              ) : (
                customers.map((customer) => (
                  <CustomerRow key={customer.id} customer={customer} onSelect={onSelect} />
                ))
              )}
            </TableBody>
          </Table>
        </ReportTable>
      </div>
    </>
  );
}
