-- =====================================================================
-- Sync schema: brings every client up to the production schema (abjad-erp-live, Dec 12 2026).
-- Written for aditya-erp-live, which was missing these pieces. Safe to run on any client and
-- safe to re-run: on a database that already matches, it changes nothing.
--
-- What it does:
--   1. Recreates the auth.users trigger that gives every new sign-up a profile and a role,
--      and backfills a profile + 'viewer' role for users who signed up while it was missing.
--   2. Adds bank-account columns to invoices / proformas / quotations.
--   3. Copies bank details from company_profile into company_bank_accounts (only if that
--      company has no bank account yet), then drops the old company_profile bank_* columns.
--   4. Replaces the invoice-number unique index with the per-document-type one.
--   5. Allows credit/debit-note permissions to be granted (check constraint + function).
--   6. Fixes challan numbering in save_sales_document (regex was '\\d', never matched).
-- =====================================================================

BEGIN;

-- 1. New-user trigger ---------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (id, full_name, email)
SELECT u.id, COALESCE(u.raw_user_meta_data->>'full_name', u.email), u.email
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'viewer'::public.app_role
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id);

-- 2. Bank account on sales documents --------------------------------------------
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_account_id uuid;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_name_snapshot text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_account_holder_snapshot text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_account_number_snapshot text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_ifsc_snapshot text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_branch_snapshot text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_branch_code_snapshot text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS bank_upi_id_snapshot text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_bank_account_id_fkey' AND conrelid = 'public.invoices'::regclass) THEN
    ALTER TABLE public.invoices ADD CONSTRAINT invoices_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_invoices_bank_account ON public.invoices USING btree (bank_account_id);

ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_account_id uuid;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_name_snapshot text;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_account_holder_snapshot text;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_account_number_snapshot text;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_ifsc_snapshot text;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_branch_snapshot text;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_branch_code_snapshot text;
ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS bank_upi_id_snapshot text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performa_bank_account_id_fkey' AND conrelid = 'public.performa'::regclass) THEN
    ALTER TABLE public.performa ADD CONSTRAINT performa_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_performa_bank_account ON public.performa USING btree (bank_account_id);

ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_account_id uuid;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_name_snapshot text;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_account_holder_snapshot text;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_account_number_snapshot text;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_ifsc_snapshot text;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_branch_snapshot text;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_branch_code_snapshot text;
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS bank_upi_id_snapshot text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quotation_bank_account_id_fkey' AND conrelid = 'public.quotation'::regclass) THEN
    ALTER TABLE public.quotation ADD CONSTRAINT quotation_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_quotation_bank_account ON public.quotation USING btree (bank_account_id);

-- 3. Move company_profile bank details into company_bank_accounts -------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'company_profile' AND column_name = 'bank_name') THEN
    EXECUTE $sql$
      INSERT INTO public.company_bank_accounts
        (company_profile_id, bank_name, account_holder_name, account_number, ifsc_code,
         branch_name, branch_code, is_default, is_active, display_order)
      SELECT cp.id, NULLIF(btrim(cp.bank_name), ''), cp.name, NULLIF(btrim(cp.bank_account), ''),
             NULLIF(btrim(cp.bank_ifsc), ''), NULLIF(btrim(cp.bank_branch), ''),
             NULLIF(btrim(cp.bank_branch_code), ''), true, true, 0
      FROM public.company_profile cp
      WHERE (COALESCE(btrim(cp.bank_name), '') <> ''
         OR COALESCE(btrim(cp.bank_account), '') <> ''
         OR COALESCE(btrim(cp.bank_ifsc), '') <> '')
        AND NOT EXISTS (SELECT 1 FROM public.company_bank_accounts b WHERE b.company_profile_id = cp.id)
    $sql$;
  END IF;
END $$;

