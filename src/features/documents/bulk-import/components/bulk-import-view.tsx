import { useMemo, useRef } from "react";
import type { ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import { Stat } from "@/components/common/stat";
import { ImportFileCard } from "./import-file-card";
import { MAX_FILES } from "../bulk-import-utils";
import type { ImportFile } from "../types";

type BulkImportViewProps = {
  files: ImportFile[];
  processing: boolean;
  bulkSaving: boolean;
  stats: {
    total: number;
    extracted: number;
    failed: number;
    saved: number;
    duplicates: number;
    pending: number;
    retryable: number;
  };
  customers: Array<any>;
  updateFile: (id: string, patch: Partial<ImportFile>) => void;
  updateExtractedField: (
    id: string,
    field: keyof NonNullable<ImportFile["data"]>,
    value: unknown,
  ) => void;
  updateItem: (
    fileId: string,
    itemIndex: number,
    field: keyof ImportFile["items"][number],
    value: string | number,
  ) => void;
  addItem: (fileId: string) => void;
  removeItem: (fileId: string, itemIndex: number) => void;
  removeFile: (id: string) => void;
  extractFile: (file: ImportFile) => void;
  approveOne: (file: ImportFile) => void;
  handleFilesSelected: (event: ChangeEvent<HTMLInputElement>) => void;
  startExtraction: () => void;
  refreshAll: () => void;
  discardAll: (resetInput?: () => void) => void;
  approveAll: () => void;
};

export function BulkImportView(props: BulkImportViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    files,
    processing,
    bulkSaving,
    stats,
    customers,
    updateFile,
    updateExtractedField,
    updateItem,
    addItem,
    removeItem,
    removeFile,
    extractFile,
    approveOne,
    handleFilesSelected,
    startExtraction,
    refreshAll,
    discardAll,
    approveAll,
  } = props;

  const customerOptions = useMemo(
    () =>
      customers.map((customer: any) => (
        <option key={customer.id} value={customer.id}>
          {customer.company_name || customer.customer_name}
          {customer.gst_number ? ` — ${customer.gst_number}` : ""}
        </option>
      )),
    [customers],
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Bulk Invoice Import</h1>
          <p className="text-sm text-muted-foreground">
            Review extracted invoices, correct fields, match records and import approved invoices.
          </p>
        </div>

        <Button onClick={approveAll} disabled={bulkSaving || stats.extracted === 0}>
          {bulkSaving
            ? "Importing..."
            : `Approve & Import All (${stats.extracted - stats.duplicates})`}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload Invoice Documents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={handleFilesSelected}
          />

          <Button
            variant="outline"
            onClick={() => inputRef.current?.click()}
            disabled={processing || files.length >= MAX_FILES}
          >
            <Upload className="mr-2 h-4 w-4" />
            Choose Documents
          </Button>

          <Button onClick={startExtraction} disabled={processing || stats.pending === 0}>
            {processing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FileText className="mr-2 h-4 w-4" />
            )}
            Extract Pending Documents
          </Button>

          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={refreshAll}
              disabled={processing || bulkSaving || stats.retryable === 0}
            >
              {processing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Refresh All
            </Button>

            <Button
              type="button"
              variant="destructive"
              onClick={() =>
                discardAll(() => {
                  if (inputRef.current) inputRef.current.value = "";
                })
              }
              disabled={processing || bulkSaving || files.length === 0}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Discard All
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat variant="compact" label="Total" value={stats.total} />
            <Stat variant="compact" label="Extracted" value={stats.extracted} />
            <Stat variant="compact" label="Failed" value={stats.failed} />
            <Stat variant="compact" label="Duplicates" value={stats.duplicates} />
            <Stat variant="compact" label="Imported" value={stats.saved} />
          </div>
        </CardContent>
      </Card>

      {files.map((file) => (
        <ImportFileCard
          key={file.id}
          file={file}
          customerOptions={customerOptions}
          processing={processing}
          bulkSaving={bulkSaving}
          onUpdate={updateFile}
          onExtractedField={updateExtractedField}
          onItemField={updateItem}
          onAddItem={addItem}
          onRemoveItem={removeItem}
          onRemoveFile={removeFile}
          onExtract={extractFile}
          onApprove={approveOne}
        />
      ))}
    </div>
  );
}
