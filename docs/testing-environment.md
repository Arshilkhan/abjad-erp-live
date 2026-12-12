# Testing environment

A separate Supabase project and sandboxed services for development and
testing, so that nothing you do locally touches production data or emails a
real customer.

## How it fits together

| Service | Production | Test |
|---|---|---|
| Database, auth, storage | The client's Supabase project | A separate Supabase project (e.g. `erp-test`) |
| Invoice and PO emails | Resend, sent to the customer | **Not sent.** Saved in `.outbox/` (`EMAIL_MODE=outbox`), or sent only to you (`EMAIL_MODE=redirect`) |
| Auth emails (signup, reset) | `send-auth-email` function and Resend | Supabase's built-in mailer, or the same function deployed to the test project |
| Google Drive backups | The client's OAuth app and Google account | A separate OAuth client, connected to a test Google account |
| AI PDF import | Gemini, Groq, OpenRouter keys | Separate keys if you want separate quotas; these calls change nothing |
| Daily backup cron | Vercel production deployment only | Not run (Vercel runs crons on production only) |

### Environment files (all gitignored)

| File | Used by | Contents |
|---|---|---|
| `.env.test.local` | `bun run dev`, `bun run test-env …` | Test project and sandbox settings. `VITE_APP_ENV=test` |
| `.env.prod.local` | `bun run dev:prod` | Production values (formerly `.env.local`) |

`.env` and `.env.local` must not hold Supabase settings: Vite loads them in
every mode, so production keys there would leak into test runs. The dev server
refuses to start if they do, and also if `.env.test.local` contains the
production Supabase URL or service-role key.

When `VITE_APP_ENV=test`, every page shows an amber **TEST ENVIRONMENT** badge.

## One-time setup

### 1. Create the test Supabase project

1. In the Supabase dashboard, create a new project, for example `erp-test`.
   The free plan allows two active projects per organisation; if both are in
   use, create the project in a new organisation.
2. Fill in `.env.test.local` from **Project Settings → API**: `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, the same two with a `VITE_` prefix, and
   `SUPABASE_SERVICE_ROLE_KEY`.
3. From **Connect → Session pooler**, copy the connection string (with the
   database password filled in) into `TEST_DATABASE_URL`.
4. Build the schema:

   ```sh
   bun run test-env push      # baseline, every migration, then seed.sql
   bun run test-env status    # check: every migration listed as applied
   ```

   Unlike the client databases, the test database is migrated by the Supabase
   CLI. It records what has run, so `push` only applies new files.
5. In **Authentication → URL Configuration**, set the Site URL to
   `http://localhost:8080` and add `http://localhost:8080/**` to the redirect
   URLs.
6. Optional: in **Authentication → Sign In / Providers → Email**, turn off
   "Confirm email" so that test accounts work without opening an email.

### 2. First run

```sh
bun run dev
```

Sign up. The first account becomes `super_admin`. Fill in Settings → Company
Profile with test details, and add test customers. Use addresses you own, or
`@example.com`.

### 3. Email (optional)

The default `EMAIL_MODE=outbox` needs nothing. Each email "sent" from the app
is saved in `.outbox/<time>-<subject>/` as `message.html`, `message.txt`,
`details.json` and the attachments (for example the invoice PDF).

To check real delivery, use `EMAIL_MODE=redirect`:

1. Create a free Resend account (separate from production) and an API key.
2. Set `RESEND_API_KEY`, `RESEND_FROM_ADDRESS=onboarding@resend.dev`, and
   `EMAIL_REDIRECT_TO` to the address you signed up to Resend with. Without a
   verified domain, Resend only delivers to that address.

Every email then goes to `EMAIL_REDIRECT_TO`, with the intended recipient in
the subject line: `[TEST → customer@x.com] …`.

**Auth emails:** with no Send Email hook configured, the test project uses
Supabase's built-in mailer. It is rate-limited and only delivers to members of
your Supabase organisation, which is enough for testing. To test the branded
templates instead:

```sh
bun run test-env deploy-auth-email     # needs SUPABASE_ACCESS_TOKEN in .env.test.local
```

Then set the function's secrets (`RESEND_API_KEY`, `RESEND_FROM_ADDRESS`,
`SEND_EMAIL_HOOK_SECRET`) under the test project's **Edge Functions →
Secrets**, and enable the hook in **Authentication → Hooks**.

### 4. Google Drive backups (optional)

1. In Google Cloud Console, create an OAuth client ("Web application") in a
   project separate from production, with the redirect URI
   `http://localhost:8080/api/google-drive/callback`.
2. Leave the consent screen in **Testing** and add a test Google account as a
   test user.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.test.local`.
4. In the app, connect Drive while signed in as that test account. The Drive
   tokens are stored in the test database, so production's Drive connection is
   never involved.

### 5. Vercel preview deployments (optional)

To make every preview deployment use the test environment, in Vercel →
Project → Settings → Environment Variables, add these variables with **only
"Preview"** ticked:

- the five Supabase values of the test project;
- `VITE_APP_ENV=test`;
- `EMAIL_MODE=outbox`. On Vercel the outbox only writes to the function log,
  because the file system is read-only.

Leave the production values scoped to **Production** only. Also add the
preview domain (`https://*.vercel.app/**`) to the test project's redirect
URLs.

## Day to day

| Task | Command |
|---|---|
| Run the app against the test project | `bun run dev` |
| Run the app against production (with care) | `bun run dev:prod` |
| Apply new migrations to the test database | `bun run test-env push` |
| See what the test database has | `bun run test-env status` |
| Wipe the test database and rebuild it | `bun run test-env reset` (the CLI asks you to confirm) |

New migrations go to the test project first with `bun run test-env push`, and
only then into each client's SQL Editor.

A free-plan project is paused after a week without use. Restore it from the
dashboard when that happens.
