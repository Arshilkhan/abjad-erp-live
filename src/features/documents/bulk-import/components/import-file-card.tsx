import { memo, type ReactNode } from "react";
import type { LineItem } from "@/features/documents/forms/shared/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { computeItem } from "@/features/documents/forms/shared/types";
import { Field } from "@/components/field";
import { CHARGE_FIELDS, toNumber } from "../bulk-import-utils";
import type { ExtractedInvoice, ImportFile } from "../types";

export interface ImportFileCardProps {
  file: ImportFile;
  customerOptions: ReactNode;
  processing: boolean;
  bulkSaving: boolean;
  onUpdate: (id: string, patch: Partial<ImportFile>) => void;
  onExtractedField: (id: string, field: keyof ExtractedInvoice, value: unknown) => void;
  onItemField: (
    fileId: string,
    itemIndex: number,
    field: keyof LineItem,
    value: string | number,
  ) => void;
  onAddItem: (fileId: string) => void;
  onRemoveItem: (fileId: string, itemIndex: number) => void;
  onRemoveFile: (id: string) => void;
  onExtract: (file: ImportFile) => void;
  onApprove: (file: ImportFile) => void;
}

export const ImportFileCard = memo(function ImportFileCard({
  file,
  customerOptions,
  processing,
  bulkSaving,
  onUpdate,
  onExtractedField,
  onItemField,
  onAddItem,
  onRemoveItem,
  onRemoveFile,
  onExtract,
  onApprove,
}: ImportFileCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="min-w-0">
          <CardTitle className="break-all text-base">{file.file.name}</CardTitle>
          <p className="text-xs text-muted-foreground">{(file.file.size / 1024).toFixed(0)} KB</p>
        </div>

        <div className="flex items-center gap-2">
          {file.status === "saved" && (
            <span className="text-sm text-green-600">
              <CheckCircle2 className="inline h-4 w-4" /> Imported
            </span>
          )}
          {file.status === "processing" && <Loader2 className="h-4 w-4 animate-spin" />}
          {file.status === "error" && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onExtract(file)}
              disabled={processing}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={() => onRemoveFile(file.id)}
            disabled={file.saving || bulkSaving}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {file.error && <p className="text-sm text-destructive">{file.error}</p>}

        {file.duplicate && file.status !== "saved" && (
          <p className="rounded-md border border-destructive p-3 text-sm text-destructive">
            This invoice number already exists in the same financial year.
          </p>
        )}

        {file.data && (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="Invoice Number">
                <Input
                  value={file.data.invoice_number ?? ""}
                  onChange={(e) => onExtractedField(file.id, "invoice_number", e.target.value)}
                />
              </Field>

              <Field label="Invoice Date">
                <Input
                  type="date"
                  value={file.data.invoice_date ?? ""}
                  onChange={(e) => onExtractedField(file.id, "invoice_date", e.target.value)}
                />
              </Field>

              <Field label="GST Number">
                <Input
                  value={file.customerGst}
                  onChange={(e) => onUpdate(file.id, { customerGst: e.target.value })}
                />
              </Field>

              <Field label="Customer / Contact Name">
                <Input
                  value={file.customerName}
                  onChange={(e) => onUpdate(file.id, { customerName: e.target.value })}
                />
              </Field>

              <Field label="Company Name">
                <Input
                  value={file.customerCompany}
                  onChange={(e) => onUpdate(file.id, { customerCompany: e.target.value })}
                />
              </Field>

              <Field label="Customer Address">
                <Input
                  value={file.customerAddress}
                  onChange={(e) => onUpdate(file.id, { customerAddress: e.target.value })}
                />
              </Field>

              <Field label="PO Number">
                <Input
                  value={file.data.po_number ?? ""}
                  onChange={(e) => onExtractedField(file.id, "po_number", e.target.value)}
                />
              </Field>

              <Field label="PO Date">
                <Input
                  type="date"
                  value={file.data.po_date ?? ""}
                  onChange={(e) => onExtractedField(file.id, "po_date", e.target.value)}
                />
              </Field>

              <Field label="Challan Number(s)">
                <Input
                  value={file.data.reference_challan_number ?? ""}
                  onChange={(e) =>
                    onExtractedField(file.id, "reference_challan_number", e.target.value)
                  }
                />
              </Field>

              <Field label="Challan Date(s) — one per line">
                <Textarea
                  rows={3}
                  value={(file.data.reference_challan_dates ?? []).join("\n")}
                  onChange={(e) =>
                    onExtractedField(
                      file.id,
                      "reference_challan_dates",
                      e.target.value
                        .split(/\r?\n/)
                        .map((value) => value.trim())
                        .filter(Boolean),
                    )
                  }
                />
              </Field>

              <Field label="Work Order">
                <Input
                  value={file.data.work_order_number ?? ""}
                  onChange={(e) => onExtractedField(file.id, "work_order_number", e.target.value)}
                />
              </Field>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Customer Match</p>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={file.customerId}
                onChange={(e) => onUpdate(file.id, { customerId: e.target.value })}
              >
                <option value="">Auto-match by GST / name or create new</option>
                {/* Built once per customers change and shared by every card. */}
                {customerOptions}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                If no customer is selected, the importer matches by GST/name and creates one if no
                match is found.
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {CHARGE_FIELDS.map(([key, label]) => (
                <Field key={key} label={label}>
                  <Input
                    type="number"
                    value={toNumber(file.data?.[key])}
                    onChange={(e) => onExtractedField(file.id, key, toNumber(e.target.value))}
                  />
                </Field>
              ))}
            </div>

            <Field label="Notes">
              <Textarea
                value={file.data.notes ?? ""}
                onChange={(e) => onExtractedField(file.id, "notes", e.target.value)}
              />
            </Field>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Invoice Items</h3>
                <Button size="sm" variant="outline" onClick={() => onAddItem(file.id)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>

              {file.items.map((item, index) => (
                <div key={index} className="grid gap-2 rounded-lg border p-3 md:grid-cols-7">
                  <div className="md:col-span-2">
                    <Field label="Description">
                      <Input
                        value={item.description}
                        onChange={(e) => onItemField(file.id, index, "description", e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field label="HSN">
                    <Input
                      value={item.hsn_code}
                      onChange={(e) => onItemField(file.id, index, "hsn_code", e.target.value)}
                    />
                  </Field>

                  <Field label="Quantity">
                    <Input
                      type="number"
                      value={item.quantity}
                      onChange={(e) =>
                        onItemField(file.id, index, "quantity", toNumber(e.target.value))
                      }
                    />
                  </Field>

                  <Field label="Unit">
                    <Input
                      value={item.uom}
                      onChange={(e) => onItemField(file.id, index, "uom", e.target.value)}
                    />
                  </Field>

                  <Field label="Rate">
                    <Input
                      type="number"
                      value={item.unit_rate}
                      onChange={(e) =>
                        onItemField(file.id, index, "unit_rate", toNumber(e.target.value))
                      }
                    />
                  </Field>

                  <Field label="GST %">
                    <Input
                      type="number"
                      value={item.tax_pct}
                      onChange={(e) =>
                        onItemField(file.id, index, "tax_pct", toNumber(e.target.value))
                      }
                    />
                  </Field>

                  <div className="flex items-end justify-between md:col-span-7">
                    <span className="text-xs text-muted-foreground">
                      Line total: {computeItem(item).total_amount.toFixed(2)}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onRemoveItem(file.id, index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                onClick={() => onApprove(file)}
                disabled={file.status !== "success" || file.duplicate || file.saving || bulkSaving}
              >
                {file.saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                )}
                Approve & Import Invoice
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
});
