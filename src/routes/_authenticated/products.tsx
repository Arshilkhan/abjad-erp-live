import { createFileRoute } from "@tanstack/react-router";
import { ProductsPage } from "@/features/products/products-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/products")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Products") }] }),
  component: ProductsPage,
});
