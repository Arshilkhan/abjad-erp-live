-- Default settings for a NEW client database. Run once, after the baseline migration.
-- Safe to re-run: every insert skips rows that already exist.
--
-- Not seeded on purpose:
--   * Admin user: the first person to sign up becomes super_admin (public.handle_new_user).
--   * company_profile: filled in from Settings → Company Profile on first login.

-- Invoice charge fields (same defaults as production; all start disabled).
INSERT INTO public.invoice_configuration
  (feature_key, label, enabled, is_visible, is_mandatory, is_editable, is_read_only, sort_order)
VALUES
  ('transportation_charges', 'Transportation Charges', false, true, false, true, false, 10),
  ('delivery_charges',       'Delivery Charges',       false, true, false, true, false, 20),
  ('freight_charges',        'Freight',                false, true, false, true, false, 30),
  ('packing_charges',        'Packing & Forwarding',   false, true, false, true, false, 40)
ON CONFLICT (feature_key) DO NOTHING;

-- Current financial year (April–March), labelled like public.set_invoice_financial_year() does.
INSERT INTO public.f_year (year_label, start_date, end_date, is_active)
SELECT fy || '-' || (fy + 1), make_date(fy, 4, 1), make_date(fy + 1, 3, 31), false
FROM (
  SELECT (EXTRACT(YEAR FROM CURRENT_DATE)::int
          - CASE WHEN EXTRACT(MONTH FROM CURRENT_DATE) < 4 THEN 1 ELSE 0 END) AS fy
) AS current_fy
ON CONFLICT (year_label) DO NOTHING;
