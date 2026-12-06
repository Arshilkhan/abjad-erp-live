import { PageHeader } from "@/components/layout/page-header";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { PurchaseOrdersTab } from "./purchase-orders-tab";
import { VendorsTab } from "./vendors-tab";

export function PurchasesPage() {
  return (
    <>
      <PageHeader
        title="Purchases"
        description="Vendor directory and purchase orders."
      />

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