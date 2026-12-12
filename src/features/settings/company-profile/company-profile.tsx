import { CompanyInformationSection } from "./components/company-information-section";
import { BankAccountsSection } from "./components/bank-accounts-section";
import { BrandingSection } from "./components/branding-section";
import { useCompanyProfile } from "./use-company-profile";

export function CompanyProfile() {
  const profile = useCompanyProfile();

  if (profile.companyLoading) {
    return <div className="text-sm text-muted-foreground">Loading company profile…</div>;
  }

  return (
    <div className="space-y-4">
      <CompanyInformationSection
        state={profile.state}
        setState={profile.setState}
        saving={profile.saveCompany.isPending}
        onSave={() => profile.saveCompany.mutate()}
      />

      <BrandingSection companyId={profile.company?.id} />

      <BankAccountsSection
        companyId={profile.company?.id}
        bankAccounts={profile.bankAccounts}
        loading={profile.banksLoading}
        error={profile.banksError as Error | null}
        bankForm={profile.bankForm}
        setBankForm={profile.setBankForm}
        editingBankId={profile.editingBankId}
        bankFormOpen={profile.bankFormOpen}
        setBankFormOpen={profile.setBankFormOpen}
        resetBankForm={profile.resetBankForm}
        editBankAccount={profile.editBankAccount}
        saving={profile.saveBankAccount.isPending}
        deleting={profile.deleteBankAccount.isPending}
        savingDefault={profile.setDefaultBankAccount.isPending}
        onSave={() => profile.saveBankAccount.mutate()}
        onDelete={(id) => {
          if (
            window.confirm(
              `Delete the bank account? Customers assigned to it will have no bank account assigned.`,
            )
          ) {
            profile.deleteBankAccount.mutate(id);
          }
        }}
        onSetDefault={(id) => profile.setDefaultBankAccount.mutate(id)}
      />
    </div>
  );
}
