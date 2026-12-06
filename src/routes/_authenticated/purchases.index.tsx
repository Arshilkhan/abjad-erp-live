import { createFileRoute } from "@tanstack/react-router";
import { PurchasesPage } from "@/features/purchases/purchases-page";

export const Route = createFileRoute("/_authenticated/purchases/")({
  head: () => ({ meta: [{ title: "Purchases — ABJAD ERP" }] }),
  component: PurchasesPage,
});
