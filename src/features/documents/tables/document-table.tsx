import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Ban, Pencil, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { salesDocumentConfig } from "@/features/documents/api/sales-documents";
import { logInvoiceEvent } from "@/features/documents/api/invoice-history";
import { CancelInvoiceDialog } from "@/features/documents/components/cancel-invoice-dialog";
import {
  DOCUMENT_SECTIONS,
  rowKind,
  type DocumentSection,
} from "@/features/documents/document-sections";
import { billNo, formatDate, formatINR } from "@/lib/format";

const documentStatusStyles: Record<string, string> = {
  paid: "bg-[color:oklch(0.92_0.06_155)] text-[color:oklch(0.35_0.14_155)] border-transparent",
  sent: "bg-secondary text-secondary-foreground",
  partial: "bg-[color:oklch(0.94_0.09_75)] text-[color:oklch(0.40_0.15_75)] border-transparent",
  draft: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive border-transparent",
};

type SortField = "number" | "type" | "customer" | "date" | "total";
const SORT_FIELDS: SortField[] = ["number", "type", "customer", "date", "total"];

/** The number shown for a row: the bill number, or the challan number for challans. */
function documentNumber(row: any): string {
  return billNo(row.invoice_number) || row.challan_number || row.invoice_number || "—";
}

function useSavedSort(section: DocumentSection) {
  const fieldKey = `erp-${section}-sort-field`;
  const directionKey = `erp-${section}-sort-direction`;

  const [field, setField] = useState<SortField | null>(() => {
    const saved = localStorage.getItem(fieldKey) as SortField | null;
    return saved && SORT_FIELDS.includes(saved) ? saved : null;
  });
  const [direction, setDirection] = useState<"asc" | "desc">(() =>
    localStorage.getItem(directionKey) === "desc" ? "desc" : "asc",
  );

  const toggle = (next: SortField) => {
    const nextDirection = field === next && direction === "asc" ? "desc" : "asc";
    setField(next);
    setDirection(nextDirection);
    localStorage.setItem(fieldKey, next);
    localStorage.setItem(directionKey, nextDirection);
  };

  return { field, direction, toggle };
}

function compareRows(a: any, b: any, field: SortField): number {
  switch (field) {
    case "number":
      return documentNumber(a).localeCompare(documentNumber(b), undefined, {
        numeric: true,
        sensitivity: "base",
      });
    case "type":
      return String(a.invoice_type ?? "").localeCompare(String(b.invoice_type ?? ""));
    case "customer":
      return String(a.customer_name_snapshot ?? "").localeCompare(
        String(b.customer_name_snapshot ?? ""),
        undefined,
        { sensitivity: "base" },
      );
    case "date":
      return String(a.invoice_date ?? "").localeCompare(String(b.invoice_date ?? ""));
    case "total":
      return Number(a.grand_total ?? 0) - Number(b.grand_total ?? 0);
  }
}

type SavedSort = ReturnType<typeof useSavedSort>;

function SortableHead({
  sort,
  field,
  className,
  children,
}: {
  sort: SavedSort;
  field: SortField;
  className?: string;
  children: React.ReactNode;
}) {
  const alignRight = className?.includes("text-right");
  const Icon = sort.field !== field ? ArrowUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() => sort.toggle(field)}
        className={`inline-flex items-center gap-1 hover:text-foreground ${alignRight ? "flex-row-reverse" : ""}`}
      >
        {children}
        <Icon className={`h-3 w-3 ${sort.field === field ? "" : "opacity-40"}`} />
      </button>
    </TableHead>
  );
}

