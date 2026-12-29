import { bindings, defineConfig } from "cf/config";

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
      BETTER_AUTH_URL: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      SPOTIFY_CLIENT_ID: bindings.secret(),
      SPOTIFY_CLIENT_SECRET: bindings.secret(),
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
