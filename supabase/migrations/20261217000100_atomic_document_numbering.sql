-- Atomic document numbering.
--
-- Until now the browser suggested the next number (highest + 1) and the save
-- used it, so two people saving the same type at once could both get "005";
-- the second save was rejected. Now save_sales_document assigns the number
-- inside the save transaction, under a lock per type and financial year, so
-- simultaneous saves get consecutive numbers. A number the user typed is
-- still used as typed (and still checked for duplicates).
--
-- Also:
--   * Proformas and quotations get financial_year_id (set by the same trigger
--     as invoices and notes), and their numbers become unique per financial
--     year instead of across all years, like invoices and notes. Numbering
--     restarts at 001 each April.
--   * Credit and debit notes are saved through save_sales_document too, so the
--     note and its lines are written in one transaction.
--   * next_document_number() holds the numbering rule (3 digits per type and
--     financial year, at most 999); preview_document_number() gives the form
--     its preview.
--
-- Formats are unchanged. Safe to run more than once.

BEGIN;

-- 1. Financial year on proformas and quotations -------------------------------

ALTER TABLE public.performa ADD COLUMN IF NOT EXISTS financial_year_id uuid REFERENCES public.f_year(id);
ALTER TABLE public.quotation ADD COLUMN IF NOT EXISTS financial_year_id uuid REFERENCES public.f_year(id);

DROP TRIGGER IF EXISTS trg_set_performa_financial_year ON public.performa;
CREATE TRIGGER trg_set_performa_financial_year
  BEFORE INSERT OR UPDATE OF invoice_date ON public.performa
  FOR EACH ROW EXECUTE FUNCTION public.set_invoice_financial_year();

DROP TRIGGER IF EXISTS trg_set_quotation_financial_year ON public.quotation;
CREATE TRIGGER trg_set_quotation_financial_year
  BEFORE INSERT OR UPDATE OF invoice_date ON public.quotation
  FOR EACH ROW EXECUTE FUNCTION public.set_invoice_financial_year();

-- April–March label, as set_invoice_financial_year() computes it.
CREATE OR REPLACE FUNCTION public.financial_year_label(p_date date)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT fy::text || '-' || (fy + 1)::text
  FROM (
    SELECT EXTRACT(YEAR FROM p_date)::int
           - CASE WHEN EXTRACT(MONTH FROM p_date) < 4 THEN 1 ELSE 0 END AS fy
  ) AS s
$function$;

-- Backfill existing rows without touching updated_at.
INSERT INTO public.f_year (year_label, start_date, end_date)
SELECT DISTINCT
  public.financial_year_label(d.invoice_date),
  make_date(split_part(public.financial_year_label(d.invoice_date), '-', 1)::int, 4, 1),
  make_date(split_part(public.financial_year_label(d.invoice_date), '-', 2)::int, 3, 31)
FROM (
  SELECT invoice_date FROM public.performa WHERE financial_year_id IS NULL AND invoice_date IS NOT NULL
  UNION
  SELECT invoice_date FROM public.quotation WHERE financial_year_id IS NULL AND invoice_date IS NOT NULL
) AS d
ON CONFLICT (year_label) DO NOTHING;

ALTER TABLE public.performa DISABLE TRIGGER performa_updated;
UPDATE public.performa p
SET financial_year_id = f.id
FROM public.f_year f
WHERE p.financial_year_id IS NULL
  AND p.invoice_date IS NOT NULL
  AND f.year_label = public.financial_year_label(p.invoice_date);
ALTER TABLE public.performa ENABLE TRIGGER performa_updated;

ALTER TABLE public.quotation DISABLE TRIGGER quotation_updated;
UPDATE public.quotation q
SET financial_year_id = f.id
FROM public.f_year f
WHERE q.financial_year_id IS NULL
  AND q.invoice_date IS NOT NULL
  AND f.year_label = public.financial_year_label(q.invoice_date);
ALTER TABLE public.quotation ENABLE TRIGGER quotation_updated;

-- 2. Numbers unique per financial year ---------------------------------------

ALTER TABLE public.performa DROP CONSTRAINT IF EXISTS performa_invoice_number_key;
ALTER TABLE public.quotation DROP CONSTRAINT IF EXISTS quotation_invoice_number_key;

CREATE UNIQUE INDEX IF NOT EXISTS performa_fy_number_uidx
  ON public.performa USING btree (financial_year_id, lower(btrim(invoice_number)));
