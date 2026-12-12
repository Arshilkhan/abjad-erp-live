#!/usr/bin/env node
// Runs Supabase CLI commands against the TEST project only.
//
//   bun run test-env status          which migrations the test database has
//   bun run test-env push            apply new migrations (and the seed) to it
//   bun run test-env reset           wipe it and rebuild from the migrations + seed
//   bun run test-env deploy-auth-email   deploy the send-auth-email function to it
//
// Settings come from .env.test.local. Before anything runs, this checks that
// the database URL belongs to the test project and is not production.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "node_modules", "supabase", "dist", "supabase.js");

function fail(message) {
  console.error(`test-env: ${message}`);
  process.exit(1);
}

function projectRef(url) {
  const match = /^https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(url ?? "");
  return match?.[1]?.toLowerCase();
}

if (!existsSync(path.join(root, ".env.test.local"))) {
  fail("no .env.test.local. Create it first (see docs/testing-environment.md).");
}

const env = loadEnv("test", root, "");
if (env.VITE_APP_ENV !== "test") fail(".env.test.local must set VITE_APP_ENV=test.");

const testRef = projectRef(env.SUPABASE_URL);
if (!testRef) fail("SUPABASE_URL in .env.test.local is not a https://<ref>.supabase.co URL.");

const prodRef = existsSync(path.join(root, ".env.prod.local"))
  ? projectRef(loadEnv("prod", root, "").SUPABASE_URL)
  : undefined;
if (prodRef && prodRef === testRef) {
  fail(`SUPABASE_URL in .env.test.local is the production project (${prodRef}).`);
}

const dbUrl = env.TEST_DATABASE_URL;
function requireDbUrl() {
  if (!dbUrl)
    fail("set TEST_DATABASE_URL in .env.test.local (Supabase → Connect → Session pooler).");
  // Direct URLs use db.<ref>.supabase.co; pooler URLs use the user postgres.<ref>.
  if (!dbUrl.toLowerCase().includes(testRef)) {
    fail(`TEST_DATABASE_URL does not belong to the test project (${testRef}).`);
  }
  if (prodRef && dbUrl.toLowerCase().includes(prodRef)) {
    fail("TEST_DATABASE_URL points at the production project.");
  }
  return dbUrl;
}

function supabase(...args) {
  console.log(
    `> supabase ${args.map((a) => (a.includes("://") ? "--remote=<test db>" : a)).join(" ")}`,
  );
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      ...(env.SUPABASE_ACCESS_TOKEN ? { SUPABASE_ACCESS_TOKEN: env.SUPABASE_ACCESS_TOKEN } : {}),
    },
  });
  process.exit(result.status ?? 1);
}

const command = process.argv[2];
console.log(`test-env: test project ${testRef}`);

switch (command) {
  case "status":
    supabase("migration", "list", `--remote=${requireDbUrl()}`);
    break;
  case "push":
    supabase("db", "push", "--include-seed", `--remote=${requireDbUrl()}`);
    break;
  case "reset":
    // The CLI asks for confirmation before it wipes anything.
    supabase("db", "reset", `--remote=${requireDbUrl()}`);
    break;
  case "deploy-auth-email":
    supabase(
      "functions",
      "deploy",
      "send-auth-email",
      "--use-api",
      "--no-verify-jwt",
      `--remote=${testRef}`,
    );
    break;
  default:
    fail("usage: bun run test-env <status|push|reset|deploy-auth-email>");
}
