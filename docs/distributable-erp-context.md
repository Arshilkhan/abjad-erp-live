# Making the ERP distributable: working context

The goal, decisions and progress so far, written so a new session can pick up
the work. Last updated 2026-12-12.

## Goal

One codebase, deployed once per client. Each client has its own Supabase
project and its own Vercel deployment. No client-specific values live in the
code; everything a client needs to change is in Settings or in environment
variables.

The plan comes from the document "Making the Abjad ERP Distributable: What to
Change". It has six steps:

| # | Step | Status |
|---|---|---|
| 0 | Testing environment: separate Supabase project, emails kept back | Code done on `chore/test-environment`; owner to create the project (`docs/testing-environment.md`) |
| 1 | Baseline migration, seed script, `.env.example` | Done (`9e6c9b8`) |
| 1b | Bring both client databases in sync; fix credit/debit-note bugs | Done (`9e6c9b8`), migrations not yet run on clients |
| 2 | Branding from the company profile instead of hardcoded "Abjad" | Done (`cdd1718`), migration not yet run on every client |
| 3 | Atomic document numbering | **Next** |
| 4 | Currency/locale formatting, default state, financial-year start | Not started |
| 5 | Module toggles | Not started |
| 6 | First-run setup wizard | Not started |

## Clients

| Client | Notes |
|---|---|
| **abjad-erp-live** | The owner's own business. The oldest database and the reference for the schema. |
| **aditya-erp-live** | A second client, created more recently. It was missing objects; `20261213000100_sync_schema.sql` brings it in line. |

## Environments

- `bun run dev` uses `.env.test.local` (test Supabase project, `VITE_APP_ENV=test`).
  `bun run dev:prod` uses `.env.prod.local`. `.env`/`.env.local` must not
  hold Supabase keys; `vite.config.ts` refuses to start if they do.
- In test, emails are not sent: `EMAIL_MODE=outbox` saves them in `.outbox/`
  (`src/server/email/delivery.server.ts`).
- `bun run test-env push|status|reset|deploy-auth-email` runs the Supabase CLI
  against the test project only (`scripts/test-env.mjs`).
- Full setup: `docs/testing-environment.md`.

## Rules for database changes

- Every database change is a migration file in `supabase/migrations/`. Push it
  to the test project first (`bun run test-env push`); then the owner pastes it
  into **each client's Supabase SQL Editor** by hand.
- Migrations must be plain SQL (no psql commands), wrapped in
  `BEGIN; … COMMIT;`, and safe to run twice. That means `IF NOT EXISTS`,
  `CREATE OR REPLACE`, `DROP … IF EXISTS` before `CREATE`, and constraints
  guarded by `pg_constraint` lookups.
- The baseline (`20261212000000_baseline.sql`) is for **brand-new clients
  only**. Existing clients skip it.
- `supabase/migrations/README.md` holds the setup steps for a new client and
  an "Applied per client" checklist. Add a row for every new migration.
- After changing the schema, update `src/integrations/supabase/types.ts` by
  hand (no generator access) or regenerate it.

## Decisions already made

- **Document number prefixes are intentional.** `pf-`, `qt-`, `dc-`, `CN-`,
  `DN-` and the empty tax-invoice prefix stay as they are. Step 3 only makes
  numbering safe when two people save at the same time.
- **The sidebar keeps "ABJAD ERP"** as the product name. Everything else that
  named the company is now dynamic.
- **`.env.example` is in `.gitignore`** because the repository is private.
  The file exists locally.
- **The financial year starting in April is hardcoded** in
  `set_invoice_financial_year()`,
  `src/lib/financial-year/financial-year-utils.ts:16` and
  `src/routes/_authenticated/reports.tsx:35`. That is correct for Indian
  clients. Whether to add an `fy_start_month` setting is undecided; it is
  part of step 4.

## Migrations and where they have run

