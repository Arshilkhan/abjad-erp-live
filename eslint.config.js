import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import path from "node:path";


const architecturePlugin = {
  rules: {
    "no-cross-feature-imports": {
      meta: {
        type: "problem",
        docs: {
          description: "Prevent imports between different feature folders",
        },
        schema: [
          {
            type: "object",
            properties: {
              allowedImports: {
                type: "array",
                items: { type: "string" },
                uniqueItems: true,
              },
            },
            additionalProperties: false,
          },
        ],
        messages: {
          restricted:
            "Features cannot import from other features. Move shared code into components, lib, or another shared location.",
        },
      },

      create(context) {
        const featuresRoot = path.resolve(process.cwd(), "src/features");
        const filename = context.filename;
        const sourceRelative = path.relative(featuresRoot, filename);
        const sourceFeature = sourceRelative.split(path.sep)[0];

        const allowedImports = new Set(
          context.options[0]?.allowedImports ?? [],
        );

        if (
          !sourceFeature ||
          sourceRelative.startsWith("..") ||
          path.isAbsolute(sourceRelative)
        ) {
          return {};
        }

        function checkImport(node, source) {
          if (!source || typeof source.value !== "string") return;

          const importPath = source.value;

          if (allowedImports.has(importPath)) return;

          let resolvedPath;

          if (importPath.startsWith("@/")) {
            resolvedPath = path.resolve(
              process.cwd(),
              "src",
              importPath.slice(2),
            );
          } else if (importPath.startsWith(".")) {
            resolvedPath = path.resolve(path.dirname(filename), importPath);
          } else {
            return;
          }

          const targetRelative = path.relative(featuresRoot, resolvedPath);

          if (
            !targetRelative ||
            targetRelative.startsWith("..") ||
            path.isAbsolute(targetRelative)
          ) {
            return;
          }

          const targetFeature = targetRelative.split(path.sep)[0];

          if (targetFeature !== sourceFeature) {
            context.report({
              node,
              messageId: "restricted",
            });
          }
        }

        return {
          ImportDeclaration(node) {
            checkImport(node, node.source);
          },
          ExportNamedDeclaration(node) {
            if (node.source) checkImport(node, node.source);
          },
          ExportAllDeclaration(node) {
            checkImport(node, node.source);
          },
          ImportExpression(node) {
            checkImport(node, node.source);
          },
        };
      },
    },
  },
};

export default tseslint.config(
  { ignores: ["dist", ".output", ".vinxi"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["src/features/**/*.{ts,tsx}"],
    plugins: {
      architecture: architecturePlugin,
    },
    rules: {
      "architecture/no-cross-feature-imports": [
        "error",
        {
          allowedImports: [
            "@/features/auth/auth-context",
            "@/features/documents/api/invoice-history",
            "@/features/documents/api/sales-documents",
          ],
        },
      ],
    },
  },
  eslintPluginPrettier,
);
