
import { createFileRoute } from "@tanstack/react-router";
import { InventoryPage } from "@/features/products/inventory-page";

export const Route = createFileRoute("/_authenticated/inventory")({
  head: () => ({ meta: [{ title: "Inventory — ABJAD ERP" }] }),
  component: InventoryPage,
});
