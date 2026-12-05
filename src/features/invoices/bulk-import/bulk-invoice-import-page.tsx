import { useBulkImport } from "@/hooks/use-bulk-import";
import { BulkImportView } from "./components/bulk-import-view";

export function BulkInvoiceImportPage() {
  const bulkImport = useBulkImport();
  return <BulkImportView {...bulkImport} />;
}
