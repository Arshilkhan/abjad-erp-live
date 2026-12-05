
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { BankAccount, CustomerForm, CustomerRow } from "./types";
import type { FinancialYear } from "@/components/reports/shared/useFinancialYears";
import { OPENING_BALANCE_PATTERN } from "./constants";

type UseCustomersOptions = {
  form: CustomerForm;
  editingId: string | null;
  selectedOpeningBalanceYear: FinancialYear | undefined;
  openingBalanceYearId: string;
  openingBalanceInput: string;
  onCustomerSaved: () => void;
};

export function useCustomers({
  form,
  editingId,
  selectedOpeningBalanceYear,
  openingBalanceYearId,
  openingBalanceInput,
  onCustomerSaved,
}: UseCustomersOptions) {
  const queryClient = useQueryClient();

  const bankAccountsQuery = useQuery<BankAccount[]>({
    queryKey: ["company-bank-accounts"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("company_bank_accounts")
        .select(`
          id,
          bank_name,
          account_holder_name,
          account_number,
          ifsc_code,
          branch_name,
          is_active,
          is_default,
          display_order
        `)
        .eq("is_active", true)
        .order("display_order", { ascending: true })
        .order("bank_name", { ascending: true });

      if (error) throw error;
      return (data ?? []) as BankAccount[];
    },
  });

  const customersQuery = useQuery<CustomerRow[]>({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("customers")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data ?? []) as CustomerRow[];
    },
  });

  const openingBalanceQuery = useQuery({
    queryKey: [
      "customer-opening-balance",
      editingId,
      selectedOpeningBalanceYear?.year_label,
    ],
    enabled: Boolean(editingId && selectedOpeningBalanceYear),
    queryFn: async () => {
      if (!editingId || !selectedOpeningBalanceYear) return null;

      const { data, error } = await supabase
        .from("customer_opening_balances")
        .select("opening_balance")
        .eq("customer_id", editingId)
        .eq("financial_year", selectedOpeningBalanceYear.year_label)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        ...form,
        credit_limit: Number(form.credit_limit) || 0,
        bank_account_id: form.bank_account_id || null,
      };

      const customersTable = (supabase as any).from("customers");

      if (editingId) {
        const { error } = await customersTable.update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await customersTable.insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Customer updated" : "Customer added");
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      onCustomerSaved();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveOpeningBalanceMutation = useMutation({
    mutationFn: async () => {
      if (!editingId) {
        throw new Error("Save the customer before adding an opening balance.");
      }

      if (
        !selectedOpeningBalanceYear ||
        !selectedOpeningBalanceYear.id ||
        !openingBalanceYearId
      ) {
        throw new Error("Please select a valid financial year.");
      }

      const value = openingBalanceInput.trim();

      if (!OPENING_BALANCE_PATTERN.test(value)) {
        throw new Error(
          "Enter a valid amount with up to 12 digits and 2 decimal places.",
        );
      }

      const amount = Number(value);
      if (!Number.isFinite(amount)) {
        throw new Error("Enter a valid opening balance.");
      }

      const { error } = await supabase.from("customer_opening_balances").upsert(
        {
          customer_id: editingId,
          financial_year: selectedOpeningBalanceYear.year_label,
          opening_balance: amount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "customer_id,financial_year" },
      );

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Opening balance saved");
      queryClient.invalidateQueries({
        queryKey: ["customer-opening-balance", editingId],
      });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to save opening balance");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("customers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deleted");
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return {
    bankAccounts: bankAccountsQuery.data ?? [],
    bankAccountsLoading: bankAccountsQuery.isLoading,
    bankAccountsError: bankAccountsQuery.error as Error | null,

    rows: customersQuery.data ?? [],
    customersLoading: customersQuery.isLoading,
    customersError: customersQuery.error,

    existingOpeningBalance: openingBalanceQuery.data,
    openingBalanceLoading: openingBalanceQuery.isLoading,

    save: saveMutation,
    saveOpeningBalance: saveOpeningBalanceMutation,
    remove: deleteMutation,
  };
}
