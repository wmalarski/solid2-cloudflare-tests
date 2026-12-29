---
name: solid-testing
description: "Project testing guide for this Solid 2.0 app: Vitest browser and worker projects, MSW handlers and fixtures, reactivity diagnostics budgets, Playwright E2E tests, and performance collection. Use when writing, configuring, or fixing tests, MSW mocks, diagnostic budgets, E2E specs, or performance measurements."
---

# Testing and performance collection

## Vitest projects

`vitest.config.ts` defines four projects:

- `ui` - `src/ui/**/*.test.{ts,tsx}`, browser mode.
- `integration` - `src/modules/**/*.test.{ts,tsx}` and `src/integrations/**/*.test.{ts,tsx}`, browser mode.
- `worker` - `src/worker/**/*.test.ts`, `src/performance/**/*.test.ts`, and `src/testing/**/*.test.ts`, Node environment.
- `storybook` - Storybook story tests (`pnpm test-storybook`).

```bash
pnpm test             # run every project
pnpm test-ui          # run the src/ui behaviour tests
pnpm test-integration # run composed-UI tests against MSW-mocked Hono API
```

Browser-mode projects need Playwright Chromium once:
`pnpm exec playwright install chromium`.

Vitest browser projects compile tests with `@solidjs/vite-plugin` and use `flush()` before asserting on reactive state; see the `testing` skill for general Solid 2.0 Vitest configuration and `@solidjs/diagnostics` matchers.

## Integration tests (MSW)

