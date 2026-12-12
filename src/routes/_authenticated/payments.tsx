import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/features/payments/payments-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/payments")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Payments") }] }),
  component: PaymentsPage,
});
