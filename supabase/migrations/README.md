# Database migrations

Each client has their own Supabase project. Migrations are applied **by hand** by pasting
each file into that client's Supabase SQL Editor, in filename order.

## New client

1. `20261212000000_baseline.sql`: the full schema.
2. `../seed.sql`: default settings (current financial year, invoice charge fields).
3. Every migration dated after the baseline, in order.
4. Sign up in the app. The first account becomes `super_admin`. Then fill in Settings → Company Profile.

## Test project

The test project is migrated with the Supabase CLI, not by hand: `bun run test-env push`
(see `docs/testing-environment.md`). Push a new migration there first, then run it on each client.

## Existing client

Skip the baseline. Run only the migrations newer than the last one applied to that client.

## Writing a migration

- File name: `YYYYMMDDHHMMSS_short_description.sql`.
- Plain SQL only: no psql meta-commands (`\i`, `\set`, …). It must run in the SQL Editor.
- Make it safe to re-run: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`,
  `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS` / `DROP TRIGGER IF EXISTS` before `CREATE`.
- Schema-qualify everything (`public.invoices`).
- After applying, regenerate `src/integrations/supabase/types.ts` if the schema shape changed.

## Applied per client

Tick a migration once it has run successfully in that client's SQL Editor.

| Migration | abjad-erp-live | aditya-erp-live |
|---|---|---|
| 20261212000000_baseline | n/a (existing) | n/a (existing) |
| 20261213000100_sync_schema | ✔ | ✔ |
| 20261213000200_fix_credit_debit_notes | ✔ | ✔ |
| 20261213000300_invoice_policies_tax_invoice_only | ✔ | ✔ |
| 20261214000100_company_branding | ✔ | ✔ |
| 20261215000100_new_products_no_stock | ✔ | ✔ |
| 20261216000100_realtime_publication | ✔ | ✔ |
| 20261217000100_atomic_document_numbering | ✔ | ✔ |
