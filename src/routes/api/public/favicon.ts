import { createFileRoute } from "@tanstack/react-router";

/**
 * Browser tab icon: the company logo from Settings → Company Profile, or a
 * neutral placeholder until one is uploaded.
 */
export const Route = createFileRoute("/api/public/favicon")({
  server: {
    handlers: {
      GET: async () => handle(),
    },
  },
});

const FALLBACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="#1f2937"/>
<path d="M18 16h28v6H25v7h18v6H25v7h21v6H18z" fill="#fff"/>
</svg>`;

async function handle(): Promise<Response> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { decodeDataUrl } = await import("@/lib/branding");
    const { data } = await supabase.rpc("get_public_branding", { include_logo: true });
    const logo = (data as { logo?: string | null } | null)?.logo ?? null;
    const decoded = decodeDataUrl(logo);

    if (decoded) {
      return new Response(decoded.bytes, {
        headers: {
          "Content-Type": decoded.mime,
          "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
        },
      });
    }
  } catch (error) {
    console.error("[favicon] could not load company logo", error);
  }

  return new Response(FALLBACK_SVG, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=300",
    },
  });
}
