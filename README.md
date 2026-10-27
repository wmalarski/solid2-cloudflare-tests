## Usage

```bash
$ npm install # or pnpm install or yarn install
```

### Learn more on the [Solid Website](https://solidjs.com) and come chat with us on our [Discord](https://discord.com/invite/solidjs)

## Available Scripts

In the project directory, you can run:

### `npm run dev`

Runs the app in the development mode.<br>
Open [http://localhost:5173](http://localhost:5173) to view it in the browser.

### `npm run build`

Builds the app for production to the `dist` folder.<br>
It correctly bundles Solid in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.<br>
Your app is ready to be deployed!

### `vp run analyze`

Builds the app with source maps enabled and runs the [Sonda](https://sonda.dev)
bundle analyzer. Reports for the Worker and client builds are written to
`.sonda/` (open the generated HTML file for the build you are inspecting).

Sonda and source maps are enabled only for this command; `vp dev` and
`vp run build` stay lean.

## Component Library (Storybook)

The `src/ui` component library is documented with [Storybook](https://storybook.js.org)
using the `storybook-solidjs-vite` framework (Solid 2).

```bash
pnpm storybook        # dev server on http://localhost:6006
pnpm build-storybook  # static build into ./storybook-static
pnpm test             # run every browser-mode test project
pnpm test-ui          # run the src/ui behaviour tests
pnpm test-integration # run the composed-UI tests against MSW-mocked Hono API
pnpm test-storybook   # run story tests (Vitest browser mode + Playwright)
```

Configuration lives in `.storybook/`:

- `main.ts` — stories/addons/framework and the `~/*` alias.
- `vite.config.ts` — Storybook-only Vite config (Tailwind + daisyUI). The app's
  root `vite.config.ts` is not used because it wires up the Cloudflare Worker
  plugin, which Storybook does not need.
- `preview.tsx` — global decorators (i18n provider) and the library CSS.

Stories are colocated with the components as `src/ui/**/*.stories.tsx`.

### Component tests

The `src/ui` components also have behaviour tests colocated as
`src/ui/**/*.test.tsx`. They run in [Vitest browser
mode](https://vitest.dev/guide/browser) against a real Chromium page via
Playwright, which lets them exercise real DOM behaviour.

- Behaviour is asserted with DOM matchers (`@vitest/browser` jest-dom matchers
  such as `toHaveClass`, `toHaveTextContent`, `toBeVisible`).
- Visual review lives in Storybook (`pnpm storybook`). The `src/ui` project
  intentionally keeps no screenshot assertions, because they proved flaky.
- Interactive stories (`Dialog`, `AlertDialog`, the controlled `Menu`
  dropdown) assert behaviour with `play` functions from `storybook/test`.
  Run them with `pnpm test-storybook`.

Shared helpers live in `src/testing/`: `render.tsx` (`renderUi` /
`renderWithProviders`), `test-setup.ts` (loads the library CSS and resets the
DOM between tests), and `screenshot.ts` (used by the integration tests).

### Integration tests (MSW)

Composed UI that talks to the Hono API (`src/modules`, `src/integrations`) is
covered by the separate `integration` Vitest project. Requests are intercepted
with [Mock Service Worker](https://mswjs.io), so no Worker, D1 or Spotify
access is needed.

```bash
pnpm test-integration
```

Shared test infrastructure lives in `src/testing/` and the module test folders:

- `src/modules/*/tests/handlers.ts` — happy-path handlers for every `/api/*`
  route (tasks, albums, artists, player, better-auth, RUM). `msw/browser.ts`
  composes them for Vitest and `e2e/msw-api.ts` reuses the same list in Node
  for Playwright.
- `msw/db.ts` — a tiny in-memory stand-in for D1, reset between tests, so
  mutations are visible to the `GET` the UI makes when it refreshes.
- `src/modules/dashboard/tests/fixtures.ts` — Spotify album/artist/track/task
  factories. Cover art is inline `data:` SVG, so fixtures are offline and
  screenshots deterministic.
- `msw/browser.ts` / `msw/setup.ts` — the `setupWorker(...)` instance and the
  Vitest life-cycle (start once per file, reset handlers + DB after each test).
- `render.tsx` — `renderWithProviders`, which wraps a component in the i18n and
  Hono client providers.

The `mockServiceWorker.js` script is served by the `msw/vite` plugin configured
in `vitest.config.ts` (`mode: "worker-only"`), so there is no `public/` copy to
maintain.

A test seeds data, renders, and can override handlers per case:

```tsx
import { renderWithProviders } from "~/testing";
import { HttpResponse, createTask, http, seedMockDb, worker } from "~/testing/msw";

seedMockDb({ tasks: [createTask({ title: "Nude" })] });
renderWithProviders(() => <TasksBoard />);
await expect.element(page.getByText("Nude").first()).toBeVisible();

// Prepend an override for just this test.
worker.use(http.get("/api/tasks", () => HttpResponse.json([])));
```

The same worker is wired into the `ui` project, so unit tests can opt into API
mocking when needed. See `src/modules/dashboard/tasks-board.test.tsx` for a
worked example.

### Reactivity diagnostics

The dashboard has an evidence-loop suite that captures Solid's dev diagnostic
and attribution channels with `@solidjs/diagnostics` and enforces re-run budgets
checked in next to the test that captures them:

```bash
pnpm test-integration  # includes the budgeted scenarios in src/modules/dashboard/task-actions.test.tsx
```

It asserts zero diagnostics, zero wasted recomputes, and per-scope re-run caps
for loading the dashboard, paging, updating, moving, and reshuffling tasks. Add a
scenario with `captureScenario` from `~/testing`, name it with a string literal,
and add the matching entry to the test file's budget:

```
src/modules/dashboard/task-actions.test.tsx        # captures the scenarios
src/modules/dashboard/task-actions.budget.json    # budgets for that file only
```

Load the file with `loadBudgetFile` from `~/testing`; an unbudgeted scenario
still fails loudly, but only against that test file's budgets. Keeping one small
budget per test file means adding tests grows the suite instead of a shared
monolith, and a change touches one reviewable JSON file. `pnpm test` also runs
`src/testing/reactive-budgets.test.ts`, which fails if a budget file has no
matching test, a test that captures scenarios has no budget, or the budget's
scenario names and the test's `captureScenario` calls disagree.

The dev server exposes the same channels at `/__solid/diagnostics`
(`GET` status; `POST {"method":"begin"|"end"|"whyDidRun"|"costs"}`) while
`solid({ diagnostics: true })` is enabled.

### End-to-end tests (Playwright)

Real-browser E2E tests live in `e2e/` and run with
[Playwright Test](https://playwright.dev). Unlike the Vitest projects above,
these hit the **actual app** — the Solid client, the Hono Worker and its
Cloudflare bindings (D1 via `wrangler.jsonc`) all run for real. Specs can still
reuse the integration suite's MSW handlers when they need a logged-in session.

```bash
pnpm test-e2e          # build + preview the production app, then run
pnpm test-e2e-ui       # interactive UI mode
pnpm test-e2e --headed # watch it in a real browser window
```

`playwright.config.ts` builds (`pnpm build`) and serves the production output
with `pnpm preview` via its `webServer` block, so the suite exercises minified,
hashed assets — the same thing that ships. It reuses a preview already running
on port 4173, so repeat runs skip the build. `e2e/sign-in.spec.ts` is a worked
example.

`e2e/task-board.spec.ts` covers the authenticated board: grouping, update,
move between columns, delete, pagination and reshuffle. A real task board
session needs a Spotify OAuth round-trip, so `e2e/msw-api.ts` runs the existing
MSW handlers from `src/modules/*/tests/handlers.ts` in Node with `setupServer`
and forwards browser `/api/**` requests to them through `page.route`. Task
behaviour, fixtures and the mutable mock DB are shared with the integration
tests; only the authenticated session is E2E-specific. The shipped Solid
bundle, dialogs, forms and optimistic updates still run for real. The result is
fast, offline and safe to run against the remote D1 database configured in
`wrangler.jsonc`.

For fast iteration, `E2E_TARGET=dev pnpm test-e2e` runs against `pnpm dev`
instead. The dev server serves unbundled modules, so it is not representative for
performance.

#### Performance collection

`e2e/fixtures.ts` exports a `test` that installs an in-page `PerformanceObserver`
before the app boots (see `e2e/performance.ts`). Every test therefore gets LCP,
CLS, FCP, TTFB, an INP proxy, long tasks/TBT and resource counts. At the end of
the test the snapshot is:

- attached to the Playwright report as `performance` (JSON),
- appended to `test-results/performance.jsonl`,
- printed as one `[perf] …` line.

Two environment flags tune it:

```bash
PERF_THROTTLE=1 pnpm test-e2e   # Slow 4G + 4x CPU
PERF_BUDGET=1 pnpm test-e2e     # assert the `lab` budgets in performance-budget.json
```

Both are calibrated against the production preview. A throttled run of the
sign-in screen lands around LCP 2.3 s, CLS 0, TBT 50 ms. With
`E2E_TARGET=dev` the numbers include unbundled dev modules, so `PERF_BUDGET`
skips its assertions and prints a warning. Field data comes from the RUM setup
(`POST /api/rum`).

All browser-mode projects need a Playwright browser once:
`pnpm exec playwright install chromium`.

## Security headers

The app sends a strict security header set on both delivery paths:

- **Static assets and the HTML document** are served directly by Cloudflare,
  never reaching the Worker (`run_worker_first` only matches `/api/*`). They get
  their headers from a `_headers` file in `dist/client`, generated at build time
  by the `securityHeadersFile` plugin in `vite.config.ts`.
- **Worker responses** (`/api/*`, error responses and anything proxied from the
  assets binding) get the same headers from
  `src/worker/security-headers/index.ts`, which runs after the handler so it can
  also decorate streamed bodies.

`src/worker/security-headers/policy.ts` is the single source of truth:

- `Content-Security-Policy` — same-origin scripts, styles and connections;
  `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`.
  `img-src` additionally allows `data:` and `https://i.scdn.co` for album
  artwork. Dev builds relax `script-src`/`style-src`/`connect-src` so Vite HMR
  keeps working.
- `Strict-Transport-Security` — one year, `includeSubDomains`. The Worker only
  sends it on HTTPS requests; the `_headers` file always includes it.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Cross-Origin-Opener-Policy`/`Cross-Origin-Resource-Policy`, a restrictive
  `Permissions-Policy`, and `X-XSS-Protection: 0`.

CSP is deliberately strict: add every new external origin (API, font, image
host) to the matching directive in `policy.ts`. Both delivery paths and the
generated `_headers` update from that one change. `pnpm test` unit-tests the
policy and middleware, and `e2e/security-headers.spec.ts` asserts that the
production preview serves the headers on the document and on `/api/*`.

## Request guards

Two first-party Hono middlewares sit in front of `/api/*`:

- `hono/csrf`, wrapped by `src/worker/csrf/`, rejects unsafe requests whose
  content type is form-shaped unless `Origin` and `Sec-Fetch-Site` are
  same-origin. The API only reads JSON, but `c.req.json()` ignores the content
  type, so a crafted `text/plain` form could otherwise reach
  `PUT /api/player/start-resume` or `DELETE /api/tasks/:id`. JSON requests are
  left alone: a cross-origin one needs a CORS preflight the Worker never
  answers.
- `hono/method-not-allowed`, wrapped by `src/worker/method-not-allowed/`, turns
  a 404 into a 405 with an `Allow` header when the path exists for another
  method. Unknown paths still return 404, and `/api/auth/*` answers every
  method itself. A route group that guards every method with `.use(...)`
  answers 401 before a 405 can be derived, so its 405 is for signed-in callers.

## Deployment

Learn more about deploying your application with the [documentations](https://vite.dev/guide/static-deploy.html)
