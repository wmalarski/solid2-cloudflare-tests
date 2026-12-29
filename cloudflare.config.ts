import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .env, .env.local, dist/solid2_albums/.dev.vars. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
  worker: {
    name: "solid2-albums",
    compatibilityDate: "2025-04-03",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker/index.ts",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      DB: bindings.d1({
        name: "albums",
        id: "df3d96ef-6606-4b4b-bc92-12e94189d16f",
        dev: {
          remote: true,
        },
      }),
      ASSETS: bindings.assets(),
    },
  },
});
