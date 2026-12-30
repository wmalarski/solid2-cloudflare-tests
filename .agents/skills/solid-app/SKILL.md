---
name: solid-app
description: "Project architecture and operations for this Solid 2.0 client and Cloudflare Worker/Hono app. Use when working on app structure, Worker or Hono routes, middleware, env bindings, Drizzle/D1, Better Auth, Spotify, i18n, security headers, request guards, performance/RUM, build configuration, or deployment."
---

# App architecture and operations

## Runtime shape

- The frontend is a Solid 2.0 app in client start mode (`solid({ start: { clientSetup: "./src/client-setup.ts" } })`). `@solidjs/vite-plugin` owns the client entry and prerenders the static document shell; there is no `index.html` or `src/index.tsx`. `src/Document.tsx` is the document shell and `src/App.tsx` is the root component that mounts in the browser.
- `src/client-setup.ts` runs before mount: it wires `configureClientErrors` to `reportClientError` and lazy-loads web-vitals reporting.
- `src/App.tsx` nests the app providers: `HonoClientContextProvider` -> `AuthContextProvider` -> `AuthenticatedApp`. `AuthContextProvider` owns the single root `Errored`/`Loading` boundary for auth bootstrap. `AuthenticatedApp` shows `SignInForm` or a lazy-loaded `DashboardContainer` (with its own `Errored`/`Loading` boundary) based on auth session state, so the sign-in screen never downloads the dashboard.
- API requests and the Worker live in `src/worker/`. The Hono app handles `/api/*`; other paths fall through to `context.env.ASSETS.fetch` (except unknown `/api/*`, which returns JSON 404). Cloudflare serves static assets directly for paths not matching `run_worker_first`.
- `cloudflare.config.ts` is the single source of truth for the Worker name, entrypoint, assets, secrets and bindings; `worker-configuration.d.ts` is generated with `pnpm cf-typegen` (`cf workers types --output ./worker-configuration.d.ts`). `tsconfig.app.json` includes it and sets `jsxImportSource: "@solidjs/web"`.
- `~/*` aliases `src/*`. Use `vp` / `pnpm` scripts rather than a raw Vite dev server. Follow `AGENTS.md` for the validation loop, and run `npx hono --help` before using the Hono CLI instead of a dev server.

## Source layout

- `src/worker/` - Worker entry and Hono factory (`factory.ts`, `index.ts`), request middleware, env validation (`env/`), error handling, auth integration glue.
- `src/integrations/` - Better Auth (`better-auth/`), Drizzle/D1 (`drizzle/`), typed Hono client (`hono-client/`), i18n formatters (`i18n/`), logger, Spotify API helpers.
- `messages/` and `project.inlang/` - Paraglide JS translation source and compiler config; generated output lives in `src/paraglide/` (git-ignored, compiled on install/build/dev/test).
- `src/modules/` - feature modules (`auth/`, `common/`, `dashboard/`, `performance/`). Client code lives in `client/` and Worker routes in `worker/`. Dashboard client contains `dashboard-container.tsx`, `data-contexts/`, `primitives/`, and topic folders (`tasks/`, `currently-playing-section/`); shared test handlers/fixtures stay in dashboard `tests/`. Worker routes import from module `worker/`.
- `src/ui/` - reusable UI primitives with recipes, stories and tests. See the `solid-ui` skill.
- `src/testing/` - shared render helpers, MSW setup/handlers/fixtures, diagnostics budgets, screenshot helpers. See the `solid-testing` skill.
- `src/scripts/` - standalone manual Node migration scripts, not bundled or tested; read `src/scripts/AGENTS.md` before touching them.

## Worker request flow

`src/worker/index.ts` composes the Hono app with `factory.createApp()`:

1. `requestLogger` and `securityHeaders` on `*`.
2. `methodNotAllowedFor(app)` turns a 404 into a 405 with `Allow` when another method matches the path.
3. On `/api/*`: `csrfProtection`, `requestBodyLimit`.
4. `/api/rum` is mounted before auth so field performance reports do not need a session.
5. `/api/*`: `envMiddleware`, `dbMiddleware`, `authMiddleware`; `/api/auth/*` forwards every method to `auth.handler`.
6. `/api/*`: `sessionMiddleware`, then `albumsRoute`, `artistsRoute`, `playerRoute`, `tasksRoute`.
7. `notFound` returns JSON 404 for `/api/*` and serves assets otherwise; `onError` maps `EnvValidationError`, `SpotifyError`, and the default fallback.

`AppEnv` in `src/worker/factory.ts` lists all Hono variables (`auth`, `db`, `config`, `requestId`, `session`, `user`, tokens). Add new bindings to the env schema in `src/worker/env/schema.ts` and regenerate Worker types; do not read Cloudflare bindings ad hoc. The client uses `hc<AppType>` from `src/integrations/hono-client/create-client.ts`, so route changes must keep the exported `AppType` accurate.

## Security headers and request guards

Security headers are applied on both delivery paths from the single source of truth `src/worker/security-headers/policy.ts`:

- Static assets and the HTML document get headers from a `_headers` file in the client build output (`.cloudflare/output/v1/workers/<worker>/assets/`), generated at build time by the `securityHeadersFile` plugin in `vite.config.ts`.
- Worker responses (`/api/*`, error responses and proxied assets) get the same headers from `src/worker/security-headers/index.ts` after the handler, including streamed bodies.

