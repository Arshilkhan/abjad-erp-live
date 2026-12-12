import { createFileRoute } from "@tanstack/react-router";
import { CustomersPage } from "@/features/customers/customers-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/customers")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Customers") }] }),
  component: CustomersPage,
});
