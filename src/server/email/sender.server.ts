// Server-only. Builds the "From" header for outgoing email: the company name
// from Settings → Company Profile and the address in RESEND_FROM_ADDRESS.

export async function emailFrom(): Promise<string> {
  const { emailMode } = await import("./delivery.server");
  const address =
    process.env["RESEND_FROM_ADDRESS"]?.trim() ||
    // Outbox mode sends nothing, so it needs no verified sender.
    (emailMode() === "outbox" ? "outbox@example.invalid" : undefined);
  if (!address) {
    throw new Error(
      "RESEND_FROM_ADDRESS is not configured. Set it to an address on a domain verified in Resend.",
    );
  }
  // Already in "Name <address>" form: use as is.
  if (address.includes("<")) return address;

  const name = (await companyName()).replace(/["<>]/g, "");
  return `${name} <${address}>`;
}

export async function companyName(): Promise<string> {
  const { FALLBACK_COMPANY_NAME } = await import("@/lib/branding");
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("company_profile")
      .select("name")
      .limit(1)
      .maybeSingle();
    return data?.name?.trim() || FALLBACK_COMPANY_NAME;
  } catch {
    return FALLBACK_COMPANY_NAME;
  }
}
