import { useEffect, useRef } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/auth-context";
import { supabase } from "@/integrations/supabase/client";

// Live updates. While someone is signed in, listen for row changes on the
// published tables (migration 20261216000100_realtime_publication) and
// re-fetch whatever is on screen, so a save by this user, in another tab or by
// a colleague shows up without a reload.
//
// Every visible query is refreshed rather than a per-table list of keys: the
// same table feeds many screens (lists, folders, dashboard, reports), and a
// list of keys would drift out of date. Only queries in use are re-fetched;
// the rest are marked stale and load fresh when next opened. Edit forms copy
// their data in once, so a refresh never overwrites what is being typed.

/** Wait this long after the last change before refreshing, so a burst (bulk import) is one refresh. */
const QUIET_MS = 300;
/** ...but never longer than this. */
const MAX_WAIT_MS = 1500;

/** Tables whose changes alter the signed-in user's access. */
const ACCESS_TABLES = new Set([
  "user_roles",
  "user_panel_permissions",
  "user_document_action_permissions",
]);

/** Expensive queries (they carry the logo) that only depend on the company profile. */
const BRANDING_KEYS = new Set(["public-branding", "company-branding"]);

export function RealtimeSync() {
  const queryClient = useQueryClient();
  const { user, refreshAccess } = useAuth();
  const userId = user?.id;

  // refreshAccess changes identity on every auth render; keep the latest in a ref.
  const refreshAccessRef = useRef(refreshAccess);
  refreshAccessRef.current = refreshAccess;

  useEffect(() => {
    if (!userId) return;

    let quietTimer: ReturnType<typeof setTimeout> | undefined;
    let maxTimer: ReturnType<typeof setTimeout> | undefined;
    let includeBranding = false;
    let accessChanged = false;

    const flush = () => {
      clearTimeout(quietTimer);
      clearTimeout(maxTimer);
      quietTimer = maxTimer = undefined;

      const withBranding = includeBranding;
      includeBranding = false;
      void queryClient.invalidateQueries({
        predicate: (query: Query) => withBranding || !BRANDING_KEYS.has(String(query.queryKey[0])),
      });

      if (accessChanged) {
        accessChanged = false;
        void refreshAccessRef.current();
      }
    };

    const schedule = (table: string) => {
      if (table === "company_profile") includeBranding = true;
      if (ACCESS_TABLES.has(table)) accessChanged = true;
      clearTimeout(quietTimer);
      quietTimer = setTimeout(flush, QUIET_MS);
      maxTimer ??= setTimeout(flush, MAX_WAIT_MS);
    };

    let subscribedBefore = false;
    const channel = supabase
      .channel(`db-changes-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public" }, (payload) =>
        schedule(payload.table),
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        // After a dropped connection (sleep, network loss) changes may have
        // been missed, so refresh everything once on reconnect.
        if (subscribedBefore) {
          includeBranding = true;
          accessChanged = true;
          flush();
        }
        subscribedBefore = true;
      });

    return () => {
      clearTimeout(quietTimer);
      clearTimeout(maxTimer);
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  return null;
}