Composed UI that talks to the Hono API (`src/modules`, `src/integrations`) is covered by the `integration` Vitest project. Requests are intercepted with [Mock Service Worker](https://mswjs.io), so no Worker, D1 or Spotify access is needed.

Shared test infrastructure lives in `src/testing/` and the module test folders:

- `src/modules/*/tests/handlers.ts` - happy-path handlers for every `/api/*` route (tasks, albums, artists, player, better-auth, RUM). `msw/browser.ts` composes them for Vitest and `e2e/msw-api.ts` reuses the same list in Node for Playwright.
- `msw/db.ts` - a tiny in-memory stand-in for D1, reset between tests, so mutations are visible to the `GET` the UI makes when it refreshes.
- `src/modules/dashboard/tests/fixtures.ts` - Spotify album/artist/track/task factories. Cover art is inline `data:` SVG, so fixtures are offline and screenshots deterministic.
- `msw/browser.ts` / `msw/setup.ts` - the `setupWorker(...)` instance and the Vitest life-cycle (start once per file, reset handlers + DB after each test).
- `src/testing/render.tsx` - `renderWithProviders`, which wraps a component in the Hono client provider.

The `mockServiceWorker.js` script is served by the `msw/vite` plugin configured in `vitest.config.ts` (`mode: "worker-only"`), so there is no `public/` copy to maintain.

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

The same worker is wired into the `ui` project, so unit tests can opt into API mocking when needed. See `src/modules/dashboard/client/tasks/tasks-board.test.tsx` for a worked example.

## Reactivity diagnostics

The dashboard has a small evidence-loop suite that captures Solid's dev diagnostic and attribution channels with `@solidjs/diagnostics` and checks the stable invariants checked in next to the test that captures them:

```bash
pnpm test-integration  # includes the budgeted scenarios in src/modules/dashboard/client/tasks/task-actions.test.tsx
```

The budgets assert zero diagnostics, zero wasted recomputes, and **named application-scope** re-run caps for loading the dashboard, paging, updating, moving, and reshuffling tasks. Do not add total `maxReruns` caps: framework-internal effects and lazy component branches vary with timing and are not app regressions. Use the diagnostics logs/artifacts while building or changing UI to investigate re-runs, then keep only stable app-scope guards in tests. Add a scenario with `captureScenario` from `~/testing`, name it with a string literal, and add the matching entry to the test file's budget:

```
src/modules/dashboard/client/tasks/task-actions.test.tsx        # captures the scenarios
src/modules/dashboard/client/tasks/task-actions.budget.json    # budgets for that file only
```

Load the file with `loadBudgetFile` from `~/testing`; an unbudgeted scenario still fails loudly, but only against that test file's budgets. Keeping one small budget per test file means adding tests grows the suite instead of a shared monolith, and a change touches one reviewable JSON file. `pnpm test` also runs `src/testing/reactive-budgets.test.ts`, which fails if a budget file has no matching test, a test that captures scenarios has no budget, or the budget's scenario names and the test's `captureScenario` calls disagree.

The dev server exposes the diagnostics channels at `/__solid/diagnostics` (`GET` status; `POST {"method":"begin"|"end"|"whyDidRun"|"costs"}`) while `solid({ diagnostics: true })` is enabled. Use `whyDidRun`/`costs` (or `captureArtifact` + `artifact.attribution.reruns`/`feedbacks`) to understand a re-run while building or updating UI; do not blindly raise a budget in response. Name signals, memos and effects with `{ name: "..." }` so reports are readable; see `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` for every code and its repair.

## End-to-end tests (Playwright)

Real-browser E2E tests live in `e2e/` and run with [Playwright Test](https://playwright.dev). Unlike the Vitest projects above, these hit the **actual app** - the Solid client, the Hono Worker and its Cloudflare bindings (D1 via `cloudflare.config.ts`) all run for real. Specs can still reuse the integration suite's MSW handlers when they need a logged-in session.

```bash
pnpm test-e2e          # build + preview the production app, then run
pnpm test-e2e-ui       # interactive UI mode
pnpm test-e2e --headed # watch it in a real browser window
```

`playwright.config.ts` builds (`pnpm build`) and serves the production output with `pnpm preview` via its `webServer` block, so the suite exercises minified, hashed assets - the same thing that ships. It reuses a preview already running on port 4173, so repeat runs skip the build. `e2e/sign-in.spec.ts` is a worked example.

`e2e/task-board.spec.ts` covers the authenticated board: grouping, update, move between columns, delete, pagination and reshuffle. A real task board session needs a Spotify OAuth round-trip, so `e2e/msw-api.ts` runs the existing MSW handlers from `src/modules/*/tests/handlers.ts` in Node with `setupServer` and forwards browser `/api/**` requests to them through `page.route`. Task behaviour, fixtures and the mutable mock DB are shared with the integration tests; only the authenticated session is E2E-specific. The shipped Solid bundle, dialogs, forms and optimistic updates still run for real. The result is fast, offline and safe to run against the remote D1 database configured in `cloudflare.config.ts`.

For fast iteration, `E2E_TARGET=dev pnpm test-e2e` runs against `pnpm dev` instead. The dev server serves unbundled modules, so it is not representative for performance.

### Performance collection

`e2e/fixtures.ts` exports a `test` that installs an in-page `PerformanceObserver` before the app boots (see `e2e/performance.ts`). Every test therefore gets LCP, CLS, FCP, TTFB, an INP proxy, long tasks/TBT and resource counts. At the end of the test the snapshot is:

- attached to the Playwright report as `performance` (JSON),
- appended to `test-results/performance.jsonl`,
- printed as one `[perf] …` line.

Two environment flags tune it:

```bash
PERF_THROTTLE=1 pnpm test-e2e   # Slow 4G + 4x CPU
PERF_BUDGET=1 pnpm test-e2e     # assert the `lab` budgets in performance-budget.json
```

Both are calibrated against the production preview. A throttled run of the sign-in screen lands around LCP 2.3 s, CLS 0, TBT 50 ms. With `E2E_TARGET=dev` the numbers include unbundled dev modules, so `PERF_BUDGET` skips its assertions and prints a warning. Field data comes from the RUM setup (`POST /api/rum`). See `solid-performance` for budgets, RUM logging and current known performance issues.

All browser-mode projects need a Playwright browser once:
`pnpm exec playwright install chromium`.
