import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/features/payments/payments-page";

export const Route = createFileRoute("/_authenticated/payments")({
  head: () => ({ meta: [{ title: "Payments — ABJAD ERP" }] }),
  component: PaymentsPage,
});
