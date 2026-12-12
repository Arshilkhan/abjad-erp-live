import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/integrations/supabase/types";

/** Shown wherever the company name is needed but no company profile exists yet. */
export const FALLBACK_COMPANY_NAME = "ERP";

export type CompanyBrandingRow = Tables<"company_branding">;

/** Branding as documents use it: signature/stamp are null unless enabled. */
export type DocumentBranding = {
  logo: string | null;
  signature: string | null;
  stamp: string | null;
};

export type PublicBranding = {
  name: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  logo: string | null;
  has_logo: boolean;
};

export function toDocumentBranding(
  row: Pick<
    CompanyBrandingRow,
    "logo_data" | "signature_data" | "stamp_data" | "show_signature" | "show_stamp"
  > | null,
): DocumentBranding {
  return {
    logo: row?.logo_data ?? null,
    signature: row?.show_signature ? (row.signature_data ?? null) : null,
    stamp: row?.show_stamp ? (row.stamp_data ?? null) : null,
  };
}

/**
 * Loads the company profile together with its document branding, attached as
 * `branding`. Works with the browser client, a user-scoped server client or
 * the service-role client. A missing company_branding table (migration not
 * applied yet) is treated as "no branding".
 */
export async function fetchCompanyWithBranding(client: SupabaseClient<Database>) {
  const { data: company, error } = await client
    .from("company_profile")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!company) return null;

  const { data: branding } = await client
    .from("company_branding")
    .select("logo_data, signature_data, stamp_data, show_signature, show_stamp")
    .eq("company_profile_id", company.id)
    .maybeSingle();

  return {
    ...company,
    branding: toDocumentBranding(branding ?? null),
  } as Tables<"company_profile"> & {
    branding: DocumentBranding;
  };
}

function normalisePublicBranding(data: unknown): PublicBranding | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    name: str(d["name"]),
    email: str(d["email"]),
    website: str(d["website"]),
    address: str(d["address"]),
    logo: str(d["logo"]),
    has_logo: d["has_logo"] === true,
  };
}

async function fetchPublicBranding(includeLogo: boolean): Promise<PublicBranding | null> {
  try {
    const { data, error } = await supabase.rpc("get_public_branding", {
      include_logo: includeLogo,
    });
    if (error) return null;
    return normalisePublicBranding(data);
  } catch {
    return null;
  }
}

/** Name / email / website only: small enough to load on every page. */
export const publicBrandingQuery = queryOptions({
  queryKey: ["public-branding"],
  queryFn: () => fetchPublicBranding(false),
  staleTime: 5 * 60 * 1000,
});

/** Same, plus the logo data URL. Used by the sign-in and privacy pages. */
export const publicBrandingWithLogoQuery = queryOptions({
  queryKey: ["public-branding", "logo"],
  queryFn: () => fetchPublicBranding(true),
  staleTime: 5 * 60 * 1000,
});

export function companyDisplayName(branding: { name?: string | null } | null | undefined) {
  return branding?.name?.trim() || FALLBACK_COMPANY_NAME;
}

type HeadMatch = { loaderData?: unknown };

/** Company name from the root route's loader, for use inside `head()`. */
export function companyNameFromMatches(matches: readonly HeadMatch[] | undefined) {
  const root = matches?.[0]?.loaderData as PublicBranding | null | undefined;
  return companyDisplayName(root);
}

/** "<page> — <company name>" for route `head()` titles. */
export function pageTitle(matches: readonly HeadMatch[] | undefined, page: string) {
  return `${page} — ${companyNameFromMatches(matches)}`;
}

/** Splits a data URL into mime type and raw bytes (for pdf-lib, favicon route). */
export function decodeDataUrl(dataUrl: string | null | undefined) {
  if (!dataUrl) return null;
  const m = /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const bin = atob(m[2]!);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { mime: m[1] as "image/png" | "image/jpeg", bytes };
}

export function slugify(value: string | null | undefined, fallback = "erp") {
  const s = (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return s || fallback;
}
