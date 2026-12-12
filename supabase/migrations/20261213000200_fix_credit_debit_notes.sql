-- =====================================================================
-- Credit/debit notes (cd_notes / cd_items): bring them in line with the other sales documents.
--
--   1. Triggers that proformas/quotations already have: updated_at, financial year from the
--      note date, per-line amounts, and document totals recalculated from the lines.
--   2. cancel_invoice_document / duplicate_invoice_document now find credit/debit notes in
--      cd_notes. Before this, cancelling or duplicating a note failed with "Document not found".
--      Duplicating a tax invoice now also keeps its bank account.
--
-- Safe to run on any client and safe to re-run.
-- =====================================================================

BEGIN;

-- 1. Triggers ----------------------------------------------------------------

DROP TRIGGER IF EXISTS cd_notes_updated ON public.cd_notes;
CREATE TRIGGER cd_notes_updated
  BEFORE UPDATE ON public.cd_notes
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

DROP TRIGGER IF EXISTS trg_set_cd_note_financial_year ON public.cd_notes;
CREATE TRIGGER trg_set_cd_note_financial_year
  BEFORE INSERT OR UPDATE OF invoice_date ON public.cd_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_invoice_financial_year();

DROP TRIGGER IF EXISTS cd_items_item_amounts ON public.cd_items;
CREATE TRIGGER cd_items_item_amounts
  BEFORE INSERT OR UPDATE ON public.cd_items
  FOR EACH ROW EXECUTE FUNCTION public.tg_invoice_item_amounts();

DROP TRIGGER IF EXISTS cd_items_recalc ON public.cd_items;
CREATE TRIGGER cd_items_recalc
  AFTER INSERT OR UPDATE OR DELETE ON public.cd_items
  FOR EACH ROW EXECUTE FUNCTION public.recalc_sales_document_totals('cd_notes');