ALTER TABLE public.company_profile
  DROP COLUMN IF EXISTS bank_name,
  DROP COLUMN IF EXISTS bank_account,
  DROP COLUMN IF EXISTS bank_ifsc,
  DROP COLUMN IF EXISTS bank_branch,
  DROP COLUMN IF EXISTS bank_branch_code;

-- 4. Invoice numbers are unique per document type + financial year -------------
CREATE UNIQUE INDEX IF NOT EXISTS invoices_type_fy_number_uidx ON public.invoices USING btree (invoice_type, financial_year_id, lower(btrim(invoice_number))) WHERE (invoice_number IS NOT NULL);
DROP INDEX IF EXISTS public.invoices_financial_year_invoice_number_key;
DROP INDEX IF EXISTS public.invoices_invoice_number_fy_uidx;

-- 5. Credit/debit-note permissions ----------------------------------------------
ALTER TABLE public.user_document_action_permissions
  DROP CONSTRAINT IF EXISTS user_document_action_permissions_document_kind_check;
ALTER TABLE public.user_document_action_permissions
  ADD CONSTRAINT user_document_action_permissions_document_kind_check
  CHECK ((document_kind = ANY (ARRAY['tax_invoice'::text, 'proforma'::text, 'quotation'::text, 'delivery_challan'::text, 'credit_note'::text, 'debit_note'::text])));

