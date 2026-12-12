import { createFileRoute } from "@tanstack/react-router";
import { InventoryPage } from "@/features/products/inventory-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/inventory")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Inventory") }] }),
  component: InventoryPage,
});
