import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InvoiceConfigurationTab } from "@/features/settings/invoice-configuration-tab";
import { CompanyProfile } from "@/features/settings/company-profile/company-profile";
import { pageTitle } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/settings")({
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches, "Settings") }] }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Configure invoice fields, company profile, and financial year."
      />

      <Tabs defaultValue="config">
        <TabsList>
          <TabsTrigger value="config">Invoice Configuration</TabsTrigger>
          <TabsTrigger value="company">Company Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="config">
          <InvoiceConfigurationTab />
        </TabsContent>

        <TabsContent value="company">
          <CompanyProfile />
        </TabsContent>
      </Tabs>
    </>
  );
}
