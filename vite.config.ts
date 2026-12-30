import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { msw } from "msw/vite";
import { fileURLToPath } from "node:url";
import Sonda from "sonda/vite";
import { defineConfig } from "vite-plus";
import type { Plugin } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import { lintConfig } from "./lint/config";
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
    lint: lintConfig,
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
      // Sonda bundles its own Vite plugin types, which do not match Vite+'s Plugin type.
      ...(analyze ? [Sonda({ open: false }) as unknown as Plugin] : []),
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
