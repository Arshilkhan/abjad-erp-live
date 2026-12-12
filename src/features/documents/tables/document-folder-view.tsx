import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Folder, LayoutGrid, List } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSectionFolders } from "@/features/documents/api/section-folders";
import { DocumentToolbar } from "@/features/documents/components/document-toolbar";
import {
  DOCUMENT_SECTIONS,
  matchesDocumentSearch,
  type DocumentSection,
} from "@/features/documents/document-sections";
import { DocumentTable } from "@/features/documents/tables/document-table";
import { formatDate, formatINR } from "@/lib/format";

type View = "folders" | "all";

/** A section's main page: its documents as company folders or as one list. */
export function DocumentFolderView({ section }: { section: DocumentSection }) {
  const cfg = DOCUMENT_SECTIONS[section];
  const storageKey = `erp-${section}-view`;
  const {
    financialYears,
    selectedFinancialYearId,
    setSelectedFinancialYearId,
    folders,
    isLoading,
    financialYearsLoading,
  } = useSectionFolders(section);

  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("folders");

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "all" || saved === "folders") setView(saved);
  }, [storageKey]);

  const changeView = (next: View) => {
    setView(next);
    window.localStorage.setItem(storageKey, next);
  };

  const s = q.trim().toLowerCase();
  const visibleFolders = folders.filter((f) => !s || f.name.toLowerCase().includes(s));
  const allRows = folders.flatMap((f) => f.rows).filter((r) => matchesDocumentSearch(r, q));

  return (
    <>
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        actions={
          <div className="flex gap-1 rounded-md border p-0.5">
            <Button
              size="sm"
              variant={view === "folders" ? "secondary" : "ghost"}
              onClick={() => changeView("folders")}
            >
              <LayoutGrid className="mr-1 h-4 w-4" />
              Folders
            </Button>
            <Button
              size="sm"
              variant={view === "all" ? "secondary" : "ghost"}
              onClick={() => changeView("all")}
            >
              <List className="mr-1 h-4 w-4" />
              All documents
            </Button>
          </div>
        }
      />

      <DocumentToolbar
        search={q}
        onSearchChange={setQ}
        placeholder={view === "folders" ? "Search companies…" : "Search documents…"}
        financialYears={financialYears}
        selectedFinancialYearId={selectedFinancialYearId}
        onFinancialYearChange={setSelectedFinancialYearId}
        financialYearsLoading={financialYearsLoading}
      />

      {view === "all" ? (
        <Card>
          <CardContent className="p-0">
            <DocumentTable section={section} rows={allRows} isLoading={isLoading} />
          </CardContent>
        </Card>
      ) : isLoading ? (
        <p className="py-10 text-center text-muted-foreground">Loading…</p>
      ) : visibleFolders.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">No company folders yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleFolders.map((f) => (
            <Link key={f.slug} to={`${cfg.folderPath}/${f.slug}` as any}>
              <Card className="h-full transition-colors hover:border-primary/50 hover:bg-muted/30">
                <CardContent className="flex items-start gap-3 p-4">
                  <span className="rounded-md bg-primary/10 p-2 text-primary">
                    <Folder className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{f.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {f.rows.length} document{f.rows.length === 1 ? "" : "s"}
                      {f.lastDate ? ` • last ${formatDate(f.lastDate)}` : ""}
                    </div>
                    {cfg.showTotal && (
                      <div className="mt-1 text-sm font-semibold tabular-nums">
                        {formatINR(f.total)}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
