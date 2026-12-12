import type { DocumentBranding } from "@/lib/branding";

function brandingOf(company: unknown): DocumentBranding {
  const b = (company as { branding?: Partial<DocumentBranding> } | null)?.branding;
  return { logo: b?.logo ?? null, signature: b?.signature ?? null, stamp: b?.stamp ?? null };
}

/** Company logo in a printable document header. Renders nothing without a logo. */
export function PrintableLogo({ company, height = 80 }: { company: unknown; height?: number }) {
  const { logo } = brandingOf(company);
  if (!logo) return null;
  const name = (company as { name?: string } | null)?.name;
  return (
    <img
      src={logo}
      alt={name ? `${name} logo` : "Company logo"}
      style={{ height, width: "auto", maxWidth: 220, objectFit: "contain" }}
    />
  );
}

/**
 * Stamp and signature over the "Authorised Signatory" box, as applied on
 * paper: the stamp is centred and larger than the box, spilling over its
 * edges and text, and the signature sits on top of it. Render inside a
 * `position: relative` box. Renders nothing when neither is enabled.
 */
export function PrintableSignOff({ company }: { company: unknown }) {
  const { signature, stamp } = brandingOf(company);
  if (!signature && !stamp) return null;
  const centred = {
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    objectFit: "contain",
    pointerEvents: "none",
  } as const;
  return (
    <>
      {stamp && (
        <img
          src={stamp}
          alt="Company stamp"
          style={{ ...centred, zIndex: 1, height: "170%", maxWidth: "85%" }}
        />
      )}
      {signature && (
        <img
          src={signature}
          alt="Authorised signature"
          style={{ ...centred, zIndex: 2, height: "75%", maxWidth: "70%" }}
        />
      )}
    </>
  );
}
