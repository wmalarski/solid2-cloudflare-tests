import { fileURLToPath } from "node:url";
import solidV2Strict from "eslint-plugin-solid/configs/v2-strict";
import type { OxlintConfig } from "vite-plus/lint";

/** Keep the Spotify SDK type-only so it never lands in the client or Worker bundle. */
const spotifyTypesOnlyPattern = {
  allowTypeImports: true,
  message:
    "Import @spotify/web-api-ts-sdk for types only; runtime use would pull the SDK into the bundle.",
  regex: "^@spotify/web-api-ts-sdk",
};

const solidNamedPrimitivePlugin = fileURLToPath(
  new URL("./solid-named-reactive-primitive.js", import.meta.url),
);

export const lintConfig = {
  jsPlugins: [
    { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
    "eslint-plugin-solid",
    { name: "paraglide", specifier: "@inlang/paraglide-js/eslint" },
    { name: "e18e", specifier: "@e18e/eslint-plugin" },
    {
      name: "solid-named-primitive",
      specifier: solidNamedPrimitivePlugin,
    },
  ],
  plugins: ["unicorn", "typescript", "oxc", "import", "jsx-a11y", "vitest", "node"],
  categories: { correctness: "error" },
  settings: solidV2Strict.settings,
  rules: {
    "vite-plus/prefer-vite-plus-imports": "error",
    "paraglide/no-dynamic-message-access": "error",
    ...solidV2Strict.rules,
    // Keep the Solid checks as errors so `vp check` gates on them.
    "solid/action-yield-after-await": "error",
    "solid/components-return-once": "error",
    "solid/imports": "error",
    "solid/prefer-onSettled-for-side-effects": "error",
    "solid/reactivity": "error",
    "solid/self-closing-comp": "error",
    "solid/style-prop": "error",
    "solid-named-primitive/named-reactive-primitive": "error",
    "import/no-duplicates": "error",
    "no-shadow": "error",
    "typescript/array-type": ["error", { default: "array" }],
    "typescript/consistent-type-definitions": ["error", "type"],
    "typescript/consistent-type-imports": [
      "error",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "typescript/no-deprecated": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-import-type-side-effects": "error",
    "typescript/prefer-includes": "error",
    "typescript/switch-exhaustiveness-check": "error",
    "oxc/no-accumulating-spread": "error",
    "oxc/no-map-spread": "error",
    "unicorn/no-array-sort": "error",
    "unicorn/prefer-array-find": "error",
    "unicorn/prefer-array-flat-map": "error",
    "unicorn/prefer-set-has": "error",
    "node/no-process-env": "error",
    // `@e18e/eslint-plugin` recommended config. Oxlint does not expose the
    // plugin's ESLint configs, so the rules are listed explicitly.
    "e18e/prefer-array-at": "error",
    "e18e/prefer-array-fill": "error",
    "e18e/prefer-includes": "error",
    "e18e/prefer-array-to-reversed": "error",
    "e18e/prefer-array-to-sorted": "error",
    "e18e/prefer-array-to-spliced": "error",
    "e18e/prefer-nullish-coalescing": "error",
    "e18e/prefer-object-has-own": "error",
    "e18e/prefer-spread-syntax": "error",
    "e18e/prefer-url-canparse": "error",
    "e18e/ban-dependencies": "error",
    "e18e/prefer-array-from-map": "error",
    "e18e/prefer-timer-args": "error",
    "e18e/prefer-date-now": "error",
    "e18e/prefer-regex-test": "error",
    "e18e/prefer-array-some": "error",
    "e18e/prefer-static-regex": "error",
    "e18e/prefer-string-fromcharcode": "error",
    // Additional performance rules beyond the e18e recommended set.
    "e18e/no-delete-property": "error",
    "e18e/no-spread-in-reduce": "error",
    "e18e/prefer-flatmap-over-map-flat": "error",
    "e18e/prefer-includes-over-regex-test": "error",
    "e18e/prefer-inline-equality": "error",
    "e18e/prefer-static-collator": "error",
    "no-restricted-imports": ["error", { patterns: [spotifyTypesOnlyPattern] }],
  },
  options: { typeAware: true, typeCheck: true },
  ignorePatterns: ["worker-configuration.d.ts", ".agents/**"],
  overrides: [
    {
      files: ["src/modules/*/client/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              spotifyTypesOnlyPattern,
              {
                regex: "(^|/)worker($|/)",
                message:
                  "Client modules must not import Worker code; use the module contract instead.",
              },
              {
                regex: "^~/integrations/drizzle(/|$)",
                message:
                  "Client modules must not import Drizzle schema types; use a contract DTO instead.",
              },
              {
                regex: "^~/integrations/spotify(/|$)",
                message:
                  "Client modules must not import Spotify server helpers; use the module API client instead.",
              },
              {
                regex: "^~/integrations/logger(/|$)",
                message:
                  "Client modules must not import the Worker logger; use client telemetry instead.",
              },
              {
                regex: "^~/integrations/better-auth/(init|middleware)(/|$)",
                message:
                  "Client modules must not import server Better Auth setup; use auth-client/auth-context instead.",
              },
              {
                regex: "^drizzle-orm(/|$)",
                message: "Client modules must not import Drizzle; use a contract DTO instead.",
              },
              {
                regex: "^(node|cloudflare):",
                message: "Client modules must not import Node or Cloudflare runtime modules.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/modules/*/worker/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              spotifyTypesOnlyPattern,
              {
                regex: "(^|/)client($|/)",
                message:
                  "Worker modules must not import client code; use the module contract instead.",
              },
              {
                regex: "^~/ui(/|$)",
                message: "Worker modules must not import client UI components.",
              },
              {
                regex: "^~/testing(/|$)",
                message: "Worker modules must not import test helpers.",
              },
              {
                regex: "^~/(App|Document|client-setup)($|/)",
                message: "Worker modules must not import client entry modules.",
              },
              {
                regex: "^~/integrations/better-auth/(auth-client|auth-context)($|/)",
                message: "Worker modules must not import client Better Auth helpers.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/modules/*/contract.ts", "src/modules/*/contract/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              spotifyTypesOnlyPattern,
              {
                regex: "(^|/)(client|worker)($|/)",
                message: "Contract modules must be shared: do not import client or Worker code.",
              },
              {
                regex: "^~/integrations/drizzle(/|$)",
                message: "Contract modules must stay client-safe and independent of Drizzle.",
              },
              {
                regex: "^~/integrations/(logger|spotify)(/|$)",
                message:
                  "Contract modules must stay client-safe and independent of server integrations.",
              },
              {
                regex: "^~/ui(/|$)",
                message: "Contract modules must stay UI-agnostic.",
              },
              {
                regex: "^(node|cloudflare):",
                message: "Contract modules must stay runtime-agnostic.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/ui/**"],
      excludeFiles: ["src/ui/**/*.test.tsx", "src/ui/**/*.stories.tsx"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              spotifyTypesOnlyPattern,
              {
                regex: "^~/modules(/|$)",
                message: "UI primitives must not import feature modules.",
              },
              {
                regex: "^~/worker(/|$)",
                message: "UI primitives must not import Worker code.",
              },
              {
                regex: "^~/integrations(/|$)",
                message:
                  "UI primitives must stay independent of app integrations; pass values or callbacks as props.",
              },
              {
                regex: "^~/testing(/|$)",
                message: "UI primitives must not import test helpers.",
              },
            ],
          },
        ],
      },
    },
    {
      files: [
        "vite.config.ts",
        "playwright.config.ts",
        "drizzle.config.ts",
        "src/scripts/**",
        "scripts/**",
        "e2e/**",
      ],
      rules: {
        "node/no-process-env": "off",
      },
    },
  ],
} satisfies OxlintConfig;
