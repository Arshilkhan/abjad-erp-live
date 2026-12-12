import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useRouter } from "@tanstack/react-router";
import type { Tables } from "@/integrations/supabase/types";

export type CompanyProfile = Tables<"company_profile">;
export type BankAccount = Tables<"company_bank_accounts">;

export const EMPTY_BANK_FORM = {
  bank_name: "",
  account_holder_name: "",
  account_number: "",
  ifsc_code: "",
  branch_name: "",
  branch_code: "",
  account_type: "Current",
  upi_id: "",
  is_default: false,
  is_active: true,
  notes: "",
};

export type BankForm = typeof EMPTY_BANK_FORM;

export function useCompanyProfile() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [state, setState] = useState<Partial<CompanyProfile>>({});
  const [bankForm, setBankForm] = useState<BankForm>({ ...EMPTY_BANK_FORM });
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankFormOpen, setBankFormOpen] = useState(false);

  const companyQuery = useQuery({
    queryKey: ["company"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_profile")
        .select("*")
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

  const company = companyQuery.data;

  const banksQuery = useQuery<BankAccount[]>({
    queryKey: ["company-bank-accounts"],
    enabled: !!company?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_bank_accounts")
        .select("*")
        .eq("company_profile_id", company!.id)
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) throw error;
      return (data ?? []) as BankAccount[];
    },
  });

  const bankAccounts = banksQuery.data ?? [];

  useEffect(() => {
    if (company) setState(company);
  }, [company]);

  const resetBankForm = () => {
    setBankForm({ ...EMPTY_BANK_FORM });
    setEditingBankId(null);
    setBankFormOpen(false);
  };

  const saveCompany = useMutation({
    mutationFn: async () => {
      const { id, created_at, updated_at, ...rest } = state;

      if (!rest.name?.trim()) {
        throw new Error("Please enter the company name.");
      }

      if (id) {
        const { error } = await supabase.from("company_profile").update(rest).eq("id", id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("company_profile").insert(rest);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Company profile saved successfully");
      queryClient.invalidateQueries({ queryKey: ["company"] });
      // The company name is used in page titles, the sign-in page and emails.
      queryClient
        .invalidateQueries({ queryKey: ["public-branding"] })
        .then(() => router.invalidate());
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveBankAccount = useMutation({
    mutationFn: async () => {
      if (!company?.id) {
        throw new Error("Save the company profile before adding bank accounts.");
      }

      if (!bankForm.bank_name.trim()) {
        throw new Error("Bank name is required.");
      }

      if (!bankForm.account_number.trim()) {
        throw new Error("Account number is required.");
      }

      if (!bankForm.ifsc_code.trim()) {
        throw new Error("IFSC code is required.");
      }

      const shouldBeDefault = bankForm.is_active && bankForm.is_default;

      if (shouldBeDefault) {
        const { error } = await supabase
          .from("company_bank_accounts")
          .update({ is_default: false })
          .eq("company_profile_id", company.id);

        if (error) throw error;
      }

      const payload = {
        ...bankForm,
        bank_name: bankForm.bank_name.trim(),
        account_holder_name: bankForm.account_holder_name.trim() || null,
        account_number: bankForm.account_number.trim(),
        ifsc_code: bankForm.ifsc_code.trim().toUpperCase(),
        branch_name: bankForm.branch_name.trim() || null,
        branch_code: bankForm.branch_code.trim() || null,
        account_type: bankForm.account_type || null,
        upi_id: bankForm.upi_id.trim() || null,
        notes: bankForm.notes.trim() || null,
        is_default: shouldBeDefault,
        company_profile_id: company.id,
      };

      if (editingBankId) {
        const { error } = await supabase
          .from("company_bank_accounts")
          .update(payload)
          .eq("id", editingBankId)
          .eq("company_profile_id", company.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("company_bank_accounts").insert({
          ...payload,
          display_order: bankAccounts.length,
        });

        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(
        editingBankId ? "Bank account updated successfully" : "Bank account added successfully",
      );
      resetBankForm();
      queryClient.invalidateQueries({ queryKey: ["company-bank-accounts"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteBankAccount = useMutation({
    mutationFn: async (accountId: string) => {
      if (!company?.id) throw new Error("Company profile not found.");

      const { error } = await supabase
        .from("company_bank_accounts")
        .delete()
        .eq("id", accountId)
        .eq("company_profile_id", company.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bank account deleted");
      queryClient.invalidateQueries({ queryKey: ["company-bank-accounts"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const setDefaultBankAccount = useMutation({
    mutationFn: async (accountId: string) => {
      if (!company?.id) throw new Error("Company profile not found.");

      const { error: clearError } = await supabase
        .from("company_bank_accounts")
        .update({ is_default: false })
        .eq("company_profile_id", company.id);

      if (clearError) throw clearError;

      const { error } = await supabase
        .from("company_bank_accounts")
        .update({ is_default: true })
        .eq("id", accountId)
        .eq("company_profile_id", company.id)
        .eq("is_active", true);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Default bank account updated");
      queryClient.invalidateQueries({ queryKey: ["company-bank-accounts"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const editBankAccount = (account: BankAccount) => {
    setEditingBankId(account.id);
    setBankForm({
      bank_name: account.bank_name ?? "",
      account_holder_name: account.account_holder_name ?? "",
      account_number: account.account_number ?? "",
      ifsc_code: account.ifsc_code ?? "",
      branch_name: account.branch_name ?? "",
      branch_code: account.branch_code ?? "",
      account_type: account.account_type ?? "Current",
      upi_id: account.upi_id ?? "",
      is_default: account.is_default,
      is_active: account.is_active,
      notes: account.notes ?? "",
    });
    setBankFormOpen(true);
  };

  return {
    company,
    companyLoading: companyQuery.isLoading,
    companyError: companyQuery.error,

    state,
    setState,

    bankAccounts,
    banksLoading: banksQuery.isLoading,
    banksError: banksQuery.error,

    bankForm,
    setBankForm,
    editingBankId,
    bankFormOpen,
    setBankFormOpen,
    resetBankForm,
    editBankAccount,

    saveCompany,
    saveBankAccount,
    deleteBankAccount,
    setDefaultBankAccount,
  };
}
