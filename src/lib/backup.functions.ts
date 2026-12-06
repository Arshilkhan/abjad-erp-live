
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("is_admin", {
    _user_id: context.userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Only administrators can manage backups.");
}

/** Returns the Google consent URL so the browser can start the OAuth flow. */
export const getGoogleDriveAuthUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);

    const { getRequest } = await import("@tanstack/react-start/server");
    const url = new URL(getRequest().url);
    const origin = `${url.protocol}//${url.host}`;

    const { buildConsentUrl } = await import("@/server/drive/google-drive.server");

    return {
      url: await buildConsentUrl(origin, context.userId),
    };
  });

export const getBackupStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);

    const { getCredentials } = await import("@/server/drive/google-drive.server");
    const cred = await getCredentials();

    const [{ data: settings }, { data: history }] = await Promise.all([
      context.supabase.from("backup_settings").select("*").limit(1).maybeSingle(),
      context.supabase
        .from("backup_history")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(20),
    ]);

    return {
      connected: !!cred,
      accountEmail: cred?.account_email ?? null,
      settings: settings ?? null,
      history: history ?? [],
    };
  });

export const saveBackupSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { frequency: string; hour_utc: number }) => {
    if (!["off", "daily", "weekly", "monthly"].includes(input?.frequency)) {
      throw new Error("Invalid backup frequency.");
    }

    const hour = Number(input.hour_utc);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
      throw new Error("Invalid backup hour.");
    }

    return { frequency: input.frequency, hour_utc: hour };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);

    const { data: existing } = await context.supabase
      .from("backup_settings")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (existing) {
      const { error } = await context.supabase
        .from("backup_settings")
        .update(data)
        .eq("id", (existing as any).id);

      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("backup_settings").insert(data);
      if (error) throw new Error(error.message);
    }

    return { ok: true };
  });

export const disconnectGoogleDrive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);

    const { disconnectDrive } = await import("@/server/drive/google-drive.server");
    await disconnectDrive();

    return { ok: true };
  });

export const runBackupNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);

    const { enforceRateLimit } = await import("@/server/rate-limit.server");
    await enforceRateLimit("backup-run", context.userId, 5, 3600);

    const { runBackup } = await import("@/server/backup/backup.server");
    return await runBackup({ trigger: "manual", userId: context.userId });
  });
