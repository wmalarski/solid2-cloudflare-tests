import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import type { Plugin } from "vite-plus";
import solid from "@solidjs/vite-plugin";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import Sonda from "sonda/vite";
import solidV2 from "eslint-plugin-solid/configs/v2";
import { renderHeadersFile } from "./src/worker/security-headers/policy";

const ANALYZE_MODE = "analyze";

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

export default defineConfig(({ command, mode }) => {
  const analyze = command === "build" && mode === ANALYZE_MODE;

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
      ],
      settings: solidV2.settings,
      rules: {
        "vite-plus/prefer-vite-plus-imports": "error",
        "paraglide/no-dynamic-message-access": "error",
        ...solidV2.rules,
      },
      options: { typeAware: true, typeCheck: true },
      ignorePatterns: ["worker-configuration.d.ts", ".agents/**"],
    },
    plugins: [
      solid({
        diagnostics: true,
      }),
      paraglideVitePlugin({ project: "./project.inlang" }),
      tailwindcss(),
      cloudflare(),
      securityHeadersFile(),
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
  };
});
