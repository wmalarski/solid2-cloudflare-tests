import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import solidV2Strict from "eslint-plugin-solid/configs/v2-strict";
import { msw } from "msw/vite";
import { fileURLToPath } from "node:url";
import Sonda from "sonda/vite";
import { defineConfig } from "vite-plus";
import type { Plugin } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import { renderHeadersFile } from "./src/worker/security-headers/policy";

const ANALYZE_MODE = "analyze";
const srcDir = fileURLToPath(new URL("./src", import.meta.url));

/** Shared browser-mode settings for the DOM test projects. */
const browser = () => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: [{ browser: "chromium" as const }],
});

/**
 * Static assets never reach the Worker (`run_worker_first` only matches
 * `/api/*`), so they cannot get security headers from middleware. Cloudflare
 * reads them from a `_headers` file in the assets directory; generate it from
 * the same policy the Worker uses instead of maintaining a second copy.
 */
const securityHeadersFile = (): Plugin => ({
  name: "security-headers-file",
  apply: "build",
  generateBundle() {
    if (this.environment.name !== "client") {
      return;
    }

    this.emitFile({ type: "asset", fileName: "_headers", source: renderHeadersFile() });
  },
});

/**
 * Application build/dev config plus the Vitest projects.
 *
 * Tests run in separate projects selected by filename suffix:
 *
 * - `browser`: `*.browser.test.tsx` UI and composed-UI tests in Chromium.
 * - `worker`: `*.worker.test.tsx` Node-environment Worker and tooling tests.
 * - `storybook`: Storybook story tests (see `pnpm test-storybook`).
 *
 * The Cloudflare and Solid start plugins are skipped during tests so the test
 * projects keep their isolated setup. The Playwright Chromium browser must be
 * installed once (`pnpm exec playwright install chromium`).
 */
export default defineConfig(({ command, mode }) => {
  const analyze = command === "build" && mode === ANALYZE_MODE;
  const isTest = Boolean(process.env.VITEST);

  return {
    staged: {
      "*": "vp check --fix",
    },
    fmt: {
      ignorePatterns: ["worker-configuration.d.ts", ".agents/**"],
    },
    lint: {
      jsPlugins: [
        { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
        "eslint-plugin-solid",
        { name: "paraglide", specifier: "@inlang/paraglide-js/eslint" },
        { name: "e18e", specifier: "@e18e/eslint-plugin" },
      ],
      plugins: ["unicorn", "typescript", "oxc", "import", "jsx-a11y", "vitest"],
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
                  {
                    regex: "(^|/)client($|/)",
                    message:
                      "Worker modules must not import client code; use the module contract instead.",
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
                  {
                    regex: "(^|/)(client|worker)($|/)",
                    message:
                      "Contract modules must be shared: do not import client or Worker code.",
                  },
                  {
                    regex: "^~/integrations/drizzle(/|$)",
                    message: "Contract modules must stay client-safe and independent of Drizzle.",
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    plugins: [
      ...(isTest
        ? []
        : [
            solid({
              diagnostics: true,
              start: {
                clientSetup: "./src/client-setup.ts",
              },
            }),
            cloudflare({ viteEnvironment: { name: "worker" } }),
            securityHeadersFile(),
          ]),
      paraglideVitePlugin({ project: "./project.inlang" }),
      tailwindcss(),
      ...(analyze ? [Sonda({ open: false }) as any] : []),
    ],
    define: {
      "globalThis.__PARAGLIDE_STATIC_LOCALE__": JSON.stringify("en"),
    },
    build: {
      sourcemap: analyze,
      target: "esnext",
    },
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      host: "127.0.0.1",
    },
    test: {
      projects: [
        {
          extends: true,
          plugins: [solid(), msw({ mode: "worker-only" })],
          resolve: {
            // Mirror the app-wide `~/*` -> `./src/*` alias from `tsconfig.app.json`.
            alias: { "~": srcDir },
            // Avoid duplicate Solid instances when the optimizer races on cold
            // starts, which otherwise breaks the reactive owner chain in dev.
            dedupe: ["solid-js", "@solidjs/web"],
          },
          test: {
            name: "browser",
            include: ["src/**/*.browser.test.tsx"],
            setupFiles: ["./src/testing/test-setup.ts"],
            browser: browser(),
          },
        },
        {
          extends: true,
          resolve: {
            alias: { "~": srcDir },
          },
          test: {
            name: "worker",
            include: ["src/**/*.worker.test.tsx"],
            environment: "node",
          },
        },
        {
          extends: true,
          plugins: [storybookTest({ configDir: ".storybook" })],
          test: {
            name: "storybook",
            browser: browser(),
          },
        },
      ],
    },
  };
});
