import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Search } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FinancialYearSelector } from "@/components/common/FinancialYearSelector";
import { useFinancialYears } from "@/lib/financial-year/useFinancialYears";
import { useInvoiceFolders } from "@/features/documents/api/invoice-folders";
import { formatINR } from "@/lib/format";

import { QuotationTable } from "@/features/documents/tables/quotation-table";
import { ProformaTable } from "@/features/documents/tables/proforma-table";
import { ChallanTable } from "@/features/documents/tables/challan-table";
import { TaxInvoiceTable } from "@/features/documents/tables/tax-invoice-table";

export type DocumentFolderKind = "quotation" | "proforma" | "challan" | "tax_invoice";

interface DocumentFolderPageProps {
  company: string;
  kind: DocumentFolderKind;
}

const folderConfig = {
  quotation: {
    table: "quotation",
    backTo: "/quotations",
  },
  proforma: {
    table: "performa",
    backTo: "/proformas",
  },
  challan: {
    table: "challan",
    backTo: "/challans",
  },
  tax_invoice: {
    table: "invoices",
    backTo: "/invoices",
  },
} as const;

export function DocumentFolderPage({ company, kind }: DocumentFolderPageProps) {
  const {
    financialYears,
    selectedFinancialYear,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    isLoading: isFinancialYearsLoading,
  } = useFinancialYears();

  const { folders, isLoading: isDocumentsLoading } = useInvoiceFolders({
    table: folderConfig[kind].table,
    kind,
    financialYear: selectedFinancialYear,
  });

  const isLoading = isFinancialYearsLoading || isDocumentsLoading;

  const [q, setQ] = useState("");
  const folder = folders.find((f) => f.slug === company);

  const rows = (folder?.rows ?? []).filter((r: any) => {
    if (!q) return true;

    let searchFields: unknown[];

    switch (kind) {
      case "quotation":
      case "proforma":
        searchFields = [r.invoice_number, r.customer_name_snapshot];
        break;

      case "challan":
        searchFields = [r.customer_name_snapshot, r.challan_number, r.invoice_number];
        break;

      case "tax_invoice":
        searchFields = [
          r.invoice_number,
          r.customer_name_snapshot,
          r.po_number,
          r.challan_number,
          r.invoice_type,
        ];
        break;
    }

    return searchFields
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q.toLowerCase()));
  });

  const backTo = folderConfig[kind].backTo;

  return (
    <>
      <PageHeader
        title={folder?.name ?? decodeURIComponent(company)}
        description={
          folder
            ? kind === "challan"
              ? `${folder.rows.length} document${folder.rows.length === 1 ? "" : "s"}`
              : `${folder.rows.length} document${folder.rows.length === 1 ? "" : "s"} • ${formatINR(folder.total)} billed`
            : "Folder"
        }
      />

      <Link
        to={backTo}
        className="mb-3 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="mr-1 h-4 w-4" />
        All folders
      </Link>

      <Card>
        <CardContent className="p-0">
          {kind === "tax_invoice" ? (
            <div className="mx-3 flex flex-col gap-2 border-b px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-9 pl-9"
                  placeholder="Search in this folder…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2 sm:shrink-0">
                <span className="whitespace-nowrap text-sm font-medium text-muted-foreground">
                  Financial Year
                </span>
                <FinancialYearSelector
                  financialYears={financialYears}
                  selectedFinancialYearId={selectedFinancialYearId}
                  onChange={setSelectedFinancialYearId}
                  disabled={isFinancialYearsLoading}
                />
              </div>
            </div>
          ) : (
            <div className="border-b p-3">
              <div className="relative max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-9 pl-9"
                  placeholder="Search in this folder…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>

              <FinancialYearSelector
                financialYears={financialYears}
                selectedFinancialYearId={selectedFinancialYearId}
                onChange={setSelectedFinancialYearId}
                disabled={isFinancialYearsLoading}
              />
            </div>
          )}

          {kind === "quotation" && <QuotationTable rows={rows} isLoading={isLoading} />}

          {kind === "proforma" && <ProformaTable rows={rows} isLoading={isLoading} />}

          {kind === "challan" && <ChallanTable rows={rows} isLoading={isLoading} />}

          {kind === "tax_invoice" && <TaxInvoiceTable rows={rows} isLoading={isLoading} />}
        </CardContent>
      </Card>
    </>
  );
}
