# OpenCode workflow

- Load the matching project skill from `.agents/skills/` (or a package skill configured in `opencode.jsonc`) before editing that area.
- Delegate independent, focused work to subagents so it can run in parallel with your own work:
  - `ui-engineer` - `src/ui`, feature `client/` code, messages, styles, Storybook, browser component tests.
  - `worker-engineer` - `src/worker`, `src/integrations`, module `worker/` routes and contracts, Drizzle schema/migrations, `cloudflare.config.ts`.
  - `test-engineer` - browser/worker tests, MSW handlers and fixtures, diagnostics budgets, Playwright E2E specs.
  - `reviewer` - read-only review of current changes before finishing non-trivial work.
  - `perf-auditor` - read-only bundle budget, RUM/Web Vitals, D1/Spotify fan-out and performance investigation.
- Subagents run in the background with fresh context. Give each one the goal, relevant files, constraints, and what to report back; keep integration and the final validation loop in the parent session.
- The parent owns the full validation loop in `AGENTS.md`. Subagents run the targeted checks for their change and report the commands and results.
- Do not edit generated files (`worker-configuration.d.ts`, `src/paraglide/**`); regenerate them with the documented commands.
- Never edit or echo `.env*` or `.dev.vars*` secrets.
