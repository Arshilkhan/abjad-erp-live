-- Live updates: publish row changes on the business tables through Supabase
-- Realtime, so open pages refresh without a reload when anyone saves.
--
-- The app subscribes to these changes (src/features/realtime/realtime-sync.tsx)
-- and re-fetches whatever is on screen. Realtime applies each table's RLS
-- policies, so users only hear about rows they are allowed to read.
--
-- Left out on purpose:
--   google_drive_credentials  OAuth tokens
--   rate_limits               changes on every request
--   company_branding          rows hold images of up to ~1 MB each
--
-- Safe to run more than once.

BEGIN;

DO $$
DECLARE
  t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  -- A publication FOR ALL TABLES already covers everything.
  IF (SELECT puballtables FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;

  FOREACH t IN ARRAY ARRAY[
    'backup_history', 'backup_settings',
    'cd_items', 'cd_notes',
    'challan', 'challan_items',
    'company_bank_accounts', 'company_profile',
    'customer_credits', 'customer_opening_balances', 'customers',
    'f_year',
    'invoice_configuration', 'invoice_history', 'invoice_items', 'invoice_rejections',
    'invoice_settings', 'invoices',
    'payment_allocations', 'payments',
    'performa', 'performa_items',
    'product_categories', 'products',
    'profiles',
    'purchase_order_items', 'purchase_orders',
    'quotation', 'quotation_items',
    'rejected_inventory', 'stock_movements',
    'user_document_action_permissions', 'user_panel_permissions', 'user_roles',
    'vendors'
  ] LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
       ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

COMMIT;