CREATE UNIQUE INDEX IF NOT EXISTS quotation_fy_number_uidx
  ON public.quotation USING btree (financial_year_id, lower(btrim(invoice_number)));

-- 3. The numbering rule ------------------------------------------------------

-- Next number for a document type in a financial year: the highest 3-digit
-- number + 1, zero-padded. Typed numbers in other formats are ignored.
CREATE OR REPLACE FUNCTION public.next_document_number(p_kind text, p_fy uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_table text;
  v_max integer;
BEGIN
  v_table := CASE p_kind
    WHEN 'tax_invoice' THEN 'invoices'
    WHEN 'proforma' THEN 'performa'
    WHEN 'quotation' THEN 'quotation'
    WHEN 'credit_note' THEN 'cd_notes'
    WHEN 'debit_note' THEN 'cd_notes'
  END;
  IF v_table IS NULL THEN
    RAISE EXCEPTION 'Unsupported document kind: %', p_kind USING ERRCODE = '22023';
  END IF;

  IF p_fy IS NULL THEN
    RETURN '001';
  END IF;

  EXECUTE format(
    'SELECT COALESCE(max(btrim(invoice_number)::integer), 0) FROM public.%I
     WHERE financial_year_id = $1 AND invoice_type::text = $2 AND btrim(invoice_number) ~ ''^[0-9]{3}$''',
    v_table
  ) INTO v_max USING p_fy, p_kind;

  IF v_max >= 999 THEN
    RAISE EXCEPTION 'The three-digit document number limit (999) has been reached for this financial year.'
      USING ERRCODE = '22023';
  END IF;

  RETURN lpad((v_max + 1)::text, 3, '0');
END;
$function$;

-- What the form shows before saving. The saved number can differ if someone
-- else saves first.
CREATE OR REPLACE FUNCTION public.preview_document_number(p_kind text, p_date date)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.next_document_number(
    p_kind,
    (SELECT id FROM public.f_year WHERE year_label = public.financial_year_label(p_date))
  )
$function$;

REVOKE ALL ON FUNCTION public.next_document_number(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.preview_document_number(text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_document_number(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.preview_document_number(text, date) TO authenticated, service_role;

-- 4. save_sales_document: numbering in the transaction; notes supported -------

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
  -- true: assign the next number on save; false: use the number in the payload.
  v_auto boolean := COALESCE((p_options ->> 'auto_number')::boolean, false);
  v_date date;
  v_fy_label text;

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
    WHEN 'credit_note' THEN
      v_table := 'cd_notes'; v_items_table := 'cd_items'; v_prefix := 'CN-';
    WHEN 'debit_note' THEN
      v_table := 'cd_notes'; v_items_table := 'cd_items'; v_prefix := 'DN-';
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
    IF NOT v_is_edit THEN
      v_date := NULLIF(v_payload ->> 'invoice_date', '')::date;
      IF v_date IS NULL THEN
        RAISE EXCEPTION 'Document date is mandatory.' USING ERRCODE = '22023';
      END IF;

      -- One new document of this type and financial year at a time, until this
      -- transaction ends, so the number read below is still free at insert.
      -- Typed numbers take the lock too, so they never race an assigned one.
      v_fy_label := public.financial_year_label(v_date);
      PERFORM pg_advisory_xact_lock(hashtext('doc-number:' || v_table || ':' || p_kind || ':' || v_fy_label));
    END IF;

    IF NOT v_is_edit AND v_auto THEN
      v_number := public.next_document_number(
        p_kind,
        (SELECT id FROM public.f_year WHERE year_label = v_fy_label)
      );
    ELSE
      v_number := btrim(COALESCE(v_payload ->> 'invoice_number', ''));
      IF v_number = '' THEN
        RAISE EXCEPTION 'Document number is mandatory.' USING ERRCODE = '22023';
      END IF;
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
          product_name, hsn_code, description, unit, selling_price, gst_percentage
        )
        VALUES (
          v_typed,
          NULLIF(v_item ->> 'hsn_code', ''),
          NULLIF(v_item ->> 'description', ''),
          NULLIF(v_item ->> 'uom', ''),
          COALESCE(NULLIF(v_item ->> 'unit_rate', '')::numeric, 0),
          COALESCE(NULLIF(v_item ->> 'tax_pct', '')::numeric, 0)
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
