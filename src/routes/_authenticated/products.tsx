
import { createFileRoute } from "@tanstack/react-router";
import { ProductsPage } from "@/features/products/products-page";

export const Route = createFileRoute("/_authenticated/products")({
  head: () => ({ meta: [{ title: "Products — ABJAD ERP" }] }),
  component: ProductsPage,
});
