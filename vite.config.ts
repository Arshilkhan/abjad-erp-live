
import path from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const serverEnv = loadEnv(
  process.env.NODE_ENV ?? "development",
  process.cwd(),
  "",
);

Object.assign(process.env, serverEnv);

export default defineConfig({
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
      "entities/lib/decode.js": path.resolve(
        __dirname,
        "node_modules/entities/lib/decode.js",
      ),
      "entities/lib/encode.js": path.resolve(
        __dirname,
        "node_modules/entities/lib/encode.js",
      ),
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
});
