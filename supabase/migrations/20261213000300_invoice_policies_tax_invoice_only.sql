-- =====================================================================
-- Credit/debit notes live in cd_notes / cd_items. Remove the leftover credit/debit-note
-- branches from the invoices / invoice_items policies so they cover tax invoices only
-- (these are the definitions aditya-erp-live already uses).
--
-- Refuses to run (and changes nothing) if any credit/debit note is still stored in invoices.
-- Safe to re-run.
-- =====================================================================

BEGIN;

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.invoices WHERE invoice_type::text IN ('credit_note', 'debit_note');
  IF n > 0 THEN
    RAISE EXCEPTION '% credit/debit note(s) are still stored in public.invoices. Move them to public.cd_notes before running this migration.', n;
  END IF;
END $$;

DROP POLICY IF EXISTS "invoices update" ON public.invoices;
CREATE POLICY "invoices update" ON public.invoices AS PERMISSIVE FOR UPDATE TO authenticated USING (can_edit_panel('invoices'::text)) WITH CHECK (can_edit_panel('invoices'::text));

DROP POLICY IF EXISTS "invoices write" ON public.invoices;
CREATE POLICY "invoices write" ON public.invoices AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (can_perform_document_action('tax_invoice'::text, 'create'::text));

DROP POLICY IF EXISTS "invoice items insert" ON public.invoice_items;
CREATE POLICY "invoice items insert" ON public.invoice_items AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((can_edit_panel('invoices'::text) OR can_perform_document_action('tax_invoice'::text, 'create'::text)));

DROP POLICY IF EXISTS "invoice items update" ON public.invoice_items;
CREATE POLICY "invoice items update" ON public.invoice_items AS PERMISSIVE FOR UPDATE TO authenticated USING (can_edit_panel('invoices'::text)) WITH CHECK (can_edit_panel('invoices'::text));

DROP POLICY IF EXISTS "invoice items delete" ON public.invoice_items;
CREATE POLICY "invoice items delete" ON public.invoice_items AS PERMISSIVE FOR DELETE TO authenticated USING (can_edit_panel('invoices'::text));

COMMIT;
