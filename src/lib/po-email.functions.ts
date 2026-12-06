
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const sendPoEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { poId: string }) => {
    if (!input?.poId) {
      throw new Error("poId is required");
    }

    return input;
  })
  .handler(async ({ data, context }) => {
    const { sendPoEmailOnServer } = await import(
      "@/server/email/po-email.server"
    );

    return sendPoEmailOnServer(
      context.supabase,
      context.userId,
      data,
    );
  });
