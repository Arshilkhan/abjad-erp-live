import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/layout/page-header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PurchaseOrdersTab } from "@/features/purchases/purchase-orders-tab";
import { VendorsTab } from "@/features/purchases/vendors-tab";

export const Route = createFileRoute("/_authenticated/purchases/")({
  head: () => ({ meta: [{ title: "Purchases — ABJAD ERP" }] }),
  component: PurchasesPage,
});

function PurchasesPage() {
  return (
    <>
      <PageHeader title="Purchases" description="Vendor directory and purchase orders." />

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">Purchase Orders</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          <PurchaseOrdersTab />
        </TabsContent>

        <TabsContent value="vendors">
          <VendorsTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
