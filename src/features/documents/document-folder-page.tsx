import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DocumentToolbar } from "@/features/documents/components/document-toolbar";
import {
  DOCUMENT_SECTIONS,
  matchesDocumentSearch,
  type DocumentSection,
} from "@/features/documents/document-sections";
import { DocumentTable } from "@/features/documents/tables/document-table";
import { useSectionFolders } from "@/features/documents/api/section-folders";
import { formatINR } from "@/lib/format";

/** One company's documents within a section. */
export function DocumentFolderPage({
  company,
  section,
}: {
  company: string;
  section: DocumentSection;
}) {
  const cfg = DOCUMENT_SECTIONS[section];
  const {
    financialYears,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    folders,
    isLoading,
    financialYearsLoading,
  } = useSectionFolders(section);

  const [q, setQ] = useState("");
  const folder = folders.find((f) => f.slug === company);
  const rows = (folder?.rows ?? []).filter((r) => matchesDocumentSearch(r, q));

  const count = folder?.rows.length ?? 0;
  const description = folder
    ? `${count} document${count === 1 ? "" : "s"}${
        cfg.showTotal ? ` • ${formatINR(folder.total)} billed` : ""
      }`
    : `${cfg.title} folder`;

  return (
    <>
      <PageHeader
        title={folder?.name ?? decodeURIComponent(company)}
        description={description}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={cfg.basePath as any}>
              <ChevronLeft className="mr-1 h-4 w-4" />
              All folders
            </Link>
          </Button>
        }
      />

      <DocumentToolbar
        search={q}
        onSearchChange={setQ}
        placeholder="Search in this folder…"
        financialYears={financialYears}
        selectedFinancialYearId={selectedFinancialYearId}
        onFinancialYearChange={setSelectedFinancialYearId}
        financialYearsLoading={financialYearsLoading}
      />

      <Card>
        <CardContent className="p-0">
          <DocumentTable section={section} rows={rows} isLoading={isLoading} />
        </CardContent>
      </Card>
    </>
  );
}
