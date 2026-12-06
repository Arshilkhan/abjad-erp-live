
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { useFinancialYears } from "@/components/reports/shared/useFinancialYears";
import { EMPTY_FORM, pickDefaultYear } from "./constants";
import { useCustomers } from "./use-customers";
import { CustomerDialog } from "./components/customer-dialog";
import { CustomerTableRow } from "./components/customer-table-row";
import type { CustomerForm, CustomerRow } from "./types";

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CustomerForm>({ ...EMPTY_FORM });
  const [openingBalanceYearId, setOpeningBalanceYearId] = useState("");
  const [openingBalanceInput, setOpeningBalanceInput] = useState("0");

  const deferredSearch = useDeferredValue(search);
  const { financialYears, isLoading: financialYearsLoading } = useFinancialYears();

  useEffect(() => {
    if (!financialYears.length || openingBalanceYearId) return;
    setOpeningBalanceYearId(pickDefaultYear(financialYears).id);
  }, [financialYears, openingBalanceYearId]);

  const selectedOpeningBalanceYear = useMemo(
    () => financialYears.find((year) => year.id === openingBalanceYearId),
    [financialYears, openingBalanceYearId],
  );

  const resetForm = useCallback(() => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
  }, []);

  const handleCustomerSaved = useCallback(() => {
    setOpen(false);
    resetForm();
  }, [resetForm]);

  const customers = useCustomers({
    form,
    editingId,
    selectedOpeningBalanceYear,
    openingBalanceYearId,
    openingBalanceInput,
    onCustomerSaved: handleCustomerSaved,
  });

  useEffect(() => {
    if (!editingId || !selectedOpeningBalanceYear) return;
    setOpeningBalanceInput(
      String(customers.existingOpeningBalance?.opening_balance ?? "0"),
    );
  }, [
    editingId,
    selectedOpeningBalanceYear?.year_label,
    customers.existingOpeningBalance,
  ]);

  const searchIndex = useMemo(
    () =>
      customers.rows.map((row) =>
        [
          row.customer_name,
          row.company_name,
          row.gst_number,
          row.mobile,
          row.email,
        ]
          .filter(Boolean)
          .join("\n")
          .toLowerCase(),
      ),
    [customers.rows],
  );

  const filtered = useMemo(() => {
    if (!deferredSearch) return customers.rows;
    const term = deferredSearch.toLowerCase();
    return customers.rows.filter((_, index) => searchIndex[index].includes(term));
  }, [customers.rows, searchIndex, deferredSearch]);

  const openEdit = useCallback(
    (row: CustomerRow) => {
      setEditingId(row.id);
      setForm({
        ...EMPTY_FORM,
        ...row,
        credit_limit: row.credit_limit ?? 0,
      } as CustomerForm);
      setOpeningBalanceYearId(pickDefaultYear(financialYears)?.id ?? "");
      setOpeningBalanceInput("0");
      setOpen(true);
    },
    [financialYears],
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (!nextOpen) {
        resetForm();
        setOpeningBalanceInput("0");
        setOpeningBalanceYearId("");
      }
    },
    [resetForm],
  );

  return (
    <>
      <PageHeader
        title="Customers"
        description={`${customers.rows.length} customer${
          customers.rows.length === 1 ? "" : "s"
        } in your directory.`}
        actions={
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-1 h-4 w-4" /> New Customer
              </Button>
            </DialogTrigger>
            <CustomerDialog
              open={open}
              onOpenChange={handleOpenChange}
              editingId={editingId}
              form={form}
              setForm={setForm}
              bankAccounts={customers.bankAccounts}
              bankAccountsLoading={customers.bankAccountsLoading}
              bankAccountsError={customers.bankAccountsError}
              financialYears={financialYears}
              financialYearsLoading={financialYearsLoading}
              openingBalanceYearId={openingBalanceYearId}
              setOpeningBalanceYearId={setOpeningBalanceYearId}
              openingBalanceInput={openingBalanceInput}
              setOpeningBalanceInput={setOpeningBalanceInput}
              openingBalanceLoading={customers.openingBalanceLoading}
              saveOpeningBalancePending={customers.saveOpeningBalance.isPending}
              savePending={customers.save.isPending}
              onSave={() => customers.save.mutate()}
              onSaveOpeningBalance={() => customers.saveOpeningBalance.mutate()}
            />
          </Dialog>
        }
      />

      <Card>
        <CardContent className="p-0">
          <div className="flex items-center gap-2 border-b p-3">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, GST, mobile…"
                className="h-9 pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>GST</TableHead>
                <TableHead>State</TableHead>
                <TableHead className="text-right">Credit Limit</TableHead>
                <TableHead className="w-24"></TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {customers.customersLoading && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading…
                  </TableCell>
                </TableRow>
              )}

              {!customers.customersLoading && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No customers found.
                  </TableCell>
                </TableRow>
              )}

              {filtered.map((row) => (
                <CustomerTableRow
                  key={row.id}
                  row={row}
                  onEdit={openEdit}
                  onDelete={(id) => {
                    if (window.confirm("Delete this customer?")) {
                      customers.remove.mutate(id);
                    }
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
