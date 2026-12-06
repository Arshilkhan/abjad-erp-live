import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { PurchaseOrderTable } from "@/features/purchases/components/purchase-order-table";
import { ViewPODialog } from "./view-po-dialog";

export function PurchaseOrdersTab() {
  const qc = useQueryClient();
  const [viewing, setViewing] = useState<any>(null);

  const { data: pos = [] } = useQuery({
    queryKey: ["purchase_orders"],
    queryFn: async () =>
      (await supabase.from("purchase_orders").select("*").order("po_date", { ascending: false }))
        .data ?? [],
  });

  return (
    <Card>
      <CardContent className="p-4">
        <PurchaseOrderTable rows={pos} onRowClick={setViewing} />

        <ViewPODialog
          po={viewing}
          onClose={() => setViewing(null)}
          onSent={() =>
            qc.invalidateQueries({
              queryKey: ["purchase_orders"],
            })
          }
        />
      </CardContent>
    </Card>
  );
}
