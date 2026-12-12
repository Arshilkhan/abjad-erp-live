import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { CompanyBrandingRow } from "@/lib/branding";

export type BrandingDraft = Pick<
  CompanyBrandingRow,
  "logo_data" | "signature_data" | "stamp_data" | "show_signature" | "show_stamp"
>;

const EMPTY_DRAFT: BrandingDraft = {
  logo_data: null,
  signature_data: null,
  stamp_data: null,
  show_signature: false,
  show_stamp: false,
};

export function useCompanyBranding(companyId: string | undefined) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [draft, setDraft] = useState<BrandingDraft>(EMPTY_DRAFT);

  const query = useQuery({
    queryKey: ["company-branding", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_branding")
        .select("logo_data, signature_data, stamp_data, show_signature, show_stamp")
        .eq("company_profile_id", companyId!)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });

  useEffect(() => {
    setDraft(query.data ?? EMPTY_DRAFT);
  }, [query.data]);

  const saved = query.data ?? EMPTY_DRAFT;
  const dirty = (Object.keys(EMPTY_DRAFT) as (keyof BrandingDraft)[]).some(
    (key) => draft[key] !== saved[key],
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!companyId) throw new Error("Save the company profile first.");
      const { error } = await supabase.from("company_branding").upsert(
        {
          company_profile_id: companyId,
          ...draft,
          // A switched-on toggle with no image would print nothing; keep them consistent.
          show_signature: draft.show_signature && !!draft.signature_data,
          show_stamp: draft.show_stamp && !!draft.stamp_data,
        },
        { onConflict: "company_profile_id" },
      );
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Logo, signature and stamp saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["company-branding"] }),
        queryClient.invalidateQueries({ queryKey: ["public-branding"] }),
        queryClient.invalidateQueries({ queryKey: ["invoice"] }),
      ]);
      router.invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return {
    draft,
    setDraft,
    dirty,
    loading: query.isLoading,
    error: query.error as Error | null,
    saving: save.isPending,
    onSave: () => save.mutate(),
    onReset: () => setDraft(saved),
  };
}
