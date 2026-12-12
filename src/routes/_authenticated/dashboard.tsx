import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Dashboard") }] }),
  component: DashboardPage,
});
