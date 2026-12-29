---
name: solid-performance
description: "Project performance guard and current performance issues for this Solid 2.0 + Cloudflare Worker app. Use when changing performance budgets, RUM/web-vitals, client or Worker bundle size, image loading/layout shift, D1 queries, Spotify request fan-out, or when profiling a slow dashboard. Load performance-optimization for the general method; this skill holds project-specific facts."
---

# Project performance

General method lives in `.agents/skills/performance-optimization/SKILL.md` (vendored; do not edit) and its checklist in `.agents/references/performance-checklist.md`. This skill holds only the project-specific guard and current known gaps.

## Source of truth

| Area | Files / command |
| --- | --- |
| Thresholds | `performance-budget.json` (`client`, `worker`, `webVitals`, `lab`) |
| Build byte budget | `scripts/check-bundle-budget.mjs`; run by `pnpm build` / `pnpm analyze`, standalone `pnpm budget` |
| Field RUM | `src/modules/performance/client/report-web-vitals.ts` -> `POST /api/rum` -> `src/modules/performance/worker/web-vitals.ts` |
| Client errors | `src/modules/performance/client/report-client-errors.ts` -> `POST /api/rum/errors` -> `src/modules/performance/worker/client-errors.ts` |
| RUM thresholds/logging | `src/modules/performance/worker/budget.ts`, `src/modules/performance/worker/rate-limit.ts` |
| Lab E2E | `e2e/fixtures.ts`, `e2e/performance.ts` |
| Stylesheet scanning | `src/index.css` (app subset), `src/storybook.css` (full UI library) |

## Commands

```bash
pnpm build && pnpm budget     # production build + byte budgets
pnpm analyze                  # source maps + Sonda reports in .sonda/ + budget
pnpm test-e2e                 # production preview; logs one [perf] line per test
PERF_THROTTLE=1 pnpm test-e2e # Slow 4G + 4x CPU
PERF_BUDGET=1 pnpm test-e2e   # assert the `lab` budgets; skipped for E2E_TARGET=dev
```

Rules:

- `performance-budget.json` is the single threshold source. Raise a limit only in the change that adds the weight and say why in the same commit. `pnpm budget` checks the last `.cloudflare/output/v1` build (falling back to `dist/`).
- Check client bundle growth in the `.sonda/` report from `pnpm analyze` and mention notable changes in the final summary. Last local check (2026-12-29): client JS 92.2/93 kB across 10 chunks (includes the lazy 9.5 kB dashboard chunk, not fetched at sign-in), CSS 10.3/12.5 kB, largest client chunk 73.0/90 kB, Worker entry 257.7/280 kB, Worker JS total 426.0/450 kB.
- Production CSS scans only explicit app/UI/recipe sources with a restricted daisyUI `include` list (see `solid-app`). Do not add docs, tests, stories, `.agents`, or other root markdown to Tailwind scanning, and keep `src/index.css` and `src/storybook.css` in sync when adding UI primitives.
- E2E measurements run against the production preview. Dev-server numbers (`E2E_TARGET=dev`) are not representative and skip lab assertions. Last snapshots are in `test-results/performance.jsonl`.
- RUM is public and rate-limited on purpose (the sign-in screen reports before a session exists). Reports are batched, sent with `sendBeacon` or `fetch(..., { keepalive: true })`, and never block rendering. Enabled in production, or locally with `?vitals`. The Worker logs one JSON line per metric: `web_vital` (info) or `web_vital_budget_exceeded` (warn) when above the `poor` boundary in `performance-budget.json`; fields include the pathname and the connection's `effectiveType`, with no user id and no query string. Boundary errors are captured with `configureClientErrors` in `src/client-setup.ts` and posted to `/api/rum/errors` the same way; the Worker logs `client_error` (error) with the pathname, connection, serialized error and owner/boundary paths.
- There is no CI pipeline yet. When one is added, run `pnpm build && pnpm budget` (and optionally `PERF_BUDGET=1 pnpm test-e2e`).

## Open performance issues (verified 2026-12-29)

Measure before and after using the commands above. Do not cite the deleted October 2026 `PERF.md` baseline numbers as current (the file remains in git history if the method is needed).

1. **Spotify related-album server fan-out and cache key.** `getSpotifyRelatedAlbums` in `src/integrations/spotify/fetch.ts` fans out related-artist calls and then up to `MAX_RELATED_ARTISTS = 10` artist-albums calls (metadata cache TTL 300 s, artist albums 60 s). The Cache API key is the request URL only, with no market/country, while Spotify catalogue responses can vary by market. If touching this, consider an explicit market and include it in the cache key; count requests before widening the fan-out.
2. **No synthetic CI gate.** Byte budgets run on local builds and RUM exists, but no CI config enforces either yet.

## Already addressed (do not re-open from old notes)

- `accessTokenMiddleware` is applied only to `POST /api/tasks` in `src/modules/dashboard/worker/tasks.ts`. `GET`, `PUT`, and `DELETE` still run `authorizedMiddleware` but no longer perform a Spotify account lookup or `auth.api.getAccessToken` on every dashboard board load.
- Dashboard card layout shift (CLS) is fixed: `AlbumImage` gives the `<figure>` a fixed square (`aspect-square max-w-full shrink-0` plus the `containerSize`/`size` width) so daisyUI's `figure > *` image cannot reflow the card body; the currently-playing card passes `containerSize={112}` to match its `h-28` skeleton. Task-board columns use equal `minmax(38.125rem,1fr)` tracks so skeleton-to-data swaps keep column widths stable. `PERF_BUDGET=1 pnpm test-e2e` reports CLS 0 on the board; keep the currently-playing cover eager/high priority.
- The dashboard is lazy-loaded behind the auth session branch in `src/App.tsx` with an explicit `Errored`/`Loading` boundary; `AuthContextProvider` owns the single root boundary, so sign-in does not fetch the dashboard chunk. The client JS budget is 93 kB because the total now includes lazy chunks (sign-in main chunk is ~73 kB vs ~80 kB before).
- `CurrentlyPlayingSection` has its own `Errored`/`Loading` boundary; a slow or failed player request no longer suspends the task board. Keep the footer isolated.
- `AlbumImage` sets `width`/`height`, `srcset`/`sizes`, `decoding="async"`, and defaults to `loading="lazy"`; the currently-playing card opts into `loading="eager"` and `fetchpriority="high"`. The old closed-details-dialog 640 px fetch is handled at the image-loading level; recheck request counts before restructuring dialogs.
- The details dialog loads primary-artist and related-artist albums through one `GET /api/artists/details?artistIds=` request (the Worker fetches both branches in parallel and keeps the related fan-out capped) and caches successful responses client-side for 60 s, so reopening a dialog does not refetch. Keep the client requests at one per open/cache miss and preserve the retry path for failures.
- Explicit Tailwind sources and the restricted daisyUI `include` list are in place (client CSS ~10.4 kB gzip). Do not restore automatic content detection.
- Task ordering is intentionally seeded random (`startSeed` + `randomValue`, tie-broken by `id`) to support shuffle. Do not apply the old `ORDER BY created_at` recommendation without replacing that design.

## Related skills

- `performance-optimization` - general measure/verify/keep-or-revert workflow and optimization patterns.
- `solid-app` - architecture, Worker/Hono, build and stylesheet configuration.
- `solid-testing` - Vitest projects, MSW, reactivity budgets and Playwright E2E.
- `solid-ui` - components, recipes and Storybook.