-- 2a. Cancel ------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cancel_invoice_document(_invoice_id uuid, _reason text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_table text;
  v_type text;
  v_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Tax invoices live in invoices; credit/debit notes live in cd_notes.
  SELECT 'invoices', invoice_type::text, status::text
  INTO v_table, v_type, v_status
  FROM public.invoices
  WHERE id = _invoice_id
  FOR UPDATE;

  IF v_table IS NULL THEN
    SELECT 'cd_notes', invoice_type::text, status::text
    INTO v_table, v_type, v_status
    FROM public.cd_notes
    WHERE id = _invoice_id
    FOR UPDATE;
  END IF;

  IF v_table IS NULL THEN
    RAISE EXCEPTION 'Document not found';
  END IF;

  IF v_type NOT IN ('tax_invoice', 'credit_note', 'debit_note') THEN
    RAISE EXCEPTION 'Unsupported document type';
  END IF;

  IF NOT public.can_perform_document_action(v_type, 'cancel', auth.uid()) THEN
    RAISE EXCEPTION 'You do not have permission to cancel this document';
  END IF;

  IF v_status = 'cancelled' THEN
    RAISE EXCEPTION 'Document is already cancelled';
  END IF;

  EXECUTE format(
    'UPDATE public.%I
        SET status = ''cancelled'',
            cancelled_at = now(),
            cancelled_by = auth.uid(),
            cancellation_reason = NULLIF(btrim($1), ''''),
            updated_at = now()
      WHERE id = $2',
    v_table
  ) USING _reason, _invoice_id;

  RETURN _invoice_id;
END;
$function$;

-- 2b. Duplicate ---------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.duplicate_invoice_document(_invoice_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_invoice public.invoices%ROWTYPE;
  v_note public.cd_notes%ROWTYPE;
  v_is_note boolean := false;
  v_type text;
  v_number text;
  v_new_id uuid;
  v_new_number text;
  v_base_number text;
  v_suffix integer := 1;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Tax invoices live in invoices; credit/debit notes live in cd_notes.
  SELECT * INTO v_invoice FROM public.invoices WHERE id = _invoice_id FOR UPDATE;

  IF FOUND THEN
    v_type := v_invoice.invoice_type::text;
    v_number := v_invoice.invoice_number;
  ELSE
    SELECT * INTO v_note FROM public.cd_notes WHERE id = _invoice_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Document not found';
    END IF;
    v_is_note := true;
    v_type := v_note.invoice_type::text;
    v_number := v_note.invoice_number;
  END IF;

  IF v_type NOT IN ('tax_invoice', 'credit_note', 'debit_note') THEN
    RAISE EXCEPTION 'Unsupported document type';
  END IF;

  IF NOT public.can_perform_document_action(v_type, 'duplicate', auth.uid()) THEN
    RAISE EXCEPTION 'You do not have permission to duplicate this document';
  END IF;

  -- Serialize "-COPY" numbering per table.
  PERFORM pg_advisory_xact_lock(hashtext('duplicate:' || CASE WHEN v_is_note THEN 'cd_notes' ELSE 'invoices' END));

  -- The copy is dated today and may fall in a different financial year than the original,
  -- so the "-COPY" number is kept unique across all years.
  v_base_number := btrim(v_number) || '-COPY';
  v_new_number := v_base_number;

  LOOP
    EXIT WHEN NOT (
      (NOT v_is_note AND EXISTS (
        SELECT 1 FROM public.invoices WHERE lower(btrim(invoice_number)) = lower(v_new_number)))
      OR
      (v_is_note AND EXISTS (
        SELECT 1 FROM public.cd_notes WHERE lower(btrim(invoice_number)) = lower(v_new_number)))
    );
    v_suffix := v_suffix + 1;
    v_new_number := v_base_number || '-' || v_suffix::text;
  END LOOP;

  IF NOT v_is_note THEN
    INSERT INTO public.invoices (
      invoice_number, invoice_type, invoice_date,
      customer_id, customer_name_snapshot, customer_gst_snapshot, customer_address_snapshot,
      work_order_number, is_igst, net_value, discount_amount, freight, packing_charges,
      other_charges, subtotal, sgst_amount, cgst_amount, igst_amount, round_off, grand_total,
      amount_paid, amount_in_words, delivery_mode, payment_terms, contact_person, contact_mobile,
      notes, status, created_by, transportation_charges, delivery_charges, po_number, po_date,
      reference_challan_number, reference_challan_date, reference_challan_dates,
      financial_year_id, is_imported, import_source,
      bank_account_id, bank_name_snapshot, bank_account_holder_snapshot,
      bank_account_number_snapshot, bank_ifsc_snapshot, bank_branch_snapshot,
      bank_branch_code_snapshot, bank_upi_id_snapshot
    )
    VALUES (
      v_new_number, v_invoice.invoice_type, CURRENT_DATE,
      v_invoice.customer_id, v_invoice.customer_name_snapshot, v_invoice.customer_gst_snapshot,
      v_invoice.customer_address_snapshot,
      v_invoice.work_order_number, v_invoice.is_igst, v_invoice.net_value, v_invoice.discount_amount,
      v_invoice.freight, v_invoice.packing_charges,
      v_invoice.other_charges, v_invoice.subtotal, v_invoice.sgst_amount, v_invoice.cgst_amount,
      v_invoice.igst_amount, v_invoice.round_off, v_invoice.grand_total,
      0, v_invoice.amount_in_words, v_invoice.delivery_mode, v_invoice.payment_terms,
      v_invoice.contact_person, v_invoice.contact_mobile,
      v_invoice.notes, 'draft', auth.uid(), v_invoice.transportation_charges,
      v_invoice.delivery_charges, v_invoice.po_number, v_invoice.po_date,
      v_invoice.reference_challan_number, v_invoice.reference_challan_date,
      v_invoice.reference_challan_dates,
      v_invoice.financial_year_id, false, NULL,
      v_invoice.bank_account_id, v_invoice.bank_name_snapshot, v_invoice.bank_account_holder_snapshot,
      v_invoice.bank_account_number_snapshot, v_invoice.bank_ifsc_snapshot, v_invoice.bank_branch_snapshot,
      v_invoice.bank_branch_code_snapshot, v_invoice.bank_upi_id_snapshot
    )
    RETURNING id INTO v_new_id;

    INSERT INTO public.invoice_items (
      invoice_id, sr_no, product_id, hsn_code, description, quantity, uom, unit_rate,
      discount_pct, discount_amount, tax_pct, tax_amount, total_amount,
      rejected_quantity, accepted_quantity, serial_batch_number
    )
    SELECT
      v_new_id, sr_no, product_id, hsn_code, description, quantity, uom, unit_rate,
      discount_pct, discount_amount, tax_pct, tax_amount, total_amount,
      0, NULL, serial_batch_number
    FROM public.invoice_items
    WHERE invoice_id = _invoice_id
    ORDER BY sr_no;
  ELSE
    INSERT INTO public.cd_notes (
      invoice_number, invoice_type, invoice_date,
      customer_id, customer_name_snapshot, customer_gst_snapshot, customer_address_snapshot,
      work_order_number, is_igst, net_value, discount_amount, freight, packing_charges,
      other_charges, subtotal, sgst_amount, cgst_amount, igst_amount, round_off, grand_total,
      amount_paid, amount_in_words, delivery_mode, payment_terms, contact_person, contact_mobile,
      notes, status, created_by, transportation_charges, delivery_charges, po_number, po_date,
      reference_challan_number, reference_challan_date, reference_challan_dates,
      financial_year_id, is_imported, import_source
    )
    VALUES (
      v_new_number, v_note.invoice_type, CURRENT_DATE,
      v_note.customer_id, v_note.customer_name_snapshot, v_note.customer_gst_snapshot,
      v_note.customer_address_snapshot,
      v_note.work_order_number, v_note.is_igst, v_note.net_value, v_note.discount_amount,
      v_note.freight, v_note.packing_charges,
      v_note.other_charges, v_note.subtotal, v_note.sgst_amount, v_note.cgst_amount,
      v_note.igst_amount, v_note.round_off, v_note.grand_total,
      0, v_note.amount_in_words, v_note.delivery_mode, v_note.payment_terms,
      v_note.contact_person, v_note.contact_mobile,
      v_note.notes, 'draft', auth.uid(), v_note.transportation_charges,
      v_note.delivery_charges, v_note.po_number, v_note.po_date,
      v_note.reference_challan_number, v_note.reference_challan_date,
      v_note.reference_challan_dates,
      v_note.financial_year_id, false, NULL
    )
    RETURNING id INTO v_new_id;

    INSERT INTO public.cd_items (
      invoice_id, sr_no, product_id, hsn_code, description, quantity, uom, unit_rate,
      discount_pct, discount_amount, tax_pct, tax_amount, total_amount,
      rejected_quantity, accepted_quantity, serial_batch_number
    )
    SELECT
      v_new_id, sr_no, product_id, hsn_code, description, quantity, uom, unit_rate,
      discount_pct, discount_amount, tax_pct, tax_amount, total_amount,
      0, NULL, serial_batch_number
    FROM public.cd_items
    WHERE invoice_id = _invoice_id
    ORDER BY sr_no;
  END IF;

  RETURN v_new_id;
END;
$function$;

COMMIT;
