import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv, type UserConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Environment files, one per environment (all gitignored):
 *   .env.test.local   `bun run dev`      test Supabase project, emails kept in .outbox/
 *   .env.prod.local   `bun run dev:prod` production (use with care)
 * Vercel builds read Vercel's environment variables instead.
 *
 * Vite also reads .env and .env.local in every mode, so production keys kept
 * there would leak into test runs. This refuses to start when that could happen.
 */
function loadAppEnv(mode: string): Record<string, string> {
  for (const shared of [".env", ".env.local"]) {
    const file = path.join(__dirname, shared);
    if (existsSync(file) && /^\s*(VITE_)?SUPABASE_/m.test(readFileSync(file, "utf8"))) {
      throw new Error(
        `${shared} holds Supabase settings and Vite loads it in every mode, test included. ` +
          "Move production values to .env.prod.local and test values to .env.test.local " +
          "(see docs/testing-environment.md).",
      );
    }
  }

  const env = loadEnv(mode, __dirname, "");

  if (mode === "test") {
    if (env["VITE_APP_ENV"] !== "test") {
      throw new Error("Test mode needs .env.test.local with VITE_APP_ENV=test.");
    }
    const prod = existsSync(path.join(__dirname, ".env.prod.local"))
      ? loadEnv("prod", __dirname, "")
      : {};
    for (const key of ["SUPABASE_URL", "VITE_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
      if (env[key] && env[key] === prod[key]) {
        throw new Error(
          `${key} in .env.test.local is the production value. Use the test project's.`,
        );
      }
    }
  }

  return env;
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadAppEnv(mode));
  return config;
});

const config: UserConfig = {
  plugins: [
    tailwindcss(),
    tsconfigPaths({
      projects: ["./tsconfig.json"],
    }),
    tanstackStart({
      importProtection: {
        behavior: "error",
        client: {
          files: ["**/server/**"],
          specifiers: ["server-only"],
        },
      },
      server: {
        entry: "server",
      },
    }),
    nitro(),
    react(),
  ],

  // Preserve the existing Vercel deployment configuration.
  nitro: {
    preset: "vercel",
  },

  resolve: {
    alias: {
      "entities/lib/decode.js": path.resolve(__dirname, "node_modules/entities/lib/decode.js"),
      "entities/lib/encode.js": path.resolve(__dirname, "node_modules/entities/lib/encode.js"),
      entities: path.resolve(__dirname, "node_modules/entities"),
      "@": path.resolve(__dirname, "src"),
    },

    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
    ],
  },

  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
    ],
    ignoreOutdatedRequests: true,
  },

  css: {
    transformer: "lightningcss",
  },

  server: {
    host: "::",
    port: 8080,
  },
};