| Migration | What it does | abjad | aditya |
|---|---|---|---|
| `20261212000000_baseline` | Full schema for new clients | n/a | n/a |
| `20261213000100_sync_schema` | Catches aditya up: new-user trigger, bank columns on documents, moves bank details from `company_profile` into `company_bank_accounts`, credit/debit-note permissions, fixes the challan-numbering regex in `save_sales_document`. Changes nothing on abjad. | ☐ | ☐ |
| `20261213000200_fix_credit_debit_notes` | Triggers on `cd_notes`/`cd_items` (financial year, totals, `updated_at`); `cancel_invoice_document` and `duplicate_invoice_document` now also find notes in `cd_notes` | ☐ | ☐ |
| `20261213000300_invoice_policies_tax_invoice_only` | Invoice policies cover tax invoices only. Refuses to run if any credit/debit notes are still stored in `invoices`. | ☐ | ☐ |
| `20261214000100_company_branding` | `company_branding` table (logo, signature, stamp, print toggles) and `get_public_branding()` | probably ✔ (the `.env.local` project already returns it) | ☐ |
| `20261215000100_new_products_no_stock` | `save_sales_document` no longer gives a product created from a line item the line's quantity as stock (the browser path in `resolve-document-data.ts` changed too) | ☐ | ☐ |
| `20261216000100_realtime_publication` | Adds the business tables to the `supabase_realtime` publication (not `company_branding`, `google_drive_credentials`, `rate_limits`) for live updates | ☐ | ☐ |

Check the README checklist for the owner's ticks; this table may be out of date.

## Step 2 (branding): how it works

- **Storage.** The `company_branding` table has one row per company profile.
  Images are stored as `data:image/png|jpeg;base64,…` strings, at most about
  1 MB each. There is no storage bucket. Everyone signed in can read the row;
  only admins can write it.
- **Public data.** `get_public_branding(include_logo boolean)` is a
  security-definer function anyone can call. It returns the company name,
  email, website, address and (optionally) the logo, and never the signature
  or stamp. Signed-out pages use it.
- **Code:**

  | File | Role |
  |---|---|
  | `src/lib/branding.ts` | `fetchCompanyWithBranding()` (company row plus `branding: {logo, signature, stamp}`, with signature and stamp left out when their toggle is off), `publicBrandingQuery`, `pageTitle(matches, "Page")` for route titles |
  | `src/routes/__root.tsx` | Loads the public branding; sets the default title and meta tags |
  | `src/routes/api/public/favicon.ts` | Serves the logo as the tab icon |
  | `src/features/settings/company-profile/components/branding-section.tsx` | The Settings card, with `use-company-branding.ts` and `prepare-brand-image.ts` (resizes uploads to at most 800px) |
  | `src/server/pdf/brand-images.server.ts` | `embedBranding()` and `drawStampAndSignature()`. The stamp is centred on the signatory box at about 1.7× its height, overlapping the text; the signature goes on top. It is drawn last on the page. |
  | `src/components/invoices/printable-branding.tsx` | The same layout for the on-screen invoice and challan |
  | `src/server/email/sender.server.ts` | The email "From" header: the company name plus `RESEND_FROM_ADDRESS` (required, no default) |
  | `supabase/functions/send-auth-email/index.ts` | Reads the company name from `get_public_branding`. Needs the `RESEND_FROM_ADDRESS` secret. |
  | `src/lib/legacy-storage-keys.ts` | Moves browser settings saved under `abjad-*` keys to `erp-*` once |

- **Not branded:** the purchase order PDF (`po-pdf-build.server.ts`) has no
  logo, signature or stamp. Adding them is a possible follow-up.
- **Unused column:** the old `company_profile.logo_url` column is not used
  anywhere.

## Step 3 (next): atomic numbering

Current behaviour:

- **Most document types** get their number in the browser:
  `src/features/documents/forms/shared/save-document.ts:125-149` reads the
  highest number, adds 1, and retries up to 25 times when it collides with a
  unique index.
- **Challans** are numbered on the server inside `save_sales_document`. That
  function has the prefixes hardcoded.
