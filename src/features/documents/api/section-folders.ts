import { useInvoiceFolders } from "@/features/documents/api/invoice-folders";
import { DOCUMENT_SECTIONS, type DocumentSection } from "@/features/documents/document-sections";
import { useFinancialYears } from "@/lib/financial-year/useFinancialYears";

/** Folder data for a section. The invoices table may also hold old notes, so it is filtered by kind. */
export function useSectionFolders(section: DocumentSection) {
  const cfg = DOCUMENT_SECTIONS[section];
  const years = useFinancialYears();
  const { folders, isLoading } = useInvoiceFolders({
    table: cfg.table,
    kinds: cfg.table === "invoices" ? cfg.kinds : undefined,
    financialYear: years.selectedFinancialYear,
  });
  return {
    ...years,
    folders,
    financialYearsLoading: years.isLoading,
    isLoading: years.isLoading || isLoading,
  };
}
