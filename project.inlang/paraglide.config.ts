import { defineConfig } from "@inlang/paraglide-js";

export default defineConfig({
  outdir: "./src/paraglide",
  emitTsDeclarations: true,
  strategy: ["baseLocale"],
  // Matches Paraglide's per-locale build marker so Vite's define folds the
  // locale to "en" and strips the runtime locale dispatcher from the bundle.
  experimentalStaticLocale: "/** @type {any} */ (globalThis).__PARAGLIDE_STATIC_LOCALE__",
});
