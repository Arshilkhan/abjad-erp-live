-- =====================================================================
-- BASELINE SCHEMA: NEW CLIENT DATABASES ONLY
--
-- Run this once on a brand-new, empty Supabase project (SQL Editor → paste → Run),
-- then run supabase/seed.sql. Do NOT run it on an existing client: they already
-- have this schema, and it will fail with "already exists" errors.
--
-- Source: schema-only pg_dump of production (Nov 24 2026), with Supabase-managed
-- statements removed, plus the production changes made after that dump
-- (bottom section), verified against a live catalog export on Dec 12 2026.
-- Every later schema change is a separate file in supabase/migrations/.
-- =====================================================================

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'super_admin',
    'admin',
    'accountant',
    'sales_executive',
    'viewer'
);


--
-- Name: invoice_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.invoice_status AS ENUM (
    'draft',
    'sent',
    'paid',
    'partial',
    'cancelled'
);


--
-- Name: invoice_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.invoice_type AS ENUM (
    'tax_invoice',
    'proforma',
    'quotation',
    'purchase_order',
    'delivery_challan',
    'credit_note',
    'debit_note'
);


--
-- Name: stock_movement_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.stock_movement_type AS ENUM (
    'stock_in',
    'stock_out',
    'consumption',
    'manufacturing',
    'adjustment'
);


