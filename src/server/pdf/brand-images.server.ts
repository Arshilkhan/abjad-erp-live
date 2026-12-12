import type { PDFDocument, PDFImage, PDFPage } from "pdf-lib";
import { decodeDataUrl, type DocumentBranding } from "@/lib/branding";

export type EmbeddedBranding = {
  logo: PDFImage | null;
  signature: PDFImage | null;
  stamp: PDFImage | null;
};

/** Reads the `branding` that fetchCompanyWithBranding() attaches to the company row. */
export function brandingOf(company: unknown): DocumentBranding {
  const b = (company as { branding?: Partial<DocumentBranding> } | null)?.branding;
  return { logo: b?.logo ?? null, signature: b?.signature ?? null, stamp: b?.stamp ?? null };
}

async function embed(pdf: PDFDocument, dataUrl: string | null): Promise<PDFImage | null> {
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded) return null;
  try {
    return decoded.mime === "image/png"
      ? await pdf.embedPng(decoded.bytes)
      : await pdf.embedJpg(decoded.bytes);
  } catch (error) {
    console.error("[pdf] could not embed branding image", error);
    return null;
  }
}

export async function embedBranding(pdf: PDFDocument, company: unknown): Promise<EmbeddedBranding> {
  const b = brandingOf(company);
  const [logo, signature, stamp] = await Promise.all([
    embed(pdf, b.logo),
    embed(pdf, b.signature),
    embed(pdf, b.stamp),
  ]);
  return { logo, signature, stamp };
}

/**
 * Stamp and signature over the "Authorised Signatory" box, the way they are
 * applied on paper: the stamp is centred on the box and larger than it, so it
 * spills over the edges and the text, and the signature is drawn on top of
 * the stamp. Call this after everything else on the page has been drawn so
 * both sit above the text.
 */
export function drawStampAndSignature(
  page: PDFPage,
  brand: EmbeddedBranding,
  box: { x: number; y: number; width: number; height: number },
) {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  const place = (img: PDFImage, maxW: number, maxH: number) => {
    const scale = Math.min(maxW / img.width, maxH / img.height);
    const width = img.width * scale;
    const height = img.height * scale;
    page.drawImage(img, { x: cx - width / 2, y: cy - height / 2, width, height });
  };

  if (brand.stamp) place(brand.stamp, box.width * 0.85, Math.max(box.height * 1.7, 70));
  if (brand.signature) place(brand.signature, box.width * 0.7, box.height * 0.75);
}