/** The document list used by every section, in both the "All documents" view and folders. */
export function DocumentTable({
  section,
  rows,
  isLoading,
}: {
  section: DocumentSection;
  rows: any[];
  isLoading?: boolean;
}) {
  const cfg = DOCUMENT_SECTIONS[section];
  const qc = useQueryClient();
  const { canPerform } = useAuth();
  const sort = useSavedSort(section);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort.field) return rows;
    const field = sort.field;
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => sign * compareRows(a, b, field));
  }, [rows, sort.field, sort.direction]);

  const refresh = () => qc.invalidateQueries();

  const markSent = async (row: any) => {
    if (row.status !== "draft" || busyId) return;
    const kind = rowKind(section, row);
    setBusyId(row.id);
    try {
      const { error } = await (supabase.from(cfg.table) as any)
        .update({ status: "sent" })
        .eq("id", row.id)
        .eq("status", "draft");
      if (error) throw error;
      if (kind === "tax_invoice") {
        await logInvoiceEvent(row.id, "sent", "Marked as sent from the document list");
      }
      toast.success(`${salesDocumentConfig(kind).label} ${documentNumber(row)} marked as sent`);
      await refresh();
    } catch (error: any) {
      toast.error(error?.message ?? "Could not mark as sent");
    } finally {
      setBusyId(null);
    }
  };

  // Same rules as the document page: notes are cancelled through
  // cancel_invoice_document, the other non-tax documents by a status change.
  const cancelDocument = async (row: any) => {
    const kind = rowKind(section, row);
    const label = salesDocumentConfig(kind).label;
    if (!window.confirm(`Cancel this ${label.toLowerCase()} (${documentNumber(row)})?`)) return;

    const { error } =
      kind === "credit_note" || kind === "debit_note"
        ? await supabase.rpc("cancel_invoice_document", {
            _invoice_id: row.id,
            _reason: "Cancelled by user",
          })
        : await (supabase.from(cfg.table) as any).update({ status: "cancelled" }).eq("id", row.id);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${label} cancelled`);
    await refresh();
  };

  const columnCount = 5 + (cfg.showType ? 1 : 0) + (cfg.showTotal ? 1 : 0);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <SortableHead sort={sort} field="number" className="pl-4">
            {cfg.numberLabel}
          </SortableHead>
          {cfg.showType && (
            <SortableHead sort={sort} field="type">
              Type
            </SortableHead>
          )}
          <SortableHead sort={sort} field="customer">
            Customer
          </SortableHead>
          <SortableHead sort={sort} field="date">
            Date
          </SortableHead>
          {cfg.showTotal && (
            <SortableHead sort={sort} field="total" className="text-right">
              Total
            </SortableHead>
          )}
          <TableHead>Status</TableHead>
          <TableHead className="w-28 pr-4 text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {isLoading && (
          <TableRow>
            <TableCell colSpan={columnCount} className="py-8 text-center text-muted-foreground">
              Loading…
            </TableCell>
          </TableRow>
        )}

        {!isLoading && rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={columnCount} className="py-10 text-center text-muted-foreground">
              No {cfg.plural} here yet.
            </TableCell>
          </TableRow>
        )}

        {!isLoading &&
          sortedRows.map((r: any) => {
            const kind = rowKind(section, r);
            const isCancelled = r.status === "cancelled";
            const canCancel = canPerform(kind, "cancel");
            return (
              <TableRow
                key={r.id}
                className={`hover:bg-muted/40 ${isCancelled ? "opacity-60" : ""}`}
              >
                <TableCell className="pl-4 font-mono text-sm font-medium">
                  <Link
                    to="/invoices/$id"
                    params={{ id: r.id }}
                    search={{ kind }}
                    className="text-primary hover:underline"
                  >
                    {documentNumber(r)}
                  </Link>
                  {r.is_imported && (
                    <Badge variant="outline" className="ml-2 text-[9px] uppercase">
                      Imported
                    </Badge>
                  )}
                </TableCell>

                {cfg.showType && (
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-medium uppercase ${
                        kind === "credit_note"
                          ? "border-transparent bg-[color:oklch(0.92_0.06_155)] text-[color:oklch(0.35_0.14_155)]"
                          : "border-transparent bg-[color:oklch(0.94_0.09_75)] text-[color:oklch(0.40_0.15_75)]"
                      }`}
                    >
                      {salesDocumentConfig(kind).label}
                    </Badge>
                  </TableCell>
                )}

                <TableCell>{r.customer_name_snapshot ?? "—"}</TableCell>
                <TableCell>{formatDate(r.invoice_date)}</TableCell>

                {cfg.showTotal && (
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatINR(r.grand_total)}
                  </TableCell>
                )}

                <TableCell>
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-medium uppercase ${documentStatusStyles[r.status] ?? ""}`}
                  >
                    {r.status}
                  </Badge>
                </TableCell>

                <TableCell className="pr-4 text-right">
                  {!isCancelled && (
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" asChild title="Edit">
                        <Link to="/invoices/$id/edit" params={{ id: r.id }} search={{ kind }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                      </Button>

                      {r.status === "draft" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Mark as sent"
                          aria-label={`Mark ${documentNumber(r)} as sent`}
                          disabled={busyId !== null}
                          onClick={() => markSent(r)}
                        >
                          <Send className={`h-3.5 w-3.5 ${busyId === r.id ? "opacity-50" : ""}`} />
                        </Button>
                      )}

                      {canCancel &&
                        (kind === "tax_invoice" ? (
                          <CancelInvoiceDialog
                            invoiceId={r.id}
                            invoiceNumber={r.invoice_number}
                            onCancelled={refresh}
                            trigger={
                              <Button size="icon" variant="ghost" title="Cancel">
                                <Ban className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            }
                          />
                        ) : (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Cancel"
                            onClick={() => cancelDocument(r)}
                          >
                            <Ban className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        ))}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
      </TableBody>
    </Table>
  );
}
