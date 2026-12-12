import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/features/auth/auth-context";
import { companyNameFromMatches, pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/")({
  head: ({ matches }) => ({
    meta: [
      { title: pageTitle(matches, "Workspace") },
      {
        name: "description",
        content: `Open the ${companyNameFromMatches(matches)} ERP workspace.`,
      },
      { property: "og:title", content: pageTitle(matches, "Workspace") },
      {
        property: "og:description",
        content: `Open the ${companyNameFromMatches(matches)} ERP workspace.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  return <Navigate to={user ? "/dashboard" : "/auth"} />;
}
