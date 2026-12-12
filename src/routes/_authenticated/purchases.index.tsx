import { createFileRoute } from "@tanstack/react-router";
import { PurchasesPage } from "@/features/purchases/purchases-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/purchases/")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Purchases") }] }),
  component: PurchasesPage,
});
