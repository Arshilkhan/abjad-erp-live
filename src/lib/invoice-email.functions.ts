
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const sendInvoiceEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { invoiceId: string; kind?: string }) => {
    if (!input?.invoiceId) {
      throw new Error("invoiceId is required");
    }

    return input;
  })
  .handler(async ({ data, context }) => {
    const { sendInvoiceEmailOnServer } = await import(
      "@/server/email/invoice-email.server"
    );

    return sendInvoiceEmailOnServer(
      context.supabase,
      context.userId,
      data,
    );
  });