--
-- Name: amount_in_words(numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.amount_in_words(amount numeric) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  ones text[] := ARRAY['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];
  rupees bigint := floor(amount);
  paise int := round((amount - floor(amount)) * 100);
  n bigint; crore bigint; lakh bigint; thousand bigint; hundred int; h int; r int;
  parts text[] := ARRAY[]::text[];
  out_text text;
BEGIN
  IF rupees = 0 AND paise = 0 THEN RETURN 'Zero Rupees Only'; END IF;
  n := rupees;
  crore := n / 10000000; n := n % 10000000;
  lakh := n / 100000; n := n % 100000;
  thousand := n / 1000; n := n % 1000;
  hundred := n;
  IF crore > 0 THEN parts := parts || (public.num_words_below_hundred(crore::int) || ' Crore'); END IF;
  IF lakh > 0 THEN parts := parts || (public.num_words_below_hundred(lakh::int) || ' Lakh'); END IF;
  IF thousand > 0 THEN parts := parts || (public.num_words_below_hundred(thousand::int) || ' Thousand'); END IF;
  IF hundred > 0 THEN
    h := hundred / 100; r := hundred % 100;
    parts := parts || (
      CASE WHEN h > 0 THEN ones[h + 1] || ' Hundred' || CASE WHEN r > 0 THEN ' ' ELSE '' END ELSE '' END
      || CASE WHEN r > 0 THEN public.num_words_below_hundred(r) ELSE '' END
    );
  END IF;
  out_text := array_to_string(parts, ' ') || ' Rupees';
  IF paise > 0 THEN out_text := out_text || ' and ' || public.num_words_below_hundred(paise) || ' Paise'; END IF;
  RETURN out_text || ' Only';
END; $$;


--
-- Name: bulk_import_tax_invoice(jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bulk_import_tax_invoice(p_invoice jsonb, p_items jsonb) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_invoice_id uuid;
  v_invoice_number text;
  v_item jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.can_perform_document_action(
    'tax_invoice',
    'create',
    auth.uid()
  ) OR NOT public.can_edit_panel('invoices') THEN
    RAISE EXCEPTION 'You do not have permission to create invoices';
  END IF;

  v_invoice_number := NULLIF(
    btrim(p_invoice->>'invoice_number'),
    ''
  );

  IF v_invoice_number IS NULL THEN
    RAISE EXCEPTION 'Invoice number is required';
  END IF;

  IF NULLIF(p_invoice->>'invoice_date', '') IS NULL THEN
    RAISE EXCEPTION 'Invoice date is required';
  END IF;

  IF jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one invoice item is required';
  END IF;

  -- No global invoice-number duplicate check here.
  -- The financial-year trigger assigns financial_year_id.
  -- The unique indexes enforce invoice-number uniqueness
  -- within that financial year.

  INSERT INTO public.invoices (
    invoice_number,
    invoice_type,
    invoice_date,
    customer_id,
    customer_name_snapshot,
    customer_gst_snapshot,
    customer_address_snapshot,
    po_number,
    po_date,
    work_order_number,
    is_igst,
    net_value,
    discount_amount,
    freight,
    packing_charges,
    other_charges,
    subtotal,
    sgst_amount,
    cgst_amount,
    igst_amount,
    round_off,
    grand_total,
    amount_in_words,
    delivery_mode,
    payment_terms,
    contact_person,
    contact_mobile,
    notes,
    status,
    created_by,
    is_imported,
    import_source,
    transportation_charges,
    delivery_charges,
    reference_challan_number,
    reference_challan_date,
    reference_challan_dates
  )
  VALUES (
    v_invoice_number,
    'tax_invoice',
    NULLIF(p_invoice->>'invoice_date', '')::date,
    NULLIF(p_invoice->>'customer_id', '')::uuid,
    p_invoice->>'customer_name_snapshot',
    p_invoice->>'customer_gst_snapshot',
    p_invoice->>'customer_address_snapshot',
    NULLIF(p_invoice->>'po_number', ''),
    NULLIF(p_invoice->>'po_date', '')::date,
    NULLIF(p_invoice->>'work_order_number', ''),
    COALESCE((p_invoice->>'is_igst')::boolean, false),
    COALESCE((p_invoice->>'net_value')::numeric, 0),
    COALESCE((p_invoice->>'discount_amount')::numeric, 0),
    COALESCE((p_invoice->>'freight')::numeric, 0),
    COALESCE((p_invoice->>'packing_charges')::numeric, 0),
    COALESCE((p_invoice->>'other_charges')::numeric, 0),
    COALESCE((p_invoice->>'subtotal')::numeric, 0),
    COALESCE((p_invoice->>'sgst_amount')::numeric, 0),
    COALESCE((p_invoice->>'cgst_amount')::numeric, 0),
    COALESCE((p_invoice->>'igst_amount')::numeric, 0),
    COALESCE((p_invoice->>'round_off')::numeric, 0),
    COALESCE((p_invoice->>'grand_total')::numeric, 0),
    NULLIF(p_invoice->>'amount_in_words', ''),
    NULLIF(p_invoice->>'delivery_mode', ''),
    NULLIF(p_invoice->>'payment_terms', ''),
    NULLIF(p_invoice->>'contact_person', ''),
    NULLIF(p_invoice->>'contact_mobile', ''),
    NULLIF(p_invoice->>'notes', ''),
    'draft',
    auth.uid(),
    true,
    'manual',
    COALESCE((p_invoice->>'transportation_charges')::numeric, 0),
    COALESCE((p_invoice->>'delivery_charges')::numeric, 0),
    NULLIF(p_invoice->>'reference_challan_number', ''),
    NULLIF(p_invoice->>'reference_challan_date', '')::date,
    COALESCE(
      ARRAY(
        SELECT jsonb_array_elements_text(
          COALESCE(
            p_invoice->'reference_challan_dates',
            '[]'::jsonb
          )
        )::date
      ),
      '{}'::date[]
    )
  )
  RETURNING id INTO v_invoice_id;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.invoice_items (
      invoice_id,
      sr_no,
      product_id,
      hsn_code,
      description,
      quantity,
      uom,
      unit_rate,
      discount_pct,
      tax_pct,
      serial_batch_number
    )
    VALUES (
      v_invoice_id,
      COALESCE((v_item->>'sr_no')::integer, 1),
      NULLIF(v_item->>'product_id', '')::uuid,
      NULLIF(v_item->>'hsn_code', ''),
      v_item->>'description',
      COALESCE((v_item->>'quantity')::numeric, 1),
      COALESCE(NULLIF(v_item->>'uom', ''), 'PCS'),
      COALESCE((v_item->>'unit_rate')::numeric, 0),
      COALESCE((v_item->>'discount_pct')::numeric, 0),
      COALESCE((v_item->>'tax_pct')::numeric, 18),
      NULLIF(v_item->>'serial_batch_number', '')
    );
  END LOOP;

  RETURN v_invoice_id;
END;
$$;


--
-- Name: can_edit_panel(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_edit_panel(_panel text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT public.has_panel(_panel) AND public.can_write();
$$;


--
-- Name: can_perform_document_action(text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_perform_document_action(_document_kind text, _action text, _user_id uuid DEFAULT auth.uid()) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
    'delivery_challan'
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

  -- Map document kind to the existing panel key.
  _panel := CASE _document_kind
    WHEN 'tax_invoice' THEN 'invoices'
    WHEN 'proforma' THEN 'proforma-form'
    WHEN 'quotation' THEN 'quotations'
    WHEN 'delivery_challan' THEN 'challans'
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
$$;


--
-- Name: can_write(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_write(_user_id uuid DEFAULT auth.uid()) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('super_admin','admin','accountant','sales_executive')
  );
$$;


--
-- Name: create_legacy_payment_allocation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_legacy_payment_allocation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.invoice_id IS NOT NULL THEN
    INSERT INTO public.payment_allocations (
      payment_id,
      invoice_id,
      allocated_amount,
      created_by
    )
    VALUES (
      NEW.id,
      NEW.invoice_id,
      NEW.amount,
      NEW.created_by
    );
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: guard_invoice_allocation_identity(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_invoice_allocation_identity() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF (
    NEW.customer_id IS DISTINCT FROM OLD.customer_id
    OR NEW.invoice_type IS DISTINCT FROM OLD.invoice_type
  ) AND EXISTS (
    SELECT 1
    FROM public.payment_allocations
    WHERE invoice_id = OLD.id
  ) THEN
    RAISE EXCEPTION
      'Customer and invoice type cannot be changed after payment allocation history exists.';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: guard_invoice_cancellation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_invoice_cancellation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.status::text = 'cancelled'
     AND OLD.status::text <> 'cancelled'
     AND EXISTS (
       SELECT 1
       FROM public.payment_allocations pa
       JOIN public.payments p ON p.id = pa.payment_id
       WHERE pa.invoice_id = NEW.id
         AND pa.status = 'active'
         AND p.status = 'received'
     ) THEN
    RAISE EXCEPTION
      'Reverse the active payment allocations before cancelling this invoice.';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: guard_invoice_total_against_allocations(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_invoice_total_against_allocations() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_allocated numeric(14,2);
  v_new_total numeric(14,2);
BEGIN
  -- Only check when grand_total actually changes.
  IF NEW.grand_total IS NOT DISTINCT FROM OLD.grand_total THEN
    RETURN NEW;
  END IF;

  v_new_total := COALESCE(NEW.grand_total, 0);

  SELECT COALESCE(SUM(pa.allocated_amount), 0)
  INTO v_allocated
  FROM public.payment_allocations pa
  JOIN public.payments p ON p.id = pa.payment_id
  WHERE pa.invoice_id = OLD.id
    AND pa.status = 'active'
    AND p.status = 'received';

  IF v_new_total < v_allocated THEN
    RAISE EXCEPTION
      'Invoice total cannot be reduced below its active allocated payments. Current allocated amount: %, proposed invoice total: %.',
      v_allocated,
      v_new_total
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: guard_payment_status_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_payment_status_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth', 'pg_temp'
    AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'cancelled' THEN
    RAISE EXCEPTION 'A cancelled payment cannot be reactivated.';
  END IF;

  IF NEW.status <> 'cancelled' THEN
    RAISE EXCEPTION 'Unsupported payment status transition.';
  END IF;

  IF NULLIF(BTRIM(NEW.cancellation_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A cancellation reason is required.';
  END IF;

  NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
  NEW.cancelled_by := COALESCE(NEW.cancelled_by, auth.uid());

  RETURN NEW;
END;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  user_count INT;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), NEW.email)
  ON CONFLICT (id) DO NOTHING;
  SELECT COUNT(*) INTO user_count FROM auth.users;
  IF user_count = 1 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'super_admin') ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'viewer') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;


--
-- Name: has_panel(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_panel(_panel text, _user_id uuid DEFAULT auth.uid()) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT public.is_admin(_user_id)
     OR EXISTS (SELECT 1 FROM public.user_panel_permissions WHERE user_id = _user_id AND panel = _panel);
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;


--
-- Name: is_admin(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_admin(_user_id uuid DEFAULT auth.uid()) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('super_admin','admin'));
$$;


--
-- Name: num_words_below_hundred(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.num_words_below_hundred(n integer) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  ones text[] := ARRAY['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  tens text[] := ARRAY['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
BEGIN
  IF n < 20 THEN RETURN ones[n + 1]; END IF;
  RETURN tens[(n / 10) + 1] || CASE WHEN n % 10 > 0 THEN ' ' || ones[(n % 10) + 1] ELSE '' END;
END; $$;


--
-- Name: prepare_payment_insert(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prepare_payment_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_customer_id uuid;
BEGIN
  IF NEW.invoice_id IS NOT NULL THEN
    SELECT customer_id
    INTO v_customer_id
    FROM public.invoices
    WHERE id = NEW.invoice_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invoice not found.';
    END IF;

    IF NEW.customer_id IS NULL THEN
      NEW.customer_id := v_customer_id;
    ELSIF NEW.customer_id IS DISTINCT FROM v_customer_id THEN
      RAISE EXCEPTION 'Payment customer does not match invoice customer.';
    END IF;
  END IF;

  IF NEW.customer_id IS NULL THEN
    RAISE EXCEPTION 'A customer is required for every payment.';
  END IF;

  IF NEW.status <> 'received' THEN
    RAISE EXCEPTION 'New payments must have received status.';
  END IF;

  NEW.created_by := COALESCE(NEW.created_by, auth.uid());

  RETURN NEW;
END;
$$;


--
-- Name: protect_payment_allocation_update(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_payment_allocation_update() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.payment_id IS DISTINCT FROM OLD.payment_id
     OR NEW.invoice_id IS DISTINCT FROM OLD.invoice_id
     OR NEW.allocated_amount IS DISTINCT FROM OLD.allocated_amount
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION
      'Allocation details cannot be edited. Reverse the allocation and create a new one.';
  END IF;

  IF OLD.status = 'reversed' THEN
    RAISE EXCEPTION 'A reversed allocation cannot be changed.';
  END IF;

  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status <> 'reversed' THEN
    RAISE EXCEPTION 'Allocations can only be reversed.';
  END IF;

  IF NULLIF(BTRIM(NEW.reversal_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A reversal reason is required.';
  END IF;

  NEW.reversed_at := now();
  NEW.reversed_by := COALESCE(NEW.reversed_by, auth.uid());

  RETURN NEW;
END;
$$;


--
-- Name: protect_payment_core_fields(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_payment_core_fields() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.invoice_id IS DISTINCT FROM OLD.invoice_id THEN
    RAISE EXCEPTION
      'Payment customer, amount and legacy invoice link cannot be edited. Cancel and re-record the payment.';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: recalc_after_allocation_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_after_allocation_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalc_invoice_paid_amount(OLD.invoice_id);
    RETURN OLD;
  END IF;

  PERFORM public.recalc_invoice_paid_amount(NEW.invoice_id);

  RETURN NEW;
END;
$$;


--
-- Name: recalc_after_invoice_total_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_after_invoice_total_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  PERFORM public.recalc_invoice_paid_amount(NEW.id);
  RETURN NEW;
END;
$$;


--
-- Name: recalc_after_payment_status_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_after_payment_status_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_invoice_id uuid;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    FOR v_invoice_id IN
      SELECT DISTINCT invoice_id
      FROM public.payment_allocations
      WHERE payment_id = NEW.id
    LOOP
      PERFORM public.recalc_invoice_paid_amount(v_invoice_id);
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: recalc_invoice_paid(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_invoice_paid() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_invoice_id UUID;
  v_paid NUMERIC;
  v_total NUMERIC;
BEGIN
  v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
  SELECT COALESCE(SUM(amount),0) INTO v_paid FROM public.payments WHERE invoice_id = v_invoice_id;
  SELECT grand_total INTO v_total FROM public.invoices WHERE id = v_invoice_id;
  UPDATE public.invoices SET
    amount_paid = v_paid,
    status = CASE
      WHEN v_paid >= COALESCE(v_total,0) AND COALESCE(v_total,0) > 0 THEN 'paid'
      WHEN v_paid > 0 THEN 'partial'
      ELSE COALESCE((SELECT status FROM public.invoices WHERE id = v_invoice_id), 'sent')
    END
  WHERE id = v_invoice_id;
  RETURN NULL;
END; $$;


--
-- Name: recalc_invoice_paid_amount(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_invoice_paid_amount(p_invoice_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_paid numeric(14,2);
BEGIN
  SELECT COALESCE(SUM(pa.allocated_amount), 0)
  INTO v_paid
  FROM public.payment_allocations pa
  JOIN public.payments p ON p.id = pa.payment_id
  WHERE pa.invoice_id = p_invoice_id
    AND pa.status = 'active'
    AND p.status = 'received';

  UPDATE public.invoices
  SET
    amount_paid = v_paid,
    status = CASE
      WHEN status::text = 'cancelled'
        THEN status
      WHEN v_paid > 0
        AND v_paid >= COALESCE(grand_total, 0)
        THEN 'paid'::public.invoice_status
      WHEN v_paid > 0
        THEN 'partial'::public.invoice_status
      WHEN status::text IN ('paid', 'partial')
        THEN 'sent'::public.invoice_status
      ELSE status
    END
  WHERE id = p_invoice_id
    AND invoice_type::text = 'tax_invoice';
END;
$$;


--
-- Name: recalc_invoice_totals(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_invoice_totals(_invoice_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  inv public.invoices%ROWTYPE;
  item_net numeric := 0; item_tax numeric := 0; item_disc numeric := 0;
  extra numeric := 0; charges numeric := 0; sub numeric; pre numeric; grand numeric;
BEGIN
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM((GREATEST(quantity - COALESCE(rejected_quantity,0),0) * unit_rate)
                      * (1 - COALESCE(discount_pct,0)/100)), 0),
         COALESCE(SUM(COALESCE(tax_amount,0)), 0),
         COALESCE(SUM(COALESCE(discount_amount,0)), 0)
    INTO item_net, item_tax, item_disc
    FROM public.invoice_items WHERE invoice_id = _invoice_id;

  IF NOT EXISTS (SELECT 1 FROM public.invoice_items WHERE invoice_id = _invoice_id) THEN
    RETURN; -- nothing to derive from yet
  END IF;

  extra := GREATEST(COALESCE(inv.discount_amount,0) - item_disc, 0);
  charges := COALESCE(inv.freight,0) + COALESCE(inv.packing_charges,0) + COALESCE(inv.other_charges,0)
           + COALESCE(inv.transportation_charges,0) + COALESCE(inv.delivery_charges,0);
  sub := item_net + charges - extra;
  pre := sub + item_tax;
  grand := round(pre);

  UPDATE public.invoices SET
    net_value = item_net,
    discount_amount = item_disc + extra,
    subtotal = sub,
    sgst_amount = CASE WHEN COALESCE(is_igst,false) THEN 0 ELSE item_tax / 2 END,
    cgst_amount = CASE WHEN COALESCE(is_igst,false) THEN 0 ELSE item_tax / 2 END,
    igst_amount = CASE WHEN COALESCE(is_igst,false) THEN item_tax ELSE 0 END,
    round_off = grand - pre,
    grand_total = grand,
    amount_in_words = public.amount_in_words(grand)
  WHERE id = _invoice_id;
END; $$;


--
-- Name: recalc_sales_document_totals(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalc_sales_document_totals() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $_$
DECLARE
  parent_id uuid; parent_table text := TG_ARGV[0];
  item_net numeric := 0; item_tax numeric := 0; item_disc numeric := 0;
  parent_row record; charges numeric := 0; sub numeric; pre numeric; grand numeric;
BEGIN
  parent_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
  EXECUTE format('SELECT * FROM public.%I WHERE id = $1', parent_table) INTO parent_row USING parent_id;
  IF parent_row IS NULL THEN RETURN NULL; END IF;
  EXECUTE format('SELECT COALESCE(SUM((GREATEST(quantity - COALESCE(rejected_quantity,0),0) * unit_rate) * (1 - COALESCE(discount_pct,0)/100)),0), COALESCE(SUM(discount_amount),0), COALESCE(SUM(tax_amount),0) FROM public.%I WHERE invoice_id = $1', TG_TABLE_NAME)
    INTO item_net, item_disc, item_tax USING parent_id;
  charges := COALESCE(parent_row.freight,0) + COALESCE(parent_row.packing_charges,0) + COALESCE(parent_row.other_charges,0) + COALESCE(parent_row.transportation_charges,0) + COALESCE(parent_row.delivery_charges,0);
  sub := item_net + charges; pre := sub + item_tax; grand := round(pre);
  EXECUTE format('UPDATE public.%I SET net_value=$1, discount_amount=$2, subtotal=$3, sgst_amount=$4, cgst_amount=$5, igst_amount=$6, round_off=$7, grand_total=$8, amount_in_words=public.amount_in_words($8) WHERE id=$9', parent_table)
    USING item_net, item_disc, sub,
      CASE WHEN COALESCE(parent_row.is_igst,false) THEN 0 ELSE item_tax/2 END,
      CASE WHEN COALESCE(parent_row.is_igst,false) THEN 0 ELSE item_tax/2 END,
      CASE WHEN COALESCE(parent_row.is_igst,false) THEN item_tax ELSE 0 END,
      grand-pre, grand, parent_id;
  RETURN NULL;
END; $_$;


--
-- Name: record_customer_payment(uuid, numeric, date, text, text, text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_customer_payment(p_customer_id uuid, p_amount numeric, p_payment_date date DEFAULT CURRENT_DATE, p_mode text DEFAULT 'bank_transfer'::text, p_reference text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_auto_allocate boolean DEFAULT true) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth', 'pg_temp'
    AS $$
DECLARE
  v_payment_id uuid;
  v_remaining numeric(14,2);
  v_due numeric(14,2);
  v_to_allocate numeric(14,2);
  v_invoice record;
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_edit_panel('payments') THEN
    RAISE EXCEPTION 'You do not have permission to record payments.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.customers WHERE id = p_customer_id
  ) THEN
    RAISE EXCEPTION 'Customer not found.';
  END IF;

  INSERT INTO public.payments (
    customer_id,
    payment_date,
    amount,
    mode,
    reference,
    notes,
    created_by
  )
  VALUES (
    p_customer_id,
    COALESCE(p_payment_date, CURRENT_DATE),
    p_amount,
    COALESCE(p_mode, 'bank_transfer'),
    p_reference,
    p_notes,
    auth.uid()
  )
  RETURNING id INTO v_payment_id;

  v_remaining := p_amount;

  IF p_auto_allocate THEN
    FOR v_invoice IN
      SELECT id, grand_total, amount_paid
      FROM public.invoices
      WHERE customer_id = p_customer_id
        AND invoice_type::text = 'tax_invoice'
        AND status::text IN ('sent', 'partial')
        AND COALESCE(grand_total, 0) > COALESCE(amount_paid, 0)
      ORDER BY invoice_date ASC, invoice_number ASC
      FOR UPDATE
    LOOP
      EXIT WHEN v_remaining <= 0;

      v_due := GREATEST(
        COALESCE(v_invoice.grand_total, 0)
        - COALESCE(v_invoice.amount_paid, 0),
        0
      );

      v_to_allocate := LEAST(v_remaining, v_due);

      IF v_to_allocate > 0 THEN
        INSERT INTO public.payment_allocations (
          payment_id,
          invoice_id,
          allocated_amount,
          created_by
        )
        VALUES (
          v_payment_id,
          v_invoice.id,
          v_to_allocate,
          auth.uid()
        );

        v_remaining := v_remaining - v_to_allocate;
      END IF;
    END LOOP;
  END IF;

  -- Any v_remaining amount stays as an unallocated customer advance.
  RETURN v_payment_id;
END;
$$;


--
-- Name: set_customer_opening_balances_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_customer_opening_balances_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


--
-- Name: set_invoice_financial_year(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_invoice_financial_year() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
    fy_start INTEGER;
    fy_label TEXT;
BEGIN
    IF NEW.invoice_date IS NULL THEN
        NEW.financial_year_id := NULL;
        RETURN NEW;
    END IF;

    -- Calculate the Indian financial year.
    fy_start :=
        EXTRACT(YEAR FROM NEW.invoice_date)::INTEGER
        - CASE
            WHEN EXTRACT(MONTH FROM NEW.invoice_date) < 4 THEN 1
            ELSE 0
          END;

    fy_label := fy_start || '-' || (fy_start + 1);

    -- Reuse the financial year if it already exists.
    SELECT id
    INTO NEW.financial_year_id
    FROM public.f_year
    WHERE year_label = fy_label;

    -- Create it only when it doesn't exist.
    IF NEW.financial_year_id IS NULL THEN
        INSERT INTO public.f_year (
            year_label,
            start_date,
            end_date
        )
        VALUES (
            fy_label,
            make_date(fy_start, 4, 1),
            make_date(fy_start + 1, 3, 31)
        )
        ON CONFLICT (year_label) DO NOTHING
        RETURNING id INTO NEW.financial_year_id;

        -- Handles another request creating the same year concurrently.
        IF NEW.financial_year_id IS NULL THEN
            SELECT id
            INTO NEW.financial_year_id
            FROM public.f_year
            WHERE year_label = fy_label;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: tg_invoice_item_amounts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_invoice_item_amounts() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  qty numeric; gross numeric; disc numeric; net numeric; tax numeric;
BEGIN
  qty := GREATEST(COALESCE(NEW.quantity,0) - COALESCE(NEW.rejected_quantity,0), 0);
  NEW.accepted_quantity := qty;
  gross := qty * COALESCE(NEW.unit_rate,0);
  disc := gross * COALESCE(NEW.discount_pct,0) / 100;
  net := gross - disc;
  tax := net * COALESCE(NEW.tax_pct,0) / 100;
  NEW.discount_amount := disc;
  NEW.tax_amount := tax;
  NEW.total_amount := net + tax;
  RETURN NEW;
END; $$;


--
-- Name: tg_recalc_from_items(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_recalc_from_items() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM public.recalc_invoice_totals(COALESCE(NEW.invoice_id, OLD.invoice_id));
  RETURN NULL;
END; $$;


--
-- Name: tg_recalc_on_invoice_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_recalc_on_invoice_change() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.freight IS DISTINCT FROM OLD.freight
     OR NEW.packing_charges IS DISTINCT FROM OLD.packing_charges
     OR NEW.other_charges IS DISTINCT FROM OLD.other_charges
     OR NEW.transportation_charges IS DISTINCT FROM OLD.transportation_charges
     OR NEW.delivery_charges IS DISTINCT FROM OLD.delivery_charges
     OR NEW.is_igst IS DISTINCT FROM OLD.is_igst
     OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount THEN
    PERFORM public.recalc_invoice_totals(NEW.id);
  END IF;
  RETURN NULL;
END; $$;


--
-- Name: tg_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;


--
-- Name: validate_payment_allocation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_payment_allocation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_invoice public.invoices%ROWTYPE;
  v_payment_allocated numeric(14,2);
  v_invoice_allocated numeric(14,2);
BEGIN
  IF NEW.status <> 'active' THEN
    RAISE EXCEPTION 'New allocations must have active status.';
  END IF;

  SELECT *
  INTO v_payment
  FROM public.payments
  WHERE id = NEW.payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  IF v_payment.status <> 'received' THEN
    RAISE EXCEPTION 'Cannot allocate a cancelled payment.';
  END IF;

  SELECT *
  INTO v_invoice
  FROM public.invoices
  WHERE id = NEW.invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found.';
  END IF;

  IF v_invoice.invoice_type::text <> 'tax_invoice' THEN
    RAISE EXCEPTION 'Allocations are currently allowed only for tax invoices.';
  END IF;

  IF v_invoice.status::text NOT IN ('sent', 'partial', 'paid') THEN
    RAISE EXCEPTION 'Only issued tax invoices can receive allocations.';
  END IF;

  IF v_payment.customer_id IS DISTINCT FROM v_invoice.customer_id THEN
    RAISE EXCEPTION 'Payment customer does not match invoice customer.';
  END IF;

  SELECT COALESCE(SUM(pa.allocated_amount), 0)
  INTO v_payment_allocated
  FROM public.payment_allocations pa
  JOIN public.payments p ON p.id = pa.payment_id
  WHERE pa.payment_id = NEW.payment_id
    AND pa.status = 'active'
    AND p.status = 'received';

  IF v_payment_allocated + NEW.allocated_amount > v_payment.amount THEN
    RAISE EXCEPTION 'Allocation exceeds the remaining payment amount.';
  END IF;

  SELECT COALESCE(SUM(pa.allocated_amount), 0)
  INTO v_invoice_allocated
  FROM public.payment_allocations pa
  JOIN public.payments p ON p.id = pa.payment_id
  WHERE pa.invoice_id = NEW.invoice_id
    AND pa.status = 'active'
    AND p.status = 'received';

  IF v_invoice_allocated + NEW.allocated_amount >
     COALESCE(v_invoice.grand_total, 0) THEN
    RAISE EXCEPTION 'Allocation exceeds the invoice outstanding balance.';
  END IF;

  NEW.created_by := COALESCE(NEW.created_by, auth.uid());

  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: backup_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    status text DEFAULT 'running'::text NOT NULL,
    trigger_source text DEFAULT 'manual'::text NOT NULL,
    invoice_count integer,
    file_name text,
    file_size bigint,
    drive_file_id text,
    drive_link text,
    error text,
    created_by uuid,
    CONSTRAINT backup_history_status_check CHECK ((status = ANY (ARRAY['running'::text, 'success'::text, 'failed'::text])))
);


--
-- Name: backup_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    frequency text DEFAULT 'off'::text NOT NULL,
    hour_utc integer DEFAULT 20 NOT NULL,
    last_run_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT backup_settings_frequency_check CHECK ((frequency = ANY (ARRAY['off'::text, 'daily'::text, 'weekly'::text, 'monthly'::text]))),
    CONSTRAINT backup_settings_hour_utc_check CHECK (((hour_utc >= 0) AND (hour_utc <= 23)))
);


--
-- Name: challan; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challan (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_number text NOT NULL,
    invoice_type public.invoice_type DEFAULT 'delivery_challan'::public.invoice_type NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    customer_id uuid,
    customer_name_snapshot text,
    customer_gst_snapshot text,
    customer_address_snapshot text,
    challan_number text,
    challan_date date,
    work_order_number text,
    place_of_supply text,
    delivery_mode text,
    payment_terms text,
    contact_person text,
    contact_mobile text,
    notes text,
    status public.invoice_status DEFAULT 'draft'::public.invoice_status NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cancellation_reason text,
    challan_dates date[] DEFAULT '{}'::date[] NOT NULL,
    movement_reason text,
    transporter_name text,
    place_of_dispatch text,
    place_of_delivery text,
    cancelled_at timestamp with time zone,
    cancelled_by uuid,
    CONSTRAINT challan_type_check CHECK ((invoice_type = 'delivery_challan'::public.invoice_type))
);


--
-- Name: challan_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challan_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    sr_no integer NOT NULL,
    product_id uuid,
    hsn_code text,
    description text NOT NULL,
    quantity numeric(14,3) DEFAULT 1 NOT NULL,
    uom text DEFAULT 'NOS'::text,
    serial_batch_number text
);


--
-- Name: company_profile; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.company_profile (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text DEFAULT 'My Company'::text NOT NULL,
    logo_url text,
    address text,
    city text,
    state text,
    state_code text,
    pincode text,
    gst_number text,
    pan_number text,
    mobile text,
    alt_mobile text,
    email text,
    website text,
    bank_name text,
    bank_account text,
    bank_ifsc text,
    bank_branch text,
    bank_branch_code text,
    declaration text DEFAULT 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.'::text,
    invoice_prefix text DEFAULT 'INV'::text,
    quotation_prefix text DEFAULT 'QTN'::text,
    po_prefix text DEFAULT 'PO'::text,
    financial_year text DEFAULT '2025-26'::text,
    currency text DEFAULT 'INR'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: customer_credits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customer_credits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    source_invoice_id uuid,
    source_rejection_id uuid,
    credit_amount numeric DEFAULT 0 NOT NULL,
    used_amount numeric DEFAULT 0 NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: customer_opening_balances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customer_opening_balances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    financial_year text NOT NULL,
    opening_balance numeric(14,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_name text NOT NULL,
    company_name text,
    billing_address text,
    shipping_address text,
    contact_person text,
    mobile text,
    email text,
    gst_number text,
    pan_number text,
    state text,
    state_code text,
    place_of_supply text,
    credit_limit numeric(14,2) DEFAULT 0,
    payment_terms text,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: f_year; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.f_year (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    year_label text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT f_year_valid_dates CHECK ((end_date >= start_date))
);


--
-- Name: google_drive_credentials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.google_drive_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    account_email text,
    refresh_token text NOT NULL,
    access_token text,
    access_token_expires_at timestamp with time zone,
    folder_id text,
    connected_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: invoice_configuration; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_configuration (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    feature_key text NOT NULL,
    label text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    is_mandatory boolean DEFAULT false NOT NULL,
    is_visible boolean DEFAULT true NOT NULL,
    is_editable boolean DEFAULT true NOT NULL,
    is_read_only boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: invoice_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    event_type text NOT NULL,
    description text,
    metadata jsonb,
    actor_id uuid,
    actor_email text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    sr_no integer NOT NULL,
    product_id uuid,
    hsn_code text,
    description text NOT NULL,
    quantity numeric(14,3) DEFAULT 1 NOT NULL,
    uom text DEFAULT 'NOS'::text,
    unit_rate numeric(14,2) DEFAULT 0 NOT NULL,
    discount_pct numeric(5,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    tax_pct numeric(5,2) DEFAULT 18,
    tax_amount numeric(14,2) DEFAULT 0,
    total_amount numeric(14,2) DEFAULT 0 NOT NULL,
    rejected_quantity numeric DEFAULT 0 NOT NULL,
    accepted_quantity numeric,
    serial_batch_number text
);


--
-- Name: invoice_rejections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_rejections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    invoice_item_id uuid NOT NULL,
    rejected_quantity numeric NOT NULL,
    rejection_reason text NOT NULL,
    reason_notes text,
    unit_rate numeric DEFAULT 0 NOT NULL,
    tax_pct numeric DEFAULT 0 NOT NULL,
    rejected_value numeric DEFAULT 0 NOT NULL,
    gst_deduction numeric DEFAULT 0 NOT NULL,
    total_deduction numeric DEFAULT 0 NOT NULL,
    disposition text DEFAULT 'restock'::text NOT NULL,
    actor_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT invoice_rejections_rejected_quantity_check CHECK ((rejected_quantity > (0)::numeric))
);


--
-- Name: invoice_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    show_gst_number boolean DEFAULT true,
    mandatory_gst_number boolean DEFAULT true,
    show_pan_number boolean DEFAULT true,
    mandatory_pan_number boolean DEFAULT true,
    show_po_number boolean DEFAULT true,
    mandatory_po_number boolean DEFAULT false,
    show_challan_number boolean DEFAULT true,
    mandatory_challan_number boolean DEFAULT false,
    show_freight boolean DEFAULT true,
    mandatory_freight boolean DEFAULT true,
    show_packing_charges boolean DEFAULT true,
    mandatory_packing_charges boolean DEFAULT false,
    show_discount boolean DEFAULT true,
    mandatory_discount boolean DEFAULT false,
    show_contact_person boolean DEFAULT true,
    mandatory_contact_person boolean DEFAULT false,
    show_delivery boolean DEFAULT true,
    mandatory_delivery boolean DEFAULT false,
    show_declaration boolean DEFAULT true,
    show_bank_details boolean DEFAULT true,
    show_signature boolean DEFAULT true,
    show_company_seal boolean DEFAULT true,
    show_work_order boolean DEFAULT true,
    show_gst_arn boolean DEFAULT false,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_number text NOT NULL,
    invoice_type public.invoice_type DEFAULT 'tax_invoice'::public.invoice_type NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    customer_id uuid,
    customer_name_snapshot text,
    customer_gst_snapshot text,
    customer_address_snapshot text,
    work_order_number text,
    is_igst boolean DEFAULT false,
    net_value numeric(14,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    freight numeric(14,2) DEFAULT 0,
    packing_charges numeric(14,2) DEFAULT 0,
    other_charges numeric(14,2) DEFAULT 0,
    subtotal numeric(14,2) DEFAULT 0,
    sgst_amount numeric(14,2) DEFAULT 0,
    cgst_amount numeric(14,2) DEFAULT 0,
    igst_amount numeric(14,2) DEFAULT 0,
    round_off numeric(14,2) DEFAULT 0,
    grand_total numeric(14,2) DEFAULT 0,
    amount_paid numeric(14,2) DEFAULT 0,
    amount_in_words text,
    delivery_mode text,
    payment_terms text,
    contact_person text,
    contact_mobile text,
    notes text,
    status public.invoice_status DEFAULT 'draft'::public.invoice_status NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cancelled_at timestamp with time zone,
    cancelled_by uuid,
    cancellation_reason text,
    is_imported boolean DEFAULT false NOT NULL,
    import_source text,
    transportation_charges numeric DEFAULT 0 NOT NULL,
    delivery_charges numeric DEFAULT 0 NOT NULL,
    po_number text,
    po_date date,
    reference_challan_number text,
    reference_challan_date date,
    reference_challan_dates date[] DEFAULT '{}'::date[] NOT NULL,
    financial_year_id uuid NOT NULL
);


--
-- Name: payment_allocations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_allocations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    allocated_amount numeric(14,2) NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reversed_at timestamp with time zone,
    reversed_by uuid,
    reversal_reason text,
    CONSTRAINT payment_allocations_allocated_amount_check CHECK ((allocated_amount > (0)::numeric)),
    CONSTRAINT payment_allocations_reversal_check CHECK ((((status = 'active'::text) AND (reversed_at IS NULL) AND (reversed_by IS NULL) AND (reversal_reason IS NULL)) OR ((status = 'reversed'::text) AND (reversed_at IS NOT NULL) AND (NULLIF(btrim(reversal_reason), ''::text) IS NOT NULL)))),
    CONSTRAINT payment_allocations_status_check CHECK ((status = ANY (ARRAY['active'::text, 'reversed'::text])))
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid,
    payment_date date DEFAULT CURRENT_DATE NOT NULL,
    amount numeric(14,2) NOT NULL,
    mode text DEFAULT 'cash'::text NOT NULL,
    reference text,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    customer_id uuid NOT NULL,
    status text DEFAULT 'received'::text NOT NULL,
    cancelled_at timestamp with time zone,
    cancelled_by uuid,
    cancellation_reason text,
    CONSTRAINT payments_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT payments_cancellation_fields_check CHECK ((((status = 'received'::text) AND (cancelled_at IS NULL) AND (cancelled_by IS NULL) AND (cancellation_reason IS NULL)) OR ((status = 'cancelled'::text) AND (cancelled_at IS NOT NULL) AND (NULLIF(btrim(cancellation_reason), ''::text) IS NOT NULL)))),
    CONSTRAINT payments_status_check CHECK ((status = ANY (ARRAY['received'::text, 'cancelled'::text])))
);


--
-- Name: performa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.performa (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_number text NOT NULL,
    invoice_type public.invoice_type DEFAULT 'proforma'::public.invoice_type NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    customer_id uuid,
    customer_name_snapshot text,
    customer_gst_snapshot text,
    customer_address_snapshot text,
    work_order_number text,
    is_igst boolean DEFAULT false,
    net_value numeric(14,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    freight numeric(14,2) DEFAULT 0,
    packing_charges numeric(14,2) DEFAULT 0,
    other_charges numeric(14,2) DEFAULT 0,
    subtotal numeric(14,2) DEFAULT 0,
    sgst_amount numeric(14,2) DEFAULT 0,
    cgst_amount numeric(14,2) DEFAULT 0,
    igst_amount numeric(14,2) DEFAULT 0,
    round_off numeric(14,2) DEFAULT 0,
    grand_total numeric(14,2) DEFAULT 0,
    amount_paid numeric(14,2) DEFAULT 0,
    amount_in_words text,
    delivery_mode text,
    payment_terms text,
    contact_person text,
    contact_mobile text,
    notes text,
    status public.invoice_status DEFAULT 'draft'::public.invoice_status NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cancelled_at timestamp with time zone,
    cancelled_by uuid,
    cancellation_reason text,
    transportation_charges numeric DEFAULT 0 NOT NULL,
    delivery_charges numeric DEFAULT 0 NOT NULL,
    CONSTRAINT performa_type_check CHECK ((invoice_type = 'proforma'::public.invoice_type))
);


--
-- Name: performa_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.performa_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    sr_no integer NOT NULL,
    product_id uuid,
    hsn_code text,
    description text NOT NULL,
    quantity numeric(14,3) DEFAULT 1 NOT NULL,
    uom text DEFAULT 'NOS'::text,
    unit_rate numeric(14,2) DEFAULT 0 NOT NULL,
    discount_pct numeric(5,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    tax_pct numeric(5,2) DEFAULT 18,
    tax_amount numeric(14,2) DEFAULT 0,
    total_amount numeric(14,2) DEFAULT 0 NOT NULL,
    rejected_quantity numeric DEFAULT 0 NOT NULL,
    accepted_quantity numeric,
    serial_batch_number text
);


--
-- Name: product_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_name text NOT NULL,
    product_code text,
    hsn_code text,
    description text,
    unit text DEFAULT 'NOS'::text,
    gst_percentage numeric(5,2) DEFAULT 18,
    selling_price numeric(14,2) DEFAULT 0,
    purchase_price numeric(14,2) DEFAULT 0,
    stock_quantity numeric(14,3) DEFAULT 0,
    minimum_stock numeric(14,3) DEFAULT 0,
    maximum_stock numeric(14,3) DEFAULT 0,
    category_id uuid,
    drawing_number text,
    material text,
    weight numeric(10,3),
    dimensions text,
    image_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text,
    email text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: purchase_order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    purchase_order_id uuid NOT NULL,
    sr_no integer DEFAULT 1 NOT NULL,
    product_id uuid,
    hsn_code text,
    description text NOT NULL,
    quantity numeric(14,3) DEFAULT 0 NOT NULL,
    uom text DEFAULT 'NOS'::text,
    unit_rate numeric(14,4) DEFAULT 0 NOT NULL,
    tax_pct numeric(6,2) DEFAULT 0 NOT NULL,
    tax_amount numeric(14,2) DEFAULT 0 NOT NULL,
    total_amount numeric(14,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    po_number text NOT NULL,
    po_date date DEFAULT CURRENT_DATE NOT NULL,
    vendor_id uuid,
    vendor_name_snapshot text,
    vendor_gst_snapshot text,
    vendor_address_snapshot text,
    is_igst boolean DEFAULT false NOT NULL,
    net_value numeric(14,2) DEFAULT 0 NOT NULL,
    sub_total numeric(14,2) DEFAULT 0 NOT NULL,
    sgst_amount numeric(14,2) DEFAULT 0 NOT NULL,
    cgst_amount numeric(14,2) DEFAULT 0 NOT NULL,
    igst_amount numeric(14,2) DEFAULT 0 NOT NULL,
    round_off numeric(14,2) DEFAULT 0 NOT NULL,
    grand_total numeric(14,2) DEFAULT 0 NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    expected_date date,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: quotation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_number text NOT NULL,
    invoice_type public.invoice_type DEFAULT 'quotation'::public.invoice_type NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    customer_id uuid,
    customer_name_snapshot text,
    customer_gst_snapshot text,
    customer_address_snapshot text,
    work_order_number text,
    is_igst boolean DEFAULT false,
    net_value numeric(14,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    freight numeric(14,2) DEFAULT 0,
    packing_charges numeric(14,2) DEFAULT 0,
    other_charges numeric(14,2) DEFAULT 0,
    subtotal numeric(14,2) DEFAULT 0,
    sgst_amount numeric(14,2) DEFAULT 0,
    cgst_amount numeric(14,2) DEFAULT 0,
    igst_amount numeric(14,2) DEFAULT 0,
    round_off numeric(14,2) DEFAULT 0,
    grand_total numeric(14,2) DEFAULT 0,
    amount_paid numeric(14,2) DEFAULT 0,
    amount_in_words text,
    delivery_mode text,
    payment_terms text,
    contact_person text,
    contact_mobile text,
    notes text,
    status public.invoice_status DEFAULT 'draft'::public.invoice_status NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cancelled_at timestamp with time zone,
    cancelled_by uuid,
    cancellation_reason text,
    transportation_charges numeric DEFAULT 0 NOT NULL,
    delivery_charges numeric DEFAULT 0 NOT NULL,
    CONSTRAINT quotation_type_check CHECK ((invoice_type = 'quotation'::public.invoice_type))
);


--
-- Name: quotation_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotation_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    sr_no integer NOT NULL,
    product_id uuid,
    hsn_code text,
    description text NOT NULL,
    quantity numeric(14,3) DEFAULT 1 NOT NULL,
    uom text DEFAULT 'NOS'::text,
    unit_rate numeric(14,2) DEFAULT 0 NOT NULL,
    discount_pct numeric(5,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    tax_pct numeric(5,2) DEFAULT 18,
    tax_amount numeric(14,2) DEFAULT 0,
    total_amount numeric(14,2) DEFAULT 0 NOT NULL,
    rejected_quantity numeric DEFAULT 0 NOT NULL,
    accepted_quantity numeric,
    serial_batch_number text
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bucket text NOT NULL,
    identifier text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: rejected_inventory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rejected_inventory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid,
    invoice_id uuid,
    rejection_id uuid,
    description text,
    quantity numeric DEFAULT 0 NOT NULL,
    uom text,
    reason text,
    disposition text DEFAULT 'hold'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: stock_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stock_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    movement_type public.stock_movement_type NOT NULL,
    quantity numeric(14,3) NOT NULL,
    reference text,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_document_action_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_document_action_permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_kind text NOT NULL,
    action text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_document_action_permissions_action_check CHECK ((action = ANY (ARRAY['create'::text, 'duplicate'::text, 'cancel'::text, 'download_pdf'::text]))),
    CONSTRAINT user_document_action_permissions_document_kind_check CHECK ((document_kind = ANY (ARRAY['tax_invoice'::text, 'proforma'::text, 'quotation'::text, 'delivery_challan'::text])))
);


--
-- Name: user_panel_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_panel_permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    panel text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vendors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    vendor_name text NOT NULL,
    company_name text,
    address text,
    city text,
    state text,
    state_code text,
    pincode text,
    gst_number text,
    pan_number text,
    mobile text,
    email text,
    contact_person text,
    bank_name text,
    bank_account text,
    bank_ifsc text,
    payment_terms text,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: backup_history backup_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.backup_history
    ADD CONSTRAINT backup_history_pkey PRIMARY KEY (id);


--
-- Name: backup_settings backup_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.backup_settings
    ADD CONSTRAINT backup_settings_pkey PRIMARY KEY (id);


--
-- Name: challan challan_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challan
    ADD CONSTRAINT challan_invoice_number_key UNIQUE (invoice_number);


--
-- Name: challan_items challan_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challan_items
    ADD CONSTRAINT challan_items_pkey PRIMARY KEY (id);


--
-- Name: challan challan_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challan
    ADD CONSTRAINT challan_pkey PRIMARY KEY (id);


--
-- Name: company_profile company_profile_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.company_profile
    ADD CONSTRAINT company_profile_pkey PRIMARY KEY (id);


--
-- Name: customer_credits customer_credits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_credits
    ADD CONSTRAINT customer_credits_pkey PRIMARY KEY (id);


--
-- Name: customer_opening_balances customer_opening_balances_customer_fy_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_opening_balances
    ADD CONSTRAINT customer_opening_balances_customer_fy_key UNIQUE (customer_id, financial_year);


--
-- Name: customer_opening_balances customer_opening_balances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_opening_balances
    ADD CONSTRAINT customer_opening_balances_pkey PRIMARY KEY (id);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: f_year f_year_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.f_year
    ADD CONSTRAINT f_year_pkey PRIMARY KEY (id);


--
-- Name: f_year f_year_year_label_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.f_year
    ADD CONSTRAINT f_year_year_label_key UNIQUE (year_label);


--
-- Name: google_drive_credentials google_drive_credentials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_drive_credentials
    ADD CONSTRAINT google_drive_credentials_pkey PRIMARY KEY (id);


--
-- Name: invoice_configuration invoice_configuration_feature_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_configuration
    ADD CONSTRAINT invoice_configuration_feature_key_key UNIQUE (feature_key);


--
-- Name: invoice_configuration invoice_configuration_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_configuration
    ADD CONSTRAINT invoice_configuration_pkey PRIMARY KEY (id);


--
-- Name: invoice_history invoice_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_history
    ADD CONSTRAINT invoice_history_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: invoice_rejections invoice_rejections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_rejections
    ADD CONSTRAINT invoice_rejections_pkey PRIMARY KEY (id);


--
-- Name: invoice_settings invoice_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_settings
    ADD CONSTRAINT invoice_settings_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: payment_allocations payment_allocations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: performa performa_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performa
    ADD CONSTRAINT performa_invoice_number_key UNIQUE (invoice_number);


--
-- Name: performa_items performa_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performa_items
    ADD CONSTRAINT performa_items_pkey PRIMARY KEY (id);


--
-- Name: performa performa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performa
    ADD CONSTRAINT performa_pkey PRIMARY KEY (id);


--
-- Name: product_categories product_categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT product_categories_name_key UNIQUE (name);


--
-- Name: product_categories product_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT product_categories_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: products products_product_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_product_code_key UNIQUE (product_code);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: purchase_order_items purchase_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_po_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_po_number_key UNIQUE (po_number);


--
-- Name: quotation quotation_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation
    ADD CONSTRAINT quotation_invoice_number_key UNIQUE (invoice_number);


--
-- Name: quotation_items quotation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_pkey PRIMARY KEY (id);


--
-- Name: quotation quotation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation
    ADD CONSTRAINT quotation_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: rejected_inventory rejected_inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rejected_inventory
    ADD CONSTRAINT rejected_inventory_pkey PRIMARY KEY (id);


--
-- Name: stock_movements stock_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_pkey PRIMARY KEY (id);


--
-- Name: user_document_action_permissions user_document_action_permissio_user_id_document_kind_action_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_document_action_permissions
    ADD CONSTRAINT user_document_action_permissio_user_id_document_kind_action_key UNIQUE (user_id, document_kind, action);


--
-- Name: user_document_action_permissions user_document_action_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_document_action_permissions
    ADD CONSTRAINT user_document_action_permissions_pkey PRIMARY KEY (id);


--
-- Name: user_panel_permissions user_panel_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_panel_permissions
    ADD CONSTRAINT user_panel_permissions_pkey PRIMARY KEY (id);


--
-- Name: user_panel_permissions user_panel_permissions_user_id_panel_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_panel_permissions
    ADD CONSTRAINT user_panel_permissions_user_id_panel_key UNIQUE (user_id, panel);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: vendors vendors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_pkey PRIMARY KEY (id);


--
-- Name: customer_opening_balances_customer_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX customer_opening_balances_customer_id_idx ON public.customer_opening_balances USING btree (customer_id);


--
-- Name: idx_backup_history_started; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_backup_history_started ON public.backup_history USING btree (started_at DESC);


--
-- Name: idx_challan_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_challan_customer ON public.challan USING btree (customer_id);


--
-- Name: idx_challan_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_challan_date ON public.challan USING btree (invoice_date DESC);


--
-- Name: idx_challan_items_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_challan_items_parent ON public.challan_items USING btree (invoice_id);


--
-- Name: idx_challan_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_challan_status ON public.challan USING btree (status);


--
-- Name: idx_credits_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_credits_customer ON public.customer_credits USING btree (customer_id);


--
-- Name: idx_customers_gst; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_customers_gst ON public.customers USING btree (gst_number);


--
-- Name: idx_customers_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_customers_name ON public.customers USING btree (customer_name);


--
-- Name: idx_invoice_history_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_history_invoice ON public.invoice_history USING btree (invoice_id, created_at DESC);


--
-- Name: idx_invoice_items_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_items_invoice ON public.invoice_items USING btree (invoice_id);


--
-- Name: idx_invoices_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_customer ON public.invoices USING btree (customer_id);


--
-- Name: idx_invoices_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_date ON public.invoices USING btree (invoice_date DESC);


--
-- Name: idx_invoices_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_status ON public.invoices USING btree (status);


--
-- Name: idx_payment_allocations_active_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_payment_allocations_active_unique ON public.payment_allocations USING btree (payment_id, invoice_id) WHERE (status = 'active'::text);


--
-- Name: idx_payment_allocations_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_allocations_invoice ON public.payment_allocations USING btree (invoice_id);


--
-- Name: idx_payment_allocations_payment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_allocations_payment ON public.payment_allocations USING btree (payment_id);


--
-- Name: idx_payments_customer_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_customer_date ON public.payments USING btree (customer_id, payment_date DESC);


--
-- Name: idx_payments_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_invoice ON public.payments USING btree (invoice_id);


--
-- Name: idx_payments_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_status ON public.payments USING btree (status);


--
-- Name: idx_performa_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_performa_customer ON public.performa USING btree (customer_id);


--
-- Name: idx_performa_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_performa_date ON public.performa USING btree (invoice_date DESC);


--
-- Name: idx_performa_items_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_performa_items_parent ON public.performa_items USING btree (invoice_id);


--
-- Name: idx_performa_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_performa_status ON public.performa USING btree (status);


--
-- Name: idx_po_items_po; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_po_items_po ON public.purchase_order_items USING btree (purchase_order_id);


--
-- Name: idx_products_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_code ON public.products USING btree (product_code);


--
-- Name: idx_products_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_name ON public.products USING btree (product_name);


--
-- Name: idx_quotation_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotation_customer ON public.quotation USING btree (customer_id);


--
-- Name: idx_quotation_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotation_date ON public.quotation USING btree (invoice_date DESC);


--
-- Name: idx_quotation_items_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotation_items_parent ON public.quotation_items USING btree (invoice_id);


--
-- Name: idx_quotation_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotation_status ON public.quotation USING btree (status);


--
-- Name: idx_rejections_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rejections_invoice ON public.invoice_rejections USING btree (invoice_id);


--
-- Name: idx_stock_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stock_product ON public.stock_movements USING btree (product_id);


--
-- Name: idx_user_document_action_permissions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_document_action_permissions_user ON public.user_document_action_permissions USING btree (user_id);


--
-- Name: invoices_financial_year_invoice_number_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX invoices_financial_year_invoice_number_key ON public.invoices USING btree (financial_year_id, invoice_number) WHERE ((financial_year_id IS NOT NULL) AND (invoice_number IS NOT NULL));


--
-- Name: invoices_invoice_number_fy_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX invoices_invoice_number_fy_uidx ON public.invoices USING btree (lower(btrim(invoice_number)), financial_year_id) WHERE (invoice_number IS NOT NULL);


--
-- Name: rate_limits_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rate_limits_lookup ON public.rate_limits USING btree (bucket, identifier, created_at DESC);


--
-- Name: challan challan_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER challan_updated BEFORE UPDATE ON public.challan FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: company_profile company_profile_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER company_profile_updated BEFORE UPDATE ON public.company_profile FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: customers customers_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: invoice_settings invoice_settings_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER invoice_settings_updated BEFORE UPDATE ON public.invoice_settings FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: invoices invoices_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER invoices_updated BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: performa_items performa_item_amounts; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER performa_item_amounts BEFORE INSERT OR UPDATE ON public.performa_items FOR EACH ROW EXECUTE FUNCTION public.tg_invoice_item_amounts();


--
-- Name: performa_items performa_recalc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER performa_recalc AFTER INSERT OR DELETE OR UPDATE ON public.performa_items FOR EACH ROW EXECUTE FUNCTION public.recalc_sales_document_totals('performa');


--
-- Name: performa performa_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER performa_updated BEFORE UPDATE ON public.performa FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: products products_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: quotation_items quotation_item_amounts; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER quotation_item_amounts BEFORE INSERT OR UPDATE ON public.quotation_items FOR EACH ROW EXECUTE FUNCTION public.tg_invoice_item_amounts();


--
-- Name: quotation_items quotation_recalc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER quotation_recalc AFTER INSERT OR DELETE OR UPDATE ON public.quotation_items FOR EACH ROW EXECUTE FUNCTION public.recalc_sales_document_totals('quotation');


--
-- Name: quotation quotation_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER quotation_updated BEFORE UPDATE ON public.quotation FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: customer_opening_balances set_customer_opening_balances_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_customer_opening_balances_updated_at BEFORE UPDATE ON public.customer_opening_balances FOR EACH ROW EXECUTE FUNCTION public.set_customer_opening_balances_updated_at();


--
-- Name: invoices tg_guard_invoice_allocation_identity; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_guard_invoice_allocation_identity BEFORE UPDATE OF customer_id, invoice_type ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.guard_invoice_allocation_identity();


--
-- Name: invoices tg_guard_invoice_cancellation; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_guard_invoice_cancellation BEFORE UPDATE OF status ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.guard_invoice_cancellation();


--
-- Name: invoices tg_invoice_charges_recalc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_invoice_charges_recalc AFTER UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.tg_recalc_on_invoice_change();


--
-- Name: invoice_items tg_invoice_item_amounts; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_invoice_item_amounts BEFORE INSERT OR UPDATE ON public.invoice_items FOR EACH ROW EXECUTE FUNCTION public.tg_invoice_item_amounts();


--
-- Name: invoices tg_invoice_payment_total_recalc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_invoice_payment_total_recalc AFTER UPDATE OF grand_total ON public.invoices FOR EACH ROW WHEN ((old.grand_total IS DISTINCT FROM new.grand_total)) EXECUTE FUNCTION public.recalc_after_invoice_total_change();


--
-- Name: invoice_items tg_items_recalc_invoice; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_items_recalc_invoice AFTER INSERT OR DELETE OR UPDATE ON public.invoice_items FOR EACH ROW EXECUTE FUNCTION public.tg_recalc_from_items();


--
-- Name: payments tg_payments_legacy_allocate; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_payments_legacy_allocate AFTER INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.create_legacy_payment_allocation();


--
-- Name: payments tg_payments_prepare_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_payments_prepare_insert BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.prepare_payment_insert();


--
-- Name: payments tg_payments_protect_core_fields; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_payments_protect_core_fields BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.protect_payment_core_fields();


--
-- Name: payments tg_payments_status_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_payments_status_guard BEFORE UPDATE OF status ON public.payments FOR EACH ROW EXECUTE FUNCTION public.guard_payment_status_change();


--
-- Name: payments tg_payments_status_recalc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_payments_status_recalc AFTER UPDATE OF status ON public.payments FOR EACH ROW EXECUTE FUNCTION public.recalc_after_payment_status_change();


--
-- Name: payments tg_payments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: purchase_orders tg_po_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_po_updated_at BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: vendors tg_vendors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_vendors_updated_at BEFORE UPDATE ON public.vendors FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: backup_settings trg_backup_settings_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_backup_settings_updated BEFORE UPDATE ON public.backup_settings FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: customer_credits trg_credits_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_credits_updated BEFORE UPDATE ON public.customer_credits FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: google_drive_credentials trg_gdrive_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_gdrive_updated BEFORE UPDATE ON public.google_drive_credentials FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: invoices trg_guard_invoice_total_against_allocations; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_guard_invoice_total_against_allocations BEFORE UPDATE OF grand_total ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.guard_invoice_total_against_allocations();


--
-- Name: invoice_configuration trg_invcfg_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_invcfg_updated BEFORE UPDATE ON public.invoice_configuration FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();


--
-- Name: payment_allocations trg_payment_allocations_recalc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_payment_allocations_recalc AFTER INSERT OR DELETE OR UPDATE ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.recalc_after_allocation_change();


--
-- Name: payment_allocations trg_protect_payment_allocation_update; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_protect_payment_allocation_update BEFORE UPDATE ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.protect_payment_allocation_update();


--
-- Name: invoices trg_set_invoice_financial_year; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_set_invoice_financial_year BEFORE INSERT OR UPDATE OF invoice_date ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.set_invoice_financial_year();


--
-- Name: payment_allocations trg_validate_payment_allocation; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_validate_payment_allocation BEFORE INSERT ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.validate_payment_allocation();


--
-- Name: backup_history backup_history_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.backup_history
    ADD CONSTRAINT backup_history_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: challan challan_customer_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challan
    ADD CONSTRAINT challan_customer_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: challan_items challan_items_parent_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challan_items
    ADD CONSTRAINT challan_items_parent_fkey FOREIGN KEY (invoice_id) REFERENCES public.challan(id) ON DELETE CASCADE;


--
-- Name: challan_items challan_items_product_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challan_items
    ADD CONSTRAINT challan_items_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: customer_credits customer_credits_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_credits
    ADD CONSTRAINT customer_credits_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;


--
-- Name: customer_credits customer_credits_source_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_credits
    ADD CONSTRAINT customer_credits_source_invoice_id_fkey FOREIGN KEY (source_invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: customer_credits customer_credits_source_rejection_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_credits
    ADD CONSTRAINT customer_credits_source_rejection_id_fkey FOREIGN KEY (source_rejection_id) REFERENCES public.invoice_rejections(id) ON DELETE SET NULL;


--
-- Name: customer_opening_balances customer_opening_balances_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_opening_balances
    ADD CONSTRAINT customer_opening_balances_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;


--
-- Name: customers customers_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: google_drive_credentials google_drive_credentials_connected_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_drive_credentials
    ADD CONSTRAINT google_drive_credentials_connected_by_fkey FOREIGN KEY (connected_by) REFERENCES auth.users(id);


--
-- Name: invoice_history invoice_history_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_history
    ADD CONSTRAINT invoice_history_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: invoice_history invoice_history_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_history
    ADD CONSTRAINT invoice_history_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoice_items invoice_items_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoice_items invoice_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: invoice_rejections invoice_rejections_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_rejections
    ADD CONSTRAINT invoice_rejections_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: invoice_rejections invoice_rejections_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_rejections
    ADD CONSTRAINT invoice_rejections_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoice_rejections invoice_rejections_invoice_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_rejections
    ADD CONSTRAINT invoice_rejections_invoice_item_id_fkey FOREIGN KEY (invoice_item_id) REFERENCES public.invoice_items(id) ON DELETE CASCADE;


--
-- Name: invoices invoices_cancelled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_cancelled_by_fkey FOREIGN KEY (cancelled_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: invoices invoices_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: invoices invoices_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: invoices invoices_financial_year_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_financial_year_id_fkey FOREIGN KEY (financial_year_id) REFERENCES public.f_year(id);


--
-- Name: payment_allocations payment_allocations_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: payment_allocations payment_allocations_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE RESTRICT;


--
-- Name: payment_allocations payment_allocations_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE RESTRICT;


--
-- Name: payment_allocations payment_allocations_reversed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_reversed_by_fkey FOREIGN KEY (reversed_by) REFERENCES auth.users(id);


--
-- Name: payments payments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: payments payments_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: payments payments_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE RESTRICT;


--
-- Name: performa performa_customer_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performa
    ADD CONSTRAINT performa_customer_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: performa_items performa_items_parent_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performa_items
    ADD CONSTRAINT performa_items_parent_fkey FOREIGN KEY (invoice_id) REFERENCES public.performa(id) ON DELETE CASCADE;


--
-- Name: performa_items performa_items_product_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performa_items
    ADD CONSTRAINT performa_items_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.product_categories(id) ON DELETE SET NULL;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: purchase_order_items purchase_order_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: purchase_order_items purchase_order_items_purchase_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_purchase_order_id_fkey FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE CASCADE;


--
-- Name: purchase_orders purchase_orders_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: purchase_orders purchase_orders_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id) ON DELETE SET NULL;


--
-- Name: quotation quotation_customer_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation
    ADD CONSTRAINT quotation_customer_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: quotation_items quotation_items_parent_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_parent_fkey FOREIGN KEY (invoice_id) REFERENCES public.quotation(id) ON DELETE CASCADE;


--
-- Name: quotation_items quotation_items_product_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: rejected_inventory rejected_inventory_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rejected_inventory
    ADD CONSTRAINT rejected_inventory_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: rejected_inventory rejected_inventory_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rejected_inventory
    ADD CONSTRAINT rejected_inventory_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: rejected_inventory rejected_inventory_rejection_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rejected_inventory
    ADD CONSTRAINT rejected_inventory_rejection_id_fkey FOREIGN KEY (rejection_id) REFERENCES public.invoice_rejections(id) ON DELETE SET NULL;


--
-- Name: stock_movements stock_movements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: stock_movements stock_movements_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: user_document_action_permissions user_document_action_permissions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_document_action_permissions
    ADD CONSTRAINT user_document_action_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_panel_permissions user_panel_permissions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_panel_permissions
    ADD CONSTRAINT user_panel_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: vendors vendors_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: user_document_action_permissions Admins manage document action permissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage document action permissions" ON public.user_document_action_permissions TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))) WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: user_panel_permissions Admins manage panel permissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage panel permissions" ON public.user_panel_permissions TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))) WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: profiles Admins read all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read all profiles" ON public.profiles FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: backup_history Admins read backup history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read backup history" ON public.backup_history FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));


--
-- Name: backup_settings Admins read backup settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read backup settings" ON public.backup_settings FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));


--
-- Name: backup_settings Admins write backup settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins write backup settings" ON public.backup_settings TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));


--
-- Name: customer_opening_balances Authenticated users can view customer opening balances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view customer opening balances" ON public.customer_opening_balances FOR SELECT TO authenticated USING (true);


--
-- Name: f_year Authenticated users can view financial years; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view financial years" ON public.f_year FOR SELECT TO authenticated USING (true);


--
-- Name: customer_opening_balances Customer editors can insert opening balances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Customer editors can insert opening balances" ON public.customer_opening_balances FOR INSERT TO authenticated WITH CHECK (public.can_edit_panel('customers'::text));


--
-- Name: customer_opening_balances Customer editors can update opening balances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Customer editors can update opening balances" ON public.customer_opening_balances FOR UPDATE TO authenticated USING (public.can_edit_panel('customers'::text)) WITH CHECK (public.can_edit_panel('customers'::text));


--
-- Name: user_document_action_permissions Users read own document action permissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own document action permissions" ON public.user_document_action_permissions FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: user_panel_permissions Users read own panel permissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own panel permissions" ON public.user_panel_permissions FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: user_roles admins manage roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins manage roles" ON public.user_roles TO authenticated USING ((public.has_role(auth.uid(), 'super_admin'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))) WITH CHECK ((public.has_role(auth.uid(), 'super_admin'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: backup_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.backup_history ENABLE ROW LEVEL SECURITY;

--
-- Name: backup_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.backup_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: product_categories categories read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "categories read" ON public.product_categories FOR SELECT TO authenticated USING (true);


--
-- Name: product_categories categories write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "categories write" ON public.product_categories TO authenticated USING (public.can_edit_panel('products'::text)) WITH CHECK (public.can_edit_panel('products'::text));


--
-- Name: challan; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challan ENABLE ROW LEVEL SECURITY;

--
-- Name: challan challan delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan delete" ON public.challan FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: challan challan insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan insert" ON public.challan FOR INSERT TO authenticated WITH CHECK (public.can_perform_document_action('delivery_challan'::text, 'create'::text));


--
-- Name: challan_items challan items delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan items delete" ON public.challan_items FOR DELETE TO authenticated USING (public.can_edit_panel('challans'::text));


--
-- Name: challan_items challan items insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan items insert" ON public.challan_items FOR INSERT TO authenticated WITH CHECK ((public.can_edit_panel('challans'::text) OR public.can_perform_document_action('delivery_challan'::text, 'create'::text)));


--
-- Name: challan_items challan items read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan items read" ON public.challan_items FOR SELECT TO authenticated USING (true);


--
-- Name: challan_items challan items update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan items update" ON public.challan_items FOR UPDATE TO authenticated USING (public.can_edit_panel('challans'::text)) WITH CHECK (public.can_edit_panel('challans'::text));


--
-- Name: challan challan read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan read" ON public.challan FOR SELECT TO authenticated USING (true);


--
-- Name: challan challan update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "challan update" ON public.challan FOR UPDATE TO authenticated USING (public.can_edit_panel('challans'::text)) WITH CHECK (public.can_edit_panel('challans'::text));


--
-- Name: challan_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challan_items ENABLE ROW LEVEL SECURITY;

--
-- Name: company_profile company readable; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "company readable" ON public.company_profile FOR SELECT TO authenticated USING (true);


--
-- Name: company_profile company writable by admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "company writable by admin" ON public.company_profile TO authenticated USING ((public.has_role(auth.uid(), 'super_admin'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))) WITH CHECK ((public.has_role(auth.uid(), 'super_admin'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: company_profile; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.company_profile ENABLE ROW LEVEL SECURITY;

--
-- Name: customer_credits credits read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "credits read" ON public.customer_credits FOR SELECT TO authenticated USING ((public.has_panel('customer-credits'::text) OR public.has_panel('invoices'::text)));


--
-- Name: customer_credits credits write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "credits write" ON public.customer_credits TO authenticated USING ((public.can_edit_panel('customer-credits'::text) OR public.can_edit_panel('invoices'::text))) WITH CHECK ((public.can_edit_panel('customer-credits'::text) OR public.can_edit_panel('invoices'::text)));


--
-- Name: customer_credits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.customer_credits ENABLE ROW LEVEL SECURITY;

--
-- Name: customer_opening_balances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.customer_opening_balances ENABLE ROW LEVEL SECURITY;

--
-- Name: customers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

--
-- Name: customers customers read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "customers read" ON public.customers FOR SELECT TO authenticated USING ((public.has_panel('customers'::text) OR public.has_panel('invoices'::text) OR public.has_panel('payments'::text) OR public.has_panel('quotations'::text)));


--
-- Name: customers customers write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "customers write" ON public.customers TO authenticated USING ((public.can_edit_panel('customers'::text) OR public.can_edit_panel('invoices'::text))) WITH CHECK ((public.can_edit_panel('customers'::text) OR public.can_edit_panel('invoices'::text)));


--
-- Name: f_year; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.f_year ENABLE ROW LEVEL SECURITY;

--
-- Name: google_drive_credentials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.google_drive_credentials ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_history history insert own actor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "history insert own actor" ON public.invoice_history FOR INSERT TO authenticated WITH CHECK ((actor_id = auth.uid()));


--
-- Name: invoice_history history read authed; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "history read authed" ON public.invoice_history FOR SELECT TO authenticated USING (true);


--
-- Name: invoice_configuration invcfg admin write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invcfg admin write" ON public.invoice_configuration TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


--
-- Name: invoice_configuration invcfg read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invcfg read" ON public.invoice_configuration FOR SELECT TO authenticated USING (true);


--
-- Name: invoice_items invoice items delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoice items delete" ON public.invoice_items FOR DELETE TO authenticated USING (public.can_edit_panel('invoices'::text));


--
-- Name: invoice_items invoice items insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoice items insert" ON public.invoice_items FOR INSERT TO authenticated WITH CHECK ((public.can_edit_panel('invoices'::text) OR public.can_perform_document_action('tax_invoice'::text, 'create'::text)));


--
-- Name: invoice_items invoice items read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoice items read" ON public.invoice_items FOR SELECT TO authenticated USING (true);


--
-- Name: invoice_items invoice items update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoice items update" ON public.invoice_items FOR UPDATE TO authenticated USING (public.can_edit_panel('invoices'::text)) WITH CHECK (public.can_edit_panel('invoices'::text));


--
-- Name: invoice_configuration; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoice_configuration ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoice_history ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_rejections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoice_rejections ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoice_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: invoices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

--
-- Name: invoices invoices delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoices delete" ON public.invoices FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: invoices invoices read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoices read" ON public.invoices FOR SELECT TO authenticated USING (true);


--
-- Name: invoices invoices update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoices update" ON public.invoices FOR UPDATE TO authenticated USING (public.can_edit_panel('invoices'::text)) WITH CHECK (public.can_edit_panel('invoices'::text));


--
-- Name: invoices invoices write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "invoices write" ON public.invoices FOR INSERT TO authenticated WITH CHECK (public.can_perform_document_action('tax_invoice'::text, 'create'::text));


--
-- Name: profiles own profile insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((auth.uid() = id));


--
-- Name: profiles own profile read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING ((id = auth.uid()));


--
-- Name: profiles own profile update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING ((auth.uid() = id));


--
-- Name: payment_allocations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;

--
-- Name: payment_allocations payment_allocations insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payment_allocations insert" ON public.payment_allocations FOR INSERT TO authenticated WITH CHECK (public.can_edit_panel('payments'::text));


--
-- Name: payment_allocations payment_allocations read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payment_allocations read" ON public.payment_allocations FOR SELECT TO authenticated USING (true);


--
-- Name: payment_allocations payment_allocations update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payment_allocations update" ON public.payment_allocations FOR UPDATE TO authenticated USING (public.can_edit_panel('payments'::text)) WITH CHECK (public.can_edit_panel('payments'::text));


--
-- Name: payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

--
-- Name: payments payments delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payments delete" ON public.payments FOR DELETE TO authenticated USING (false);


--
-- Name: payments payments insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payments insert" ON public.payments FOR INSERT TO authenticated WITH CHECK (public.can_edit_panel('payments'::text));


--
-- Name: payments payments read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payments read" ON public.payments FOR SELECT TO authenticated USING (true);


--
-- Name: payments payments update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "payments update" ON public.payments FOR UPDATE TO authenticated USING (public.can_edit_panel('payments'::text)) WITH CHECK (public.can_edit_panel('payments'::text));


--
-- Name: performa; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.performa ENABLE ROW LEVEL SECURITY;

--
-- Name: performa performa delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa delete" ON public.performa FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: performa performa insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa insert" ON public.performa FOR INSERT TO authenticated WITH CHECK (public.can_perform_document_action('proforma'::text, 'create'::text));


--
-- Name: performa_items performa items delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa items delete" ON public.performa_items FOR DELETE TO authenticated USING (public.can_edit_panel('proforma-form'::text));


--
-- Name: performa_items performa items insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa items insert" ON public.performa_items FOR INSERT TO authenticated WITH CHECK ((public.can_edit_panel('proforma-form'::text) OR public.can_perform_document_action('proforma'::text, 'create'::text)));


--
-- Name: performa_items performa items read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa items read" ON public.performa_items FOR SELECT TO authenticated USING (true);


--
-- Name: performa_items performa items update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa items update" ON public.performa_items FOR UPDATE TO authenticated USING (public.can_edit_panel('proforma-form'::text)) WITH CHECK (public.can_edit_panel('proforma-form'::text));


--
-- Name: performa performa read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa read" ON public.performa FOR SELECT TO authenticated USING (true);


--
-- Name: performa performa update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "performa update" ON public.performa FOR UPDATE TO authenticated USING (public.can_edit_panel('proforma-form'::text)) WITH CHECK (public.can_edit_panel('proforma-form'::text));


--
-- Name: performa_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.performa_items ENABLE ROW LEVEL SECURITY;

--
-- Name: purchase_order_items po items read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "po items read" ON public.purchase_order_items FOR SELECT TO authenticated USING (public.has_panel('purchases'::text));


--
-- Name: purchase_order_items po items write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "po items write" ON public.purchase_order_items TO authenticated USING (public.can_edit_panel('purchases'::text)) WITH CHECK (public.can_edit_panel('purchases'::text));


--
-- Name: purchase_orders po read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "po read" ON public.purchase_orders FOR SELECT TO authenticated USING (public.has_panel('purchases'::text));


--
-- Name: purchase_orders po write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "po write" ON public.purchase_orders TO authenticated USING (public.can_edit_panel('purchases'::text)) WITH CHECK (public.can_edit_panel('purchases'::text));


--
-- Name: product_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

--
-- Name: products products read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "products read" ON public.products FOR SELECT TO authenticated USING (true);


--
-- Name: products products write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "products write" ON public.products TO authenticated USING ((public.can_edit_panel('products'::text) OR public.can_edit_panel('invoices'::text) OR public.can_edit_panel('inventory'::text))) WITH CHECK ((public.can_edit_panel('products'::text) OR public.can_edit_panel('invoices'::text) OR public.can_edit_panel('inventory'::text)));


--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: purchase_order_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;

--
-- Name: purchase_orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

--
-- Name: quotation; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quotation ENABLE ROW LEVEL SECURITY;

--
-- Name: quotation quotation delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation delete" ON public.quotation FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: quotation quotation insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation insert" ON public.quotation FOR INSERT TO authenticated WITH CHECK (public.can_perform_document_action('quotation'::text, 'create'::text));


--
-- Name: quotation_items quotation items delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation items delete" ON public.quotation_items FOR DELETE TO authenticated USING (public.can_edit_panel('quotations'::text));


--
-- Name: quotation_items quotation items insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation items insert" ON public.quotation_items FOR INSERT TO authenticated WITH CHECK ((public.can_edit_panel('quotations'::text) OR public.can_perform_document_action('quotation'::text, 'create'::text)));


--
-- Name: quotation_items quotation items read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation items read" ON public.quotation_items FOR SELECT TO authenticated USING (true);


--
-- Name: quotation_items quotation items update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation items update" ON public.quotation_items FOR UPDATE TO authenticated USING (public.can_edit_panel('quotations'::text)) WITH CHECK (public.can_edit_panel('quotations'::text));


--
-- Name: quotation quotation read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation read" ON public.quotation FOR SELECT TO authenticated USING (true);


--
-- Name: quotation quotation update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "quotation update" ON public.quotation FOR UPDATE TO authenticated USING (public.can_edit_panel('quotations'::text)) WITH CHECK (public.can_edit_panel('quotations'::text));


--
-- Name: quotation_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles read own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "read own roles" ON public.user_roles FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: rejected_inventory rejected inventory read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "rejected inventory read" ON public.rejected_inventory FOR SELECT TO authenticated USING (true);


--
-- Name: rejected_inventory rejected inventory write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "rejected inventory write" ON public.rejected_inventory TO authenticated USING ((public.can_edit_panel('rejected-items'::text) OR public.can_edit_panel('invoices'::text))) WITH CHECK ((public.can_edit_panel('rejected-items'::text) OR public.can_edit_panel('invoices'::text)));


--
-- Name: rejected_inventory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rejected_inventory ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_rejections rejections delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "rejections delete" ON public.invoice_rejections FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: invoice_rejections rejections insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "rejections insert" ON public.invoice_rejections FOR INSERT TO authenticated WITH CHECK ((public.can_edit_panel('invoices'::text) AND ((actor_id IS NULL) OR (actor_id = auth.uid()))));


--
-- Name: invoice_rejections rejections read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "rejections read" ON public.invoice_rejections FOR SELECT TO authenticated USING (true);


--
-- Name: invoice_rejections rejections update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "rejections update" ON public.invoice_rejections FOR UPDATE TO authenticated USING (public.can_edit_panel('invoices'::text)) WITH CHECK (public.can_edit_panel('invoices'::text));


--
-- Name: invoice_settings settings readable; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "settings readable" ON public.invoice_settings FOR SELECT TO authenticated USING (true);


--
-- Name: invoice_settings settings writable by admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "settings writable by admin" ON public.invoice_settings TO authenticated USING ((public.has_role(auth.uid(), 'super_admin'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))) WITH CHECK ((public.has_role(auth.uid(), 'super_admin'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: stock_movements stock read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "stock read" ON public.stock_movements FOR SELECT TO authenticated USING ((public.has_panel('inventory'::text) OR public.has_panel('products'::text)));


--
-- Name: stock_movements stock write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "stock write" ON public.stock_movements TO authenticated USING ((public.can_edit_panel('inventory'::text) OR public.can_edit_panel('products'::text))) WITH CHECK ((public.can_edit_panel('inventory'::text) OR public.can_edit_panel('products'::text)));


--
-- Name: stock_movements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

--
-- Name: user_document_action_permissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_document_action_permissions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_panel_permissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_panel_permissions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: vendors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;

--
-- Name: vendors vendors read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "vendors read" ON public.vendors FOR SELECT TO authenticated USING (public.has_panel('purchases'::text));


--
-- Name: vendors vendors write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "vendors write" ON public.vendors TO authenticated USING (public.can_edit_panel('purchases'::text)) WITH CHECK (public.can_edit_panel('purchases'::text));


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION amount_in_words(amount numeric); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.amount_in_words(amount numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION public.amount_in_words(amount numeric) TO anon;
GRANT ALL ON FUNCTION public.amount_in_words(amount numeric) TO authenticated;
GRANT ALL ON FUNCTION public.amount_in_words(amount numeric) TO service_role;


--
-- Name: FUNCTION bulk_import_tax_invoice(p_invoice jsonb, p_items jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.bulk_import_tax_invoice(p_invoice jsonb, p_items jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.bulk_import_tax_invoice(p_invoice jsonb, p_items jsonb) TO anon;
GRANT ALL ON FUNCTION public.bulk_import_tax_invoice(p_invoice jsonb, p_items jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.bulk_import_tax_invoice(p_invoice jsonb, p_items jsonb) TO service_role;


--
-- Name: FUNCTION can_edit_panel(_panel text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.can_edit_panel(_panel text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.can_edit_panel(_panel text) TO anon;
GRANT ALL ON FUNCTION public.can_edit_panel(_panel text) TO authenticated;
GRANT ALL ON FUNCTION public.can_edit_panel(_panel text) TO service_role;


--
-- Name: FUNCTION can_perform_document_action(_document_kind text, _action text, _user_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.can_perform_document_action(_document_kind text, _action text, _user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.can_perform_document_action(_document_kind text, _action text, _user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.can_perform_document_action(_document_kind text, _action text, _user_id uuid) TO service_role;


--
-- Name: FUNCTION can_write(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.can_write(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.can_write(_user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.can_write(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.can_write(_user_id uuid) TO service_role;


--
-- Name: FUNCTION create_legacy_payment_allocation(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.create_legacy_payment_allocation() TO anon;
GRANT ALL ON FUNCTION public.create_legacy_payment_allocation() TO authenticated;
GRANT ALL ON FUNCTION public.create_legacy_payment_allocation() TO service_role;


--
-- Name: FUNCTION guard_invoice_allocation_identity(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.guard_invoice_allocation_identity() TO anon;
GRANT ALL ON FUNCTION public.guard_invoice_allocation_identity() TO authenticated;
GRANT ALL ON FUNCTION public.guard_invoice_allocation_identity() TO service_role;


--
-- Name: FUNCTION guard_invoice_cancellation(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.guard_invoice_cancellation() TO anon;
GRANT ALL ON FUNCTION public.guard_invoice_cancellation() TO authenticated;
GRANT ALL ON FUNCTION public.guard_invoice_cancellation() TO service_role;


--
-- Name: FUNCTION guard_invoice_total_against_allocations(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guard_invoice_total_against_allocations() FROM PUBLIC;
GRANT ALL ON FUNCTION public.guard_invoice_total_against_allocations() TO service_role;


--
-- Name: FUNCTION guard_payment_status_change(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.guard_payment_status_change() TO anon;
GRANT ALL ON FUNCTION public.guard_payment_status_change() TO authenticated;
GRANT ALL ON FUNCTION public.guard_payment_status_change() TO service_role;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO anon;
GRANT ALL ON FUNCTION public.handle_new_user() TO authenticated;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;


--
-- Name: FUNCTION has_panel(_panel text, _user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.has_panel(_panel text, _user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_panel(_panel text, _user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.has_panel(_panel text, _user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.has_panel(_panel text, _user_id uuid) TO service_role;


--
-- Name: FUNCTION has_role(_user_id uuid, _role public.app_role); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) TO anon;
GRANT ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) TO authenticated;
GRANT ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) TO service_role;


--
-- Name: FUNCTION is_admin(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_admin(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_admin(_user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.is_admin(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.is_admin(_user_id uuid) TO service_role;


--
-- Name: FUNCTION num_words_below_hundred(n integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.num_words_below_hundred(n integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.num_words_below_hundred(n integer) TO anon;
GRANT ALL ON FUNCTION public.num_words_below_hundred(n integer) TO authenticated;
GRANT ALL ON FUNCTION public.num_words_below_hundred(n integer) TO service_role;


--
-- Name: FUNCTION prepare_payment_insert(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.prepare_payment_insert() TO anon;
GRANT ALL ON FUNCTION public.prepare_payment_insert() TO authenticated;
GRANT ALL ON FUNCTION public.prepare_payment_insert() TO service_role;


--
-- Name: FUNCTION protect_payment_allocation_update(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.protect_payment_allocation_update() TO anon;
GRANT ALL ON FUNCTION public.protect_payment_allocation_update() TO authenticated;
GRANT ALL ON FUNCTION public.protect_payment_allocation_update() TO service_role;


--
-- Name: FUNCTION protect_payment_core_fields(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.protect_payment_core_fields() TO anon;
GRANT ALL ON FUNCTION public.protect_payment_core_fields() TO authenticated;
GRANT ALL ON FUNCTION public.protect_payment_core_fields() TO service_role;


--
-- Name: FUNCTION recalc_after_allocation_change(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.recalc_after_allocation_change() TO anon;
GRANT ALL ON FUNCTION public.recalc_after_allocation_change() TO authenticated;
GRANT ALL ON FUNCTION public.recalc_after_allocation_change() TO service_role;


--
-- Name: FUNCTION recalc_after_invoice_total_change(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.recalc_after_invoice_total_change() TO anon;
GRANT ALL ON FUNCTION public.recalc_after_invoice_total_change() TO authenticated;
GRANT ALL ON FUNCTION public.recalc_after_invoice_total_change() TO service_role;


--
-- Name: FUNCTION recalc_after_payment_status_change(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.recalc_after_payment_status_change() TO anon;
GRANT ALL ON FUNCTION public.recalc_after_payment_status_change() TO authenticated;
GRANT ALL ON FUNCTION public.recalc_after_payment_status_change() TO service_role;


--
-- Name: FUNCTION recalc_invoice_paid(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.recalc_invoice_paid() FROM PUBLIC;
GRANT ALL ON FUNCTION public.recalc_invoice_paid() TO anon;
GRANT ALL ON FUNCTION public.recalc_invoice_paid() TO authenticated;
GRANT ALL ON FUNCTION public.recalc_invoice_paid() TO service_role;


--
-- Name: FUNCTION recalc_invoice_paid_amount(p_invoice_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.recalc_invoice_paid_amount(p_invoice_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.recalc_invoice_paid_amount(p_invoice_id uuid) TO service_role;


--
-- Name: FUNCTION recalc_invoice_totals(_invoice_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.recalc_invoice_totals(_invoice_id uuid) TO anon;
GRANT ALL ON FUNCTION public.recalc_invoice_totals(_invoice_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.recalc_invoice_totals(_invoice_id uuid) TO service_role;


--
-- Name: FUNCTION recalc_sales_document_totals(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.recalc_sales_document_totals() FROM PUBLIC;
GRANT ALL ON FUNCTION public.recalc_sales_document_totals() TO authenticated;
GRANT ALL ON FUNCTION public.recalc_sales_document_totals() TO service_role;


--
-- Name: FUNCTION record_customer_payment(p_customer_id uuid, p_amount numeric, p_payment_date date, p_mode text, p_reference text, p_notes text, p_auto_allocate boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_customer_payment(p_customer_id uuid, p_amount numeric, p_payment_date date, p_mode text, p_reference text, p_notes text, p_auto_allocate boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_customer_payment(p_customer_id uuid, p_amount numeric, p_payment_date date, p_mode text, p_reference text, p_notes text, p_auto_allocate boolean) TO authenticated;
GRANT ALL ON FUNCTION public.record_customer_payment(p_customer_id uuid, p_amount numeric, p_payment_date date, p_mode text, p_reference text, p_notes text, p_auto_allocate boolean) TO service_role;


--
-- Name: FUNCTION set_customer_opening_balances_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.set_customer_opening_balances_updated_at() TO anon;
GRANT ALL ON FUNCTION public.set_customer_opening_balances_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.set_customer_opening_balances_updated_at() TO service_role;


--
-- Name: FUNCTION set_invoice_financial_year(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.set_invoice_financial_year() TO anon;
GRANT ALL ON FUNCTION public.set_invoice_financial_year() TO authenticated;
GRANT ALL ON FUNCTION public.set_invoice_financial_year() TO service_role;


--
-- Name: FUNCTION tg_invoice_item_amounts(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.tg_invoice_item_amounts() TO anon;
GRANT ALL ON FUNCTION public.tg_invoice_item_amounts() TO authenticated;
GRANT ALL ON FUNCTION public.tg_invoice_item_amounts() TO service_role;


--
-- Name: FUNCTION tg_recalc_from_items(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.tg_recalc_from_items() TO anon;
GRANT ALL ON FUNCTION public.tg_recalc_from_items() TO authenticated;
GRANT ALL ON FUNCTION public.tg_recalc_from_items() TO service_role;


--
-- Name: FUNCTION tg_recalc_on_invoice_change(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.tg_recalc_on_invoice_change() TO anon;
GRANT ALL ON FUNCTION public.tg_recalc_on_invoice_change() TO authenticated;
GRANT ALL ON FUNCTION public.tg_recalc_on_invoice_change() TO service_role;


--
-- Name: FUNCTION tg_set_updated_at(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.tg_set_updated_at() FROM PUBLIC;
GRANT ALL ON FUNCTION public.tg_set_updated_at() TO anon;
GRANT ALL ON FUNCTION public.tg_set_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.tg_set_updated_at() TO service_role;


--
-- Name: FUNCTION validate_payment_allocation(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.validate_payment_allocation() FROM PUBLIC;
GRANT ALL ON FUNCTION public.validate_payment_allocation() TO service_role;


--
-- Name: TABLE backup_history; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.backup_history TO anon;
GRANT ALL ON TABLE public.backup_history TO authenticated;
GRANT ALL ON TABLE public.backup_history TO service_role;


--
-- Name: TABLE backup_settings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.backup_settings TO anon;
GRANT ALL ON TABLE public.backup_settings TO authenticated;
GRANT ALL ON TABLE public.backup_settings TO service_role;


--
-- Name: TABLE challan; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.challan TO anon;
GRANT ALL ON TABLE public.challan TO authenticated;
GRANT ALL ON TABLE public.challan TO service_role;


--
-- Name: TABLE challan_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.challan_items TO anon;
GRANT ALL ON TABLE public.challan_items TO authenticated;
GRANT ALL ON TABLE public.challan_items TO service_role;


--
-- Name: TABLE company_profile; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.company_profile TO anon;
GRANT ALL ON TABLE public.company_profile TO authenticated;
GRANT ALL ON TABLE public.company_profile TO service_role;


--
-- Name: TABLE customer_credits; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.customer_credits TO anon;
GRANT ALL ON TABLE public.customer_credits TO authenticated;
GRANT ALL ON TABLE public.customer_credits TO service_role;


--
-- Name: TABLE customer_opening_balances; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.customer_opening_balances TO anon;
GRANT ALL ON TABLE public.customer_opening_balances TO authenticated;
GRANT ALL ON TABLE public.customer_opening_balances TO service_role;


--
-- Name: TABLE customers; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.customers TO anon;
GRANT ALL ON TABLE public.customers TO authenticated;
GRANT ALL ON TABLE public.customers TO service_role;


--
-- Name: TABLE f_year; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.f_year TO anon;
GRANT ALL ON TABLE public.f_year TO authenticated;
GRANT ALL ON TABLE public.f_year TO service_role;


--
-- Name: TABLE google_drive_credentials; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.google_drive_credentials TO anon;
GRANT ALL ON TABLE public.google_drive_credentials TO authenticated;
GRANT ALL ON TABLE public.google_drive_credentials TO service_role;


--
-- Name: TABLE invoice_configuration; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invoice_configuration TO anon;
GRANT ALL ON TABLE public.invoice_configuration TO authenticated;
GRANT ALL ON TABLE public.invoice_configuration TO service_role;


--
-- Name: TABLE invoice_history; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invoice_history TO anon;
GRANT ALL ON TABLE public.invoice_history TO authenticated;
GRANT ALL ON TABLE public.invoice_history TO service_role;


--
-- Name: TABLE invoice_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invoice_items TO anon;
GRANT ALL ON TABLE public.invoice_items TO authenticated;
GRANT ALL ON TABLE public.invoice_items TO service_role;


--
-- Name: TABLE invoice_rejections; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invoice_rejections TO anon;
GRANT ALL ON TABLE public.invoice_rejections TO authenticated;
GRANT ALL ON TABLE public.invoice_rejections TO service_role;


--
-- Name: TABLE invoice_settings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invoice_settings TO anon;
GRANT ALL ON TABLE public.invoice_settings TO authenticated;
GRANT ALL ON TABLE public.invoice_settings TO service_role;


--
-- Name: TABLE invoices; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invoices TO anon;
GRANT ALL ON TABLE public.invoices TO authenticated;
GRANT ALL ON TABLE public.invoices TO service_role;


--
-- Name: TABLE payment_allocations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.payment_allocations TO anon;
GRANT ALL ON TABLE public.payment_allocations TO authenticated;
GRANT ALL ON TABLE public.payment_allocations TO service_role;


--
-- Name: TABLE payments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.payments TO anon;
GRANT ALL ON TABLE public.payments TO authenticated;
GRANT ALL ON TABLE public.payments TO service_role;


--
-- Name: TABLE performa; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.performa TO anon;
GRANT ALL ON TABLE public.performa TO authenticated;
GRANT ALL ON TABLE public.performa TO service_role;


--
-- Name: TABLE performa_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.performa_items TO anon;
GRANT ALL ON TABLE public.performa_items TO authenticated;
GRANT ALL ON TABLE public.performa_items TO service_role;


--
-- Name: TABLE product_categories; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.product_categories TO anon;
GRANT ALL ON TABLE public.product_categories TO authenticated;
GRANT ALL ON TABLE public.product_categories TO service_role;


--
-- Name: TABLE products; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.products TO anon;
GRANT ALL ON TABLE public.products TO authenticated;
GRANT ALL ON TABLE public.products TO service_role;


--
-- Name: TABLE profiles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.profiles TO anon;
GRANT ALL ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;


--
-- Name: TABLE purchase_order_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.purchase_order_items TO anon;
GRANT ALL ON TABLE public.purchase_order_items TO authenticated;
GRANT ALL ON TABLE public.purchase_order_items TO service_role;


--
-- Name: TABLE purchase_orders; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.purchase_orders TO anon;
GRANT ALL ON TABLE public.purchase_orders TO authenticated;
GRANT ALL ON TABLE public.purchase_orders TO service_role;


--
-- Name: TABLE quotation; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.quotation TO anon;
GRANT ALL ON TABLE public.quotation TO authenticated;
GRANT ALL ON TABLE public.quotation TO service_role;


--
-- Name: TABLE quotation_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.quotation_items TO anon;
GRANT ALL ON TABLE public.quotation_items TO authenticated;
GRANT ALL ON TABLE public.quotation_items TO service_role;


--
-- Name: TABLE rate_limits; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.rate_limits TO anon;
GRANT ALL ON TABLE public.rate_limits TO authenticated;
GRANT ALL ON TABLE public.rate_limits TO service_role;


--
-- Name: TABLE rejected_inventory; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.rejected_inventory TO anon;
GRANT ALL ON TABLE public.rejected_inventory TO authenticated;
GRANT ALL ON TABLE public.rejected_inventory TO service_role;


--
-- Name: TABLE stock_movements; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.stock_movements TO anon;
GRANT ALL ON TABLE public.stock_movements TO authenticated;
GRANT ALL ON TABLE public.stock_movements TO service_role;


--
-- Name: TABLE user_document_action_permissions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_document_action_permissions TO anon;
GRANT ALL ON TABLE public.user_document_action_permissions TO authenticated;
GRANT ALL ON TABLE public.user_document_action_permissions TO service_role;


--
-- Name: TABLE user_panel_permissions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_panel_permissions TO anon;
GRANT ALL ON TABLE public.user_panel_permissions TO authenticated;
GRANT ALL ON TABLE public.user_panel_permissions TO service_role;


--
-- Name: TABLE user_roles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_roles TO anon;
GRANT ALL ON TABLE public.user_roles TO authenticated;
GRANT ALL ON TABLE public.user_roles TO service_role;


--
-- Name: TABLE vendors; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.vendors TO anon;
GRANT ALL ON TABLE public.vendors TO authenticated;
GRANT ALL ON TABLE public.vendors TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- PostgreSQL database dump complete
--



--
-- Not part of the public-schema dump: link new auth users to profiles/roles.
-- handle_new_user() makes the first user to sign up the super_admin.
--

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================================
-- Changes made in production after the Nov 24 2026 dump.
-- Generated from a catalog export of the live database (Dec 12 2026).
-- =====================================================================

SELECT pg_catalog.set_config('search_path', 'public', false);

--
-- New tables
--

CREATE TABLE public.company_bank_accounts (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    company_profile_id uuid NOT NULL,
    bank_name text,
    account_holder_name text,
    account_number text,
    account_type text,
    ifsc_code text,
    branch_name text,
    branch_code text,
    upi_id text,
    is_default boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    display_order integer NOT NULL DEFAULT 0,
    notes text,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.cd_notes (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    invoice_number text NOT NULL,
    invoice_type invoice_type NOT NULL DEFAULT 'tax_invoice'::invoice_type,
    invoice_date date NOT NULL DEFAULT CURRENT_DATE,
    customer_id uuid,
    customer_name_snapshot text,
    customer_gst_snapshot text,
    customer_address_snapshot text,
    work_order_number text,
    is_igst boolean DEFAULT false,
    net_value numeric(14,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    freight numeric(14,2) DEFAULT 0,
    packing_charges numeric(14,2) DEFAULT 0,
    other_charges numeric(14,2) DEFAULT 0,
    subtotal numeric(14,2) DEFAULT 0,
    sgst_amount numeric(14,2) DEFAULT 0,
    cgst_amount numeric(14,2) DEFAULT 0,
    igst_amount numeric(14,2) DEFAULT 0,
    round_off numeric(14,2) DEFAULT 0,
    grand_total numeric(14,2) DEFAULT 0,
    amount_paid numeric(14,2) DEFAULT 0,
    amount_in_words text,
    delivery_mode text,
    payment_terms text,
    contact_person text,
    contact_mobile text,
    notes text,
    status invoice_status NOT NULL DEFAULT 'draft'::invoice_status,
    created_by uuid,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    cancelled_at timestamp with time zone,
    cancelled_by uuid,
    cancellation_reason text,
    is_imported boolean NOT NULL DEFAULT false,
    import_source text,
    transportation_charges numeric NOT NULL DEFAULT 0,
    delivery_charges numeric NOT NULL DEFAULT 0,
    po_number text,
    po_date date,
    reference_challan_number text,
    reference_challan_date date,
    reference_challan_dates date[] NOT NULL DEFAULT '{}'::date[],
    financial_year_id uuid NOT NULL
);

CREATE TABLE public.cd_items (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    invoice_id uuid NOT NULL,
    sr_no integer NOT NULL,
    product_id uuid,
    hsn_code text,
    description text NOT NULL,
    quantity numeric(14,3) NOT NULL DEFAULT 1,
    uom text DEFAULT 'NOS'::text,
    unit_rate numeric(14,2) NOT NULL DEFAULT 0,
    discount_pct numeric(5,2) DEFAULT 0,
    discount_amount numeric(14,2) DEFAULT 0,
    tax_pct numeric(5,2) DEFAULT 18,
    tax_amount numeric(14,2) DEFAULT 0,
    total_amount numeric(14,2) NOT NULL DEFAULT 0,
    rejected_quantity numeric NOT NULL DEFAULT 0,
    accepted_quantity numeric,
    serial_batch_number text
);


--
-- Columns added to existing tables
--

ALTER TABLE public.customers ADD COLUMN bank_account_id uuid;
ALTER TABLE public.invoices ADD COLUMN bank_account_holder_snapshot text;
ALTER TABLE public.invoices ADD COLUMN bank_account_id uuid;
ALTER TABLE public.invoices ADD COLUMN bank_account_number_snapshot text;
ALTER TABLE public.invoices ADD COLUMN bank_branch_code_snapshot text;
ALTER TABLE public.invoices ADD COLUMN bank_branch_snapshot text;
ALTER TABLE public.invoices ADD COLUMN bank_ifsc_snapshot text;
ALTER TABLE public.invoices ADD COLUMN bank_name_snapshot text;
ALTER TABLE public.invoices ADD COLUMN bank_upi_id_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_account_holder_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_account_id uuid;
ALTER TABLE public.performa ADD COLUMN bank_account_number_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_branch_code_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_branch_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_ifsc_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_name_snapshot text;
ALTER TABLE public.performa ADD COLUMN bank_upi_id_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_account_holder_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_account_id uuid;
ALTER TABLE public.quotation ADD COLUMN bank_account_number_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_branch_code_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_branch_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_ifsc_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_name_snapshot text;
ALTER TABLE public.quotation ADD COLUMN bank_upi_id_snapshot text;

--
-- Columns dropped in production
--

ALTER TABLE public.company_profile DROP COLUMN bank_account;
ALTER TABLE public.company_profile DROP COLUMN bank_branch;
ALTER TABLE public.company_profile DROP COLUMN bank_branch_code;
ALTER TABLE public.company_profile DROP COLUMN bank_ifsc;
ALTER TABLE public.company_profile DROP COLUMN bank_name;

--
-- Indexes dropped or replaced in production
--

DROP INDEX public.invoices_financial_year_invoice_number_key;
DROP INDEX public.invoices_invoice_number_fy_uidx;

--
-- Constraints
--

ALTER TABLE public.company_bank_accounts ADD CONSTRAINT company_bank_accounts_pkey PRIMARY KEY (id);
ALTER TABLE public.cd_notes ADD CONSTRAINT cd_notes_pkey PRIMARY KEY (id);
ALTER TABLE public.cd_items ADD CONSTRAINT cd_items_pkey PRIMARY KEY (id);
ALTER TABLE public.company_bank_accounts ADD CONSTRAINT company_bank_accounts_has_details CHECK (((NULLIF(btrim(COALESCE(bank_name, ''::text)), ''::text) IS NOT NULL) OR (NULLIF(btrim(COALESCE(account_number, ''::text)), ''::text) IS NOT NULL) OR (NULLIF(btrim(COALESCE(ifsc_code, ''::text)), ''::text) IS NOT NULL) OR (NULLIF(btrim(COALESCE(upi_id, ''::text)), ''::text) IS NOT NULL)));
ALTER TABLE public.user_document_action_permissions DROP CONSTRAINT user_document_action_permissions_document_kind_check;
ALTER TABLE public.user_document_action_permissions ADD CONSTRAINT user_document_action_permissions_document_kind_check CHECK ((document_kind = ANY (ARRAY['tax_invoice'::text, 'proforma'::text, 'quotation'::text, 'delivery_challan'::text, 'credit_note'::text, 'debit_note'::text])));
ALTER TABLE public.company_bank_accounts ADD CONSTRAINT company_bank_accounts_company_profile_id_fkey FOREIGN KEY (company_profile_id) REFERENCES company_profile(id) ON DELETE CASCADE;
ALTER TABLE public.cd_notes ADD CONSTRAINT cd_notes_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id);
ALTER TABLE public.cd_notes ADD CONSTRAINT cd_notes_financial_year_id_fkey FOREIGN KEY (financial_year_id) REFERENCES f_year(id);
ALTER TABLE public.cd_items ADD CONSTRAINT cd_items_note_id_fkey FOREIGN KEY (invoice_id) REFERENCES cd_notes(id);
ALTER TABLE public.cd_items ADD CONSTRAINT cd_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);
ALTER TABLE public.customers ADD CONSTRAINT customers_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES company_bank_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES company_bank_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.performa ADD CONSTRAINT performa_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES company_bank_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.quotation ADD CONSTRAINT quotation_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES company_bank_accounts(id) ON DELETE SET NULL;

--
-- Indexes
--

CREATE INDEX cd_items_invoice_id_idx ON public.cd_items USING btree (invoice_id);
CREATE INDEX cd_notes_customer_id_idx ON public.cd_notes USING btree (customer_id);
CREATE INDEX cd_notes_invoice_date_idx ON public.cd_notes USING btree (invoice_date DESC);
CREATE UNIQUE INDEX cd_notes_invoice_type_financial_year_id_lower_idx ON public.cd_notes USING btree (invoice_type, financial_year_id, lower(btrim(invoice_number))) WHERE (invoice_number IS NOT NULL);
CREATE INDEX cd_notes_status_idx ON public.cd_notes USING btree (status);
CREATE INDEX idx_company_bank_accounts_active ON public.company_bank_accounts USING btree (company_profile_id, is_active, display_order);
CREATE INDEX idx_company_bank_accounts_company ON public.company_bank_accounts USING btree (company_profile_id);
CREATE UNIQUE INDEX idx_company_bank_accounts_one_default ON public.company_bank_accounts USING btree (company_profile_id) WHERE (is_default = true);
CREATE INDEX idx_customers_bank_account ON public.customers USING btree (bank_account_id);
CREATE INDEX idx_invoices_bank_account ON public.invoices USING btree (bank_account_id);
CREATE UNIQUE INDEX invoices_type_fy_number_uidx ON public.invoices USING btree (invoice_type, financial_year_id, lower(btrim(invoice_number))) WHERE (invoice_number IS NOT NULL);
CREATE INDEX idx_performa_bank_account ON public.performa USING btree (bank_account_id);
CREATE INDEX idx_quotation_bank_account ON public.quotation USING btree (bank_account_id);

--
-- Functions
--

CREATE OR REPLACE FUNCTION public.cancel_invoice_document(_invoice_id uuid, _reason text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_invoice public.invoices%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
  INTO v_invoice
  FROM public.invoices
  WHERE id = _invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Document not found';
  END IF;

  IF v_invoice.invoice_type::text NOT IN (
    'tax_invoice',
    'credit_note',
    'debit_note'
  ) THEN
    RAISE EXCEPTION 'Unsupported document type';
  END IF;

  IF NOT public.can_perform_document_action(
    v_invoice.invoice_type::text,
    'cancel',
    auth.uid()
  ) THEN
    RAISE EXCEPTION 'You do not have permission to cancel this document';
  END IF;

  IF v_invoice.status::text = 'cancelled' THEN
    RAISE EXCEPTION 'Document is already cancelled';
  END IF;

  UPDATE public.invoices
  SET
    status = 'cancelled',
    cancelled_at = now(),
    cancelled_by = auth.uid(),
    cancellation_reason = NULLIF(btrim(_reason), ''),
    updated_at = now()
  WHERE id = _invoice_id;

  RETURN _invoice_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.duplicate_invoice_document(_invoice_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_invoice public.invoices%ROWTYPE;
  v_new_id uuid;
  v_new_number text;
  v_base_number text;
  v_suffix integer := 1;
BEGIN
  -- Require an authenticated user.
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock and retrieve the original document.
  SELECT *
  INTO v_invoice
  FROM public.invoices
  WHERE id = _invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Document not found';
  END IF;

  -- Only invoice-backed document types are supported here.
  IF v_invoice.invoice_type::text NOT IN (
    'tax_invoice',
    'credit_note',
    'debit_note'
  ) THEN
    RAISE EXCEPTION 'Unsupported document type';
  END IF;

  -- Check the specific duplicate permission.
  IF NOT public.can_perform_document_action(
    v_invoice.invoice_type::text,
    'duplicate',
    auth.uid()
  ) THEN
    RAISE EXCEPTION 'You do not have permission to duplicate this document';
  END IF;

  -- Serialize duplicate numbering within this financial year.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_invoice.financial_year_id::text, 0)
  );

  v_base_number := btrim(v_invoice.invoice_number) || '-COPY';
  v_new_number := v_base_number;

  -- Find the first available suffix.
  WHILE EXISTS (
    SELECT 1
    FROM public.invoices
    WHERE financial_year_id = v_invoice.financial_year_id
      AND lower(btrim(invoice_number)) = lower(v_new_number)
  )
  LOOP
    v_suffix := v_suffix + 1;
    v_new_number := v_base_number || '-' || v_suffix::text;
  END LOOP;

  -- Create the duplicated document.
  INSERT INTO public.invoices (
    invoice_number,
    invoice_type,
    invoice_date,
    customer_id,
    customer_name_snapshot,
    customer_gst_snapshot,
    customer_address_snapshot,
    work_order_number,
    is_igst,
    net_value,
    discount_amount,
    freight,
    packing_charges,
    other_charges,
    subtotal,
    sgst_amount,
    cgst_amount,
    igst_amount,
    round_off,
    grand_total,
    amount_paid,
    amount_in_words,
    delivery_mode,
    payment_terms,
    contact_person,
    contact_mobile,
    notes,
    status,
    created_by,
    transportation_charges,
    delivery_charges,
    po_number,
    po_date,
    reference_challan_number,
    reference_challan_date,
    reference_challan_dates,
    financial_year_id,
    is_imported,
    import_source
  )
  VALUES (
    v_new_number,
    v_invoice.invoice_type,
    CURRENT_DATE,
    v_invoice.customer_id,
    v_invoice.customer_name_snapshot,
    v_invoice.customer_gst_snapshot,
    v_invoice.customer_address_snapshot,
    v_invoice.work_order_number,
    v_invoice.is_igst,
    v_invoice.net_value,
    v_invoice.discount_amount,
    v_invoice.freight,
    v_invoice.packing_charges,
    v_invoice.other_charges,
    v_invoice.subtotal,
    v_invoice.sgst_amount,
    v_invoice.cgst_amount,
    v_invoice.igst_amount,
    v_invoice.round_off,
    v_invoice.grand_total,
    0,
    v_invoice.amount_in_words,
    v_invoice.delivery_mode,
    v_invoice.payment_terms,
    v_invoice.contact_person,
    v_invoice.contact_mobile,
    v_invoice.notes,
    'draft',
    auth.uid(),
    v_invoice.transportation_charges,
    v_invoice.delivery_charges,
    v_invoice.po_number,
    v_invoice.po_date,
    v_invoice.reference_challan_number,
    v_invoice.reference_challan_date,
    v_invoice.reference_challan_dates,
    v_invoice.financial_year_id,
    false,
    NULL
  )
  RETURNING id INTO v_new_id;

  -- Copy line items into the new document.
  INSERT INTO public.invoice_items (
    invoice_id,
    sr_no,
    product_id,
    hsn_code,
    description,
    quantity,
    uom,
    unit_rate,
    discount_pct,
    discount_amount,
    tax_pct,
    tax_amount,
    total_amount,
    rejected_quantity,
    accepted_quantity,
    serial_batch_number
  )
  SELECT
    v_new_id,
    sr_no,
    product_id,
    hsn_code,
    description,
    quantity,
    uom,
    unit_rate,
    discount_pct,
    discount_amount,
    tax_pct,
    tax_amount,
    total_amount,
    0,
    NULL,
    serial_batch_number
  FROM public.invoice_items
  WHERE invoice_id = _invoice_id
  ORDER BY sr_no;

  RETURN v_new_id;
END;
$function$;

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


--
-- Row level security
--

ALTER TABLE public.cd_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cd_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_bank_accounts ENABLE ROW LEVEL SECURITY;

--
-- Policies
--

CREATE POLICY "cd items delete" ON public.cd_items AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM cd_notes n
  WHERE ((n.id = cd_items.invoice_id) AND can_edit_panel('credit-debit-notes'::text)))));
CREATE POLICY "cd items insert" ON public.cd_items AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM cd_notes n
  WHERE ((n.id = cd_items.invoice_id) AND (can_edit_panel('credit-debit-notes'::text) OR can_perform_document_action((n.invoice_type)::text, 'create'::text))))));
CREATE POLICY "cd items read" ON public.cd_items AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "cd items update" ON public.cd_items AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM cd_notes n
  WHERE ((n.id = cd_items.invoice_id) AND can_edit_panel('credit-debit-notes'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM cd_notes n
  WHERE ((n.id = cd_items.invoice_id) AND can_edit_panel('credit-debit-notes'::text)))));
CREATE POLICY "cd notes delete" ON public.cd_notes AS PERMISSIVE FOR DELETE TO authenticated USING (is_admin());
CREATE POLICY "cd notes insert" ON public.cd_notes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (can_perform_document_action((invoice_type)::text, 'create'::text));
CREATE POLICY "cd notes read" ON public.cd_notes AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "cd notes update" ON public.cd_notes AS PERMISSIVE FOR UPDATE TO authenticated USING (can_edit_panel('credit-debit-notes'::text)) WITH CHECK (can_edit_panel('credit-debit-notes'::text));
CREATE POLICY "company bank accounts admin write" ON public.company_bank_accounts AS PERMISSIVE FOR ALL TO authenticated USING ((has_role(auth.uid(), 'super_admin'::app_role) OR has_role(auth.uid(), 'admin'::app_role))) WITH CHECK ((has_role(auth.uid(), 'super_admin'::app_role) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "company bank accounts readable" ON public.company_bank_accounts AS PERMISSIVE FOR SELECT TO authenticated USING (true);
DROP POLICY "invoice items delete" ON public.invoice_items;
CREATE POLICY "invoice items delete" ON public.invoice_items AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM invoices i
  WHERE ((i.id = invoice_items.invoice_id) AND ((((i.invoice_type)::text <> ALL (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('invoices'::text)) OR (((i.invoice_type)::text = ANY (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('credit-debit-notes'::text)))))));
DROP POLICY "invoice items insert" ON public.invoice_items;
CREATE POLICY "invoice items insert" ON public.invoice_items AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM invoices i
  WHERE ((i.id = invoice_items.invoice_id) AND ((((i.invoice_type)::text <> ALL (ARRAY['credit_note'::text, 'debit_note'::text])) AND (can_edit_panel('invoices'::text) OR can_perform_document_action('tax_invoice'::text, 'create'::text))) OR (((i.invoice_type)::text = ANY (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_perform_document_action((i.invoice_type)::text, 'create'::text)))))));
DROP POLICY "invoice items update" ON public.invoice_items;
CREATE POLICY "invoice items update" ON public.invoice_items AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM invoices i
  WHERE ((i.id = invoice_items.invoice_id) AND ((((i.invoice_type)::text <> ALL (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('invoices'::text)) OR (((i.invoice_type)::text = ANY (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('credit-debit-notes'::text))))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM invoices i
  WHERE ((i.id = invoice_items.invoice_id) AND ((((i.invoice_type)::text <> ALL (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('invoices'::text)) OR (((i.invoice_type)::text = ANY (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('credit-debit-notes'::text)))))));
DROP POLICY "invoices update" ON public.invoices;
CREATE POLICY "invoices update" ON public.invoices AS PERMISSIVE FOR UPDATE TO authenticated USING (((((invoice_type)::text <> ALL (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('invoices'::text)) OR (((invoice_type)::text = ANY (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('credit-debit-notes'::text)))) WITH CHECK (((((invoice_type)::text <> ALL (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('invoices'::text)) OR (((invoice_type)::text = ANY (ARRAY['credit_note'::text, 'debit_note'::text])) AND can_edit_panel('credit-debit-notes'::text))));
DROP POLICY "invoices write" ON public.invoices;
CREATE POLICY "invoices write" ON public.invoices AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (can_perform_document_action((invoice_type)::text, 'create'::text));

--
-- Triggers
--

CREATE TRIGGER company_bank_accounts_updated BEFORE UPDATE ON public.company_bank_accounts FOR EACH ROW EXECUTE FUNCTION tg_set_updated_at();
