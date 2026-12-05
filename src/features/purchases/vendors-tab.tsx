import { useState } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { VendorDialog } from "./vendor-dialog";

export function VendorsTab() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors"],
    queryFn: async () =>
      (await supabase.from("vendors").select("*").order("vendor_name")).data ?? [],
  });

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-3 flex justify-end">
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus className="mr-1 h-4 w-4" />
            Add Vendor
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vendor</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>GSTIN</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>City / State</TableHead>
              <TableHead>Terms</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {vendors.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  No vendors yet.
                </TableCell>
              </TableRow>
            )}

            {vendors.map((v: any) => (
              <TableRow
                key={v.id}
                className="cursor-pointer"
                onClick={() => {
                  setEditing(v);
                  setOpen(true);
                }}
              >
                <TableCell className="font-medium">
                  {v.vendor_name}
                  {v.company_name && (
                    <div className="text-xs text-muted-foreground">{v.company_name}</div>
                  )}
                </TableCell>

                <TableCell>{v.contact_person ?? "—"}</TableCell>

                <TableCell className="font-mono text-xs">{v.gst_number ?? "—"}</TableCell>

                <TableCell>{v.mobile ?? "—"}</TableCell>

                <TableCell className="text-xs">
                  {[v.city, v.state].filter(Boolean).join(", ") || "—"}
                </TableCell>

                <TableCell className="text-xs">{v.payment_terms ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <VendorDialog
          open={open}
          onClose={() => setOpen(false)}
          vendor={editing}
          onSaved={() =>
            qc.invalidateQueries({
              queryKey: ["vendors"],
            })
          }
        />
      </CardContent>
    </Card>
  );
}