CREATE OR REPLACE FUNCTION public.can_perform_document_action(_document_kind text, _action text, _user_id uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _panel text;
BEGIN
  IF _user_id IS NULL THEN
    RETURN false;
  END IF;

  IF _document_kind NOT IN (
    'tax_invoice',
    'proforma',
    'quotation',
    'delivery_challan',
    'credit_note',
    'debit_note'
  ) THEN
    RETURN false;
  END IF;

  IF _action NOT IN (
    'create',
    'duplicate',
    'cancel',
    'download_pdf'
  ) THEN
    RETURN false;
  END IF;

  -- Admins and super admins retain unrestricted access.
  IF public.has_role(_user_id, 'admin')
     OR public.has_role(_user_id, 'super_admin') THEN
    RETURN true;
  END IF;

  -- Map each document kind to its panel.
  _panel := CASE _document_kind
    WHEN 'tax_invoice' THEN 'invoices'
    WHEN 'proforma' THEN 'proforma-form'
    WHEN 'quotation' THEN 'quotations'
    WHEN 'delivery_challan' THEN 'challans'
    WHEN 'credit_note' THEN 'credit-debit-notes'
    WHEN 'debit_note' THEN 'credit-debit-notes'
  END;

  -- View access is always required.
  IF NOT EXISTS (
    SELECT 1
    FROM public.user_panel_permissions p
    WHERE p.user_id = _user_id
      AND p.panel = _panel
  ) THEN
    RETURN false;
  END IF;

  -- Check the individual action grant.
  RETURN EXISTS (
    SELECT 1
    FROM public.user_document_action_permissions p
    WHERE p.user_id = _user_id
      AND p.document_kind = _document_kind
      AND p.action = _action
  );
END;
$function$;

-- 6. save_sales_document (production version) -----------------------------------
CREATE OR REPLACE FUNCTION public.save_sales_document(p_kind text, p_edit_id uuid, p_payload jsonb, p_items jsonb, p_customer jsonb, p_options jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_table text;
  v_items_table text;
  v_prefix text;
  v_is_edit boolean := p_edit_id IS NOT NULL;
  v_is_challan boolean := p_kind = 'delivery_challan';
  v_is_tax boolean := p_kind = 'tax_invoice';
  v_imported boolean := COALESCE((p_options ->> 'imported')::boolean, false);

  v_cust public.customers%ROWTYPE;
  v_cust_id uuid;
  v_name text;
  v_company text;
  v_address text;
  v_mobile text;
  v_email text;
  v_gst text;
  v_patch_company boolean;
  v_patch_contact boolean;
  v_patch_address boolean;
  v_patch_mobile boolean;
  v_patch_email boolean;
  v_patch_gst boolean;

  v_payload jsonb;
  v_cols text;
  v_id uuid;
  v_number text;
  v_slug text;
  v_seq bigint;

  v_item jsonb;
  v_row jsonb;
  v_rows jsonb := '[]'::jsonb;
  v_pid uuid;
  v_typed text;
  v_desc text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to save documents.' USING ERRCODE = '42501';
  END IF;

  CASE p_kind
    WHEN 'tax_invoice' THEN
      v_table := 'invoices'; v_items_table := 'invoice_items'; v_prefix := '';
    WHEN 'proforma' THEN
      v_table := 'performa'; v_items_table := 'performa_items'; v_prefix := 'pf-';
    WHEN 'quotation' THEN
      v_table := 'quotation'; v_items_table := 'quotation_items'; v_prefix := 'qt-';
    WHEN 'delivery_challan' THEN
      v_table := 'challan'; v_items_table := 'challan_items'; v_prefix := 'dc-';
    ELSE
      RAISE EXCEPTION 'Unsupported document kind: %', p_kind USING ERRCODE = '22023';
  END CASE;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Document payload must be a JSON object.' USING ERRCODE = '22023';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Add at least one item' USING ERRCODE = '22023';
  END IF;

  IF NOT v_is_edit AND NOT public.can_perform_document_action(p_kind, 'create') THEN
    RAISE EXCEPTION 'You do not have permission to create this document.' USING ERRCODE = '42501';
  END IF;

  v_name := btrim(COALESCE(p_customer ->> 'name', ''));
  v_company := COALESCE(p_customer ->> 'company', '');
  v_address := COALESCE(p_customer ->> 'address', '');
  v_mobile := COALESCE(p_customer ->> 'mobile', '');
  v_email := COALESCE(p_customer ->> 'email', '');
  v_gst := COALESCE(p_customer ->> 'gst', '');
  v_cust_id := NULLIF(p_customer ->> 'id', '')::uuid;

  IF v_cust_id IS NOT NULL THEN
    SELECT * INTO v_cust FROM public.customers WHERE id = v_cust_id;
  END IF;

  IF v_cust.id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('customer:' || lower(v_name)));

    IF v_name <> '' THEN
      SELECT * INTO v_cust
      FROM public.customers
      WHERE lower(COALESCE(customer_name, '')) = lower(v_name)
         OR lower(COALESCE(company_name, '')) = lower(v_name)
      ORDER BY created_at
      LIMIT 1;
    END IF;
  END IF;

  IF v_cust.id IS NOT NULL THEN
    v_patch_company := btrim(v_company) <> '' AND v_company IS DISTINCT FROM COALESCE(v_cust.company_name, '');
    v_patch_contact := v_name <> '' AND v_name IS DISTINCT FROM COALESCE(v_cust.contact_person, '');
    v_patch_address := btrim(v_address) <> '' AND v_address IS DISTINCT FROM COALESCE(v_cust.billing_address, '');
    v_patch_mobile := btrim(v_mobile) <> '' AND v_mobile IS DISTINCT FROM COALESCE(v_cust.mobile, '');
    v_patch_email := btrim(v_email) <> '' AND v_email IS DISTINCT FROM COALESCE(v_cust.email, '');
    v_patch_gst := btrim(v_gst) <> '' AND v_gst IS DISTINCT FROM COALESCE(v_cust.gst_number, '');

    IF v_patch_company OR v_patch_contact OR v_patch_address OR v_patch_mobile OR v_patch_email OR v_patch_gst THEN
      UPDATE public.customers
      SET company_name = CASE WHEN v_patch_company THEN btrim(v_company) ELSE company_name END,
          contact_person = CASE WHEN v_patch_contact THEN v_name ELSE contact_person END,
          billing_address = CASE WHEN v_patch_address THEN btrim(v_address) ELSE billing_address END,
          mobile = CASE WHEN v_patch_mobile THEN btrim(v_mobile) ELSE mobile END,
          email = CASE WHEN v_patch_email THEN btrim(v_email) ELSE email END,
          gst_number = CASE WHEN v_patch_gst THEN btrim(v_gst) ELSE gst_number END
      WHERE id = v_cust.id
      RETURNING * INTO v_cust;
    END IF;
  ELSE
    INSERT INTO public.customers (
      customer_name, company_name, contact_person, billing_address, mobile, email, gst_number, created_by
    )
    VALUES (
      v_name,
      NULLIF(btrim(v_company), ''),
      NULLIF(v_name, ''),
      NULLIF(btrim(v_address), ''),
      NULLIF(btrim(v_mobile), ''),
      NULLIF(btrim(v_email), ''),
      NULLIF(btrim(v_gst), ''),
      v_uid
    )
    RETURNING * INTO v_cust;
  END IF;

  v_payload := p_payload - ARRAY[
    'id', 'created_by', 'created_at', 'updated_at', 'financial_year_id', 'amount_paid',
    'is_imported', 'import_source', 'cancelled_at', 'cancelled_by', 'cancellation_reason'
  ];

  v_payload := v_payload || jsonb_build_object(
    'invoice_type', p_kind,
    'customer_id', v_cust.id,
    'customer_name_snapshot', COALESCE(NULLIF(v_cust.company_name, ''), v_cust.customer_name),
    'customer_gst_snapshot', v_cust.gst_number,
    'customer_address_snapshot', COALESCE(NULLIF(btrim(v_address), ''), v_cust.billing_address)
  );

  IF v_is_challan THEN
    v_payload := v_payload - 'invoice_number';
  ELSE
    v_number := btrim(COALESCE(v_payload ->> 'invoice_number', ''));
    IF v_number = '' THEN
      RAISE EXCEPTION 'Document number is mandatory.' USING ERRCODE = '22023';
    END IF;
    v_payload := v_payload || jsonb_build_object('invoice_number', v_number);
  END IF;

  BEGIN
    IF v_is_edit THEN
      SELECT string_agg(format('%I', k), ', ' ORDER BY k) INTO v_cols FROM jsonb_object_keys(v_payload) AS k;

      EXECUTE format(
        'UPDATE public.%I SET (%s) = (SELECT %s FROM jsonb_populate_record(NULL::public.%I, $1)) WHERE id = $2 RETURNING id, invoice_number',
        v_table, v_cols, v_cols, v_table
      ) INTO v_id, v_number USING v_payload, p_edit_id;

      IF v_id IS NULL THEN
        RAISE EXCEPTION 'Document not found or you do not have permission to edit it.' USING ERRCODE = 'P0002';
      END IF;

      EXECUTE format('DELETE FROM public.%I WHERE invoice_id = $1', v_items_table) USING v_id;
    ELSE
      v_payload := v_payload || jsonb_build_object('created_by', v_uid);

      IF v_is_tax AND v_imported THEN
        v_payload := v_payload || jsonb_build_object('is_imported', true, 'import_source', 'manual');
      END IF;

      IF v_is_challan THEN
        PERFORM pg_advisory_xact_lock(hashtext('doc-number:' || v_table));

        v_slug := lower(COALESCE(
          NULLIF(v_company, ''),
          NULLIF(v_cust.company_name, ''),
          NULLIF(v_cust.customer_name, ''),
          NULLIF(v_name, ''),
          'customer'
        ));
        v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '-', 'g');
        v_slug := regexp_replace(v_slug, '^-+|-+$', '', 'g');
        IF v_slug = '' THEN
          v_slug := 'customer';
        END IF;

        EXECUTE format(
          'SELECT COALESCE(max((regexp_match(invoice_number, $1, ''i''))[1]::bigint), 0) FROM public.%I',
          v_table
        ) INTO v_seq USING '^' || v_prefix || '(\d+)-';

        v_number := v_prefix || (v_seq + 1)::text || '-' || v_slug;
        v_payload := v_payload || jsonb_build_object('invoice_number', v_number);
      END IF;

      SELECT string_agg(format('%I', k), ', ' ORDER BY k) INTO v_cols FROM jsonb_object_keys(v_payload) AS k;

      EXECUTE format(
        'INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_record(NULL::public.%I, $1) RETURNING id, invoice_number',
        v_table, v_cols, v_cols, v_table
      ) INTO v_id, v_number USING v_payload;
    END IF;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'This document number is already in use in this financial year.' USING ERRCODE = '23505';
  END;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_pid := NULLIF(v_item ->> 'product_id', '')::uuid;
    v_typed := btrim(COALESCE(v_item ->> 'product_text', ''));

    IF v_pid IS NULL AND v_typed <> '' THEN
      SELECT id INTO v_pid
      FROM public.products
      WHERE lower(COALESCE(product_name, '')) = lower(v_typed)
      ORDER BY created_at
      LIMIT 1;

      IF v_pid IS NULL THEN
        INSERT INTO public.products (
          product_name, hsn_code, description, unit, selling_price, gst_percentage, stock_quantity
        )
        VALUES (
          v_typed,
          NULLIF(v_item ->> 'hsn_code', ''),
          NULLIF(v_item ->> 'description', ''),
          NULLIF(v_item ->> 'uom', ''),
          COALESCE(NULLIF(v_item ->> 'unit_rate', '')::numeric, 0),
          COALESCE(NULLIF(v_item ->> 'tax_pct', '')::numeric, 0),
          COALESCE(NULLIF(v_item ->> 'quantity', '')::numeric, 0)
        )
        RETURNING id INTO v_pid;
      END IF;
    END IF;

    v_desc := COALESCE(NULLIF(v_item ->> 'description', ''), v_typed);

    v_row := (v_item - 'product_text') || jsonb_build_object(
      'invoice_id', v_id,
      'product_id', v_pid,
      'description', v_desc
    );

    v_rows := v_rows || jsonb_build_array(v_row);
  END LOOP;

  IF v_is_challan THEN
    EXECUTE format(
      'INSERT INTO public.%I (invoice_id, sr_no, product_id, hsn_code, description, quantity, uom, serial_batch_number)
       SELECT invoice_id, sr_no, product_id, hsn_code, description, quantity, uom, serial_batch_number
       FROM jsonb_populate_recordset(NULL::public.%I, $1)',
      v_items_table, v_items_table
    ) USING v_rows;
  ELSE
    EXECUTE format(
      'INSERT INTO public.%I (invoice_id, sr_no, product_id, hsn_code, description, quantity, uom, serial_batch_number,
                              unit_rate, discount_pct, discount_amount, tax_pct, tax_amount, total_amount)
       SELECT invoice_id, sr_no, product_id, hsn_code, description, quantity, uom, serial_batch_number,
              unit_rate, discount_pct, discount_amount, tax_pct, tax_amount, total_amount
       FROM jsonb_populate_recordset(NULL::public.%I, $1)',
      v_items_table, v_items_table
    ) USING v_rows;
  END IF;

  IF v_is_tax THEN
    INSERT INTO public.invoice_history (invoice_id, event_type, description, actor_id, actor_email)
    VALUES (
      v_id,
      CASE WHEN v_is_edit THEN 'edited' WHEN v_imported THEN 'imported' ELSE 'created' END,
      CASE
        WHEN v_is_edit THEN 'Invoice edited'
        WHEN v_imported THEN 'Imported invoice ' || v_number
        ELSE 'Created invoice ' || v_number
      END,
      v_uid,
      auth.jwt() ->> 'email'
    );
  END IF;

  RETURN jsonb_build_object(
    'id', v_id,
    'invoice_number', v_number,
    'customer_id', v_cust.id,
    'history_logged', v_is_tax
  );
END;
$function$;

COMMIT;