The policy sets a strict `Content-Security-Policy` (same-origin scripts/styles/connections, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, album art from `data:` and `https://i.scdn.co`), HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`/`Cross-Origin-Resource-Policy`, a restrictive `Permissions-Policy`, and `X-XSS-Protection: 0`. Dev builds relax `script-src`/`style-src`/`connect-src` for Vite HMR.

Add every new external origin (API, font, image host) to the matching directive in `policy.ts`; both delivery paths and the generated `_headers` update from that one change. `pnpm test` unit-tests the policy and middleware, and `e2e/security-headers.spec.ts` asserts production preview headers on the document and `/api/*`.

Request guards in front of `/api/*`:

- `hono/csrf`, wrapped by `src/worker/csrf/`, rejects unsafe form-shaped requests unless `Origin` and `Sec-Fetch-Site` are same-origin. JSON requests are left alone because a cross-origin one needs a CORS preflight the Worker never answers.
- `hono/method-not-allowed`, wrapped by `src/worker/method-not-allowed/`, returns 405 with `Allow` when the path exists for another method. Unknown paths still return 404, `/api/auth/*` answers every method itself, and route groups guarded by `.use(...)` answer 401 before a 405 is derived for signed-in callers.
- `src/worker/request-body-limit/` guards request bodies, and `src/worker/rate-limit/` plus module rate-limit helpers protect API routes.

## Build, performance and budgets

- `vite.config.ts` wires `@solidjs/vite-plugin` with `diagnostics: true` and client start mode (`start.clientSetup`), Paraglide, Tailwind, the Cloudflare plugin (its Worker environment is named `worker` so it does not collide with start mode's `ssr` shell-render environment), the `_headers` generator, and Sonda only in `analyze` mode. Lint config lives in `lint/config.ts` and is imported by `vite.config.ts`; it uses `eslint-plugin-solid/configs/v2-strict` through Vite+ together with the import, jsx-a11y, vitest, node and local named-reactive-primitive Oxlint plugins. `no-restricted-imports` keeps client, Worker, contract and UI layers separate, and `node/no-process-env` is allowed only in config, scripts and E2E files. `pnpm check:tailwind` runs Tailwind language-server diagnostics.
- `src/index.css` is the production stylesheet with explicit Tailwind sources and a restricted daisyUI `include` list. `src/storybook.css` is the full UI library stylesheet for Storybook and browser tests. Keep both lists in sync when adding a UI primitive.
- `vp run analyze` builds with source maps and Sonda, writes reports to `.sonda/`, and runs `scripts/check-bundle-budget.mjs`; check the client report and mention notable bundle changes in the final summary. `performance-budget.json` holds budgets; `src/modules/performance/` contains client RUM collection (`client/`) and `/api/rum` routes (`worker/`). See `solid-performance` for the project guard and known issues, `solid-testing` for Playwright performance flags, and the vendored `performance-optimization` skill for the general profiling method.
- Storybook has its own `.storybook/vite.config.ts` (Paraglide + Tailwind + daisyUI) because the root config includes the Cloudflare Worker plugin. Share the `~/*` alias through Storybook config rather than duplicating components. It stays on the plain `solid()` transform without start mode.

## Integrations

- Better Auth: `src/integrations/better-auth/init.ts`, `auth-client.ts`, `middleware.ts`, and `auth-context.tsx`; auth routes are handled by the Worker at `/api/auth/*`, sessions feed `AppEnv` and the client context.
- Drizzle/D1: `src/integrations/drizzle/schema.ts`, `init.ts`, `middleware.ts`; migrations live in `drizzle/` and commands are `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:push`.
- i18n: Paraglide JS compiles `messages/en.json` into typed message functions imported as `{ m } from "~/paraglide/messages.js"` (single `en` locale, statically inlined via `project.inlang/paraglide.config.ts` and the `globalThis.__PARAGLIDE_STATIC_LOCALE__` Vite define). There is no context provider; `src/integrations/i18n/formatters.ts` provides locale-aware date/artist formatters. Import `m` directly, not through a re-export barrel, so Vite can tree-shake unused messages. Generated `src/paraglide/` is git-ignored; run `pnpm i18n:compile` (also part of install, build, analyze, and the Vite/Vitest/Storybook plugins). `pnpm check:i18n` runs `inlang check` on message-using source files (unused keys and translation consistency); the `paraglide/no-dynamic-message-access` lint rule rejects dynamic message access that would defeat tree-shaking.
- Hono client: `src/integrations/hono-client/hono-client-context.tsx` supplies the typed client; `renderWithProviders` includes it for integration tests.
- Spotify: `src/integrations/spotify/` validates, fetches, formats and maps errors; route errors flow through `onSpotifyError`.

## Related skills

- `solid-context` - provider and context conventions.
- `solid-ui` - component library, Storybook and component tests.
- `solid-testing` - Vitest projects, MSW, reactivity budgets, E2E and performance collection.
- `solid-performance` - project performance guard, budgets and known performance issues.
- `app-setup` - general Solid 2.0 app setup shapes (this repo uses client start mode plus a Hono Worker).
- `typescript`, `components-jsx`, `derived-state`, `reactivity`, `async-boundaries`, `observability` - general Solid 2.0 guidance.