- **Prefixes and tables** are set in
  `src/features/documents/api/sales-documents.ts`:

  | Document | Table |
  |---|---|
  | Tax invoice | `invoices` |
  | Proforma | `performa` |
  | Quotation | `quotation` |
  | Challan | `challan` |
  | Credit/debit note | `cd_notes` |

- **Unique index:** invoice numbers are unique per type and financial year
  (`invoices_type_fy_number_uidx`).

The aim is server-side numbering, using a counter table or advisory locks,
with the same visible formats, shipped as a migration plus app changes.

## Document sections (UI)

- Every section (invoices, proformas, quotations, challans, credit/debit
  notes) is described once in `src/features/documents/document-sections.ts`
  and uses the same list page (`tables/document-folder-view.tsx`), folder page
  (`document-folder-page.tsx`), toolbar and table (`tables/document-table.tsx`).
- Back buttons on the document form and document page go to the type's
  section (`panelPath`), not to the browser's previous page.

## Live updates

- `src/features/realtime/realtime-sync.tsx` (mounted in `__root.tsx`)
  subscribes to Supabase Realtime row changes while signed in and invalidates
  every React Query query (batched, 300 ms quiet / 1.5 s max), so on-screen data
  refreshes without a reload, including other users' changes. It also refreshes
  everything after a reconnect, and the user's access after permission changes.
- Needs migration `20261216000100_realtime_publication`. A new table needs
  adding to that publication (in a new migration) to trigger live updates.

## Step 4 notes (for later)

- **Currency formatting:** `formatINR` and `formatCompactINR` in
  `src/lib/format.ts` are used in about 48 files; they should become a
  general `formatMoney()`.
- **Default state:** new customers default to Maharashtra in
  `src/features/customers/constants.ts:14-16`.
- **Financial-year start month:** see "Decisions already made".

## Testing tools

- **Local Postgres:** a throwaway Postgres 18 from the npm package
  `@embedded-postgres/windows-x64` on port 54329.
- **Scripts:** these were kept in the session scratchpad, which is temporary
  and may be gone. Recreate them if needed:

  | Script | What it does |
  |---|---|
  | `test-baseline.mjs` | Creates a database with stand-ins for the Supabase roles, `auth.users`, `auth.uid()` and storage, applies every migration in order, runs the seed, and checks which role each new signup gets |
  | `check-cd.mjs`, `check-branding.mjs` | Functional checks |
  | `export-catalog.sql` | Read-only catalog export, run in a client's SQL Editor to compare schemas. The owner saved exports as `supabase/.temp/live-catalogue.csv` (abjad) and `supabase/.temp/aditya-live-catalogue.csv`; that folder is gitignored. |

- **PDF check:** render PDFs with `npx tsx --tsconfig tsconfig.json <script>`.
  The script must sit inside the project so the `@/` imports resolve.
- **Before committing:** run `npx tsc --noEmit`, `npx eslint <files>` (many
  errors in untouched files were already there) and `npx vite build`.
- **Watch out:** a dev server may be running and rewrite
  `src/routeTree.gen.ts`, which breaks `git stash pop`. Avoid stashing.

## Branches

| Branch | Contents |
|---|---|
| `chore/distributable-db-baseline` | Steps 1 and 1b (`9e6c9b8`) |
| `feat/dynamic-branding` | Step 2 (`cdd1718`), branched from the branch above |
| `chore/test-environment` | Testing environment, branched from the branch above |

None of these branches is pushed or merged.

## Open actions for the owner

1. Run the pending migrations on each client, in filename order, and tick the
   README checklist.
2. Set `RESEND_FROM_ADDRESS`:
   - in Vercel, for each client;
   - as a Supabase edge-function secret;
   - then redeploy `send-auth-email`.
3. Upload the logo, and the signature and stamp if wanted (transparent PNGs),
   in Settings for each client.
4. On aditya, after `0100`: check that the bank account appears in Settings,
   and raise the role of any user who was given `viewer` by the backfill.
5. Decide whether the financial-year start month needs to be configurable
   (step 4).
6. Create the test Supabase project and fill in `.env.test.local`
   (`docs/testing-environment.md`, "One-time setup").
