# AGENTS.md

## Solid 2.0

This project uses Solid 2.0 (`solid-js` 2.x with `@solidjs/web`). Components run
once; there is no re-render. Read `node_modules/solid-js/CHEATSHEET.md` before
writing Solid code, especially its last section, "What changed from 1.x".

Rules that matter most:

- Props are read, never destructured: `props.name` inside JSX, a memo, or an
  effect. `function Comp({ name })` loses reactivity. Pass values, not
  accessors: `<Child count={count()} />`.
- `createEffect(compute, apply)` takes two functions. The first reads reactive
  values and returns a result; the second receives it and performs side
  effects. One argument is an error.
- Stores are written through the draft:
  `setStore(s => { s.user.name = "Ada" })`. There are no path setters and no
  `produce`.
- Read reactive values inside JSX, a memo, or an effect, never at the top of a
  component body.
- Do not write a signal or store from a memo, an effect's compute function, or
  a component body. Write from event handlers, `onSettled`, or actions.
- Name signals, memos, and effects with `{ name: "..." }` so diagnostics and
  attribution reports are readable; the local
  `solid-named-primitive/named-reactive-primitive` lint rule enforces this.
- HTML attributes are lowercase and event handlers are camelCase (`onClick`,
  `tabindex`). `onClick={cond() ? a : b}` binds once; decide inside a stable
  handler.

Names that no longer exist, and what to use:

- `solid-js/web` -> `@solidjs/web`; `solid-js/store` -> `solid-js`
- `Suspense` -> `Loading`; `SuspenseList` -> `Reveal`; `ErrorBoundary` -> `Errored`
- `mergeProps` -> `merge`; `splitProps` -> `omit`; `unwrap` -> `snapshot`; `onMount` -> `onSettled`
- `createResource` -> an async `createMemo` or `createStore(fn)` read under `<Loading>`
- `createSelector` -> `createProjection`; `createComputed` -> `createMemo` or a two-function `createEffect`
- `batch` -> writes batch on a microtask (`flush()` applies them now); `on()` -> the compute half of `createEffect`
- `startTransition` / `useTransition` -> built in; `isPending()` reports an in-flight change
- `Index` -> `<For keyed={false}>`; `indexArray` -> `mapArray`; `createMutable` -> `createStore` with draft setters
- `onError` / `catchError` -> `<Errored>` or the `error` option of `createEffect`
- `classList` -> `class={{ active: isActive() }}`; `use:` directives -> `ref={factory(args)}`
- `Context.Provider` -> `<Context value={...}>`; `equalFn` -> `isEqual`; `getListener` -> `getObserver`

Tooling:

- Package skills: `node_modules/solid-js/skills/solid-2.0/SKILL.md` (primer),
  `node_modules/solid-js/skills/solid-2.0-cheatsheet/SKILL.md` (cheatsheet),
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` (every warning code and its fix),
  `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md` (capture evidence, assert budgets),
  `node_modules/@solidjs/web/skills/server-components/SKILL.md` (server components and slots).
- `pnpm check:tailwind` runs `tailwind-lint` against the Storybook CSS entry (the
  superset of app classes) using the headless Tailwind language server. Use
  `pnpm exec tailwind-lint --config ./src/storybook.css --auto --fix` for safe
  auto-fixes when it reports canonical or deprecated classes.
- A console warning with a bracketed code, such as
  `[REACTIVE_WRITE_IN_OWNED_SCOPE]`, is a defect. Look it up in the repair
  guide; do not suppress it.
- Verify a reactive change with `captureArtifact` and `expectNoDiagnostics`
  from `@solidjs/diagnostics`, or `POST /__solid/diagnostics` on the dev server
  with `{"method":"begin"}` ... `{"method":"end"}`. Use the diagnostics logs or
  `whyDidRun`/`costs` artifacts to investigate re-runs while changing UI; keep
  test budgets to structural diagnostics, waste, and named app scopes rather
  than total framework re-run counts.
- Lint with `eslint-plugin-solid/configs/v2-strict`; this project wires
  `v2-strict` through `vite.config.ts`.
- Docs: https://docs.solidjs.com/llms.txt (`/llms-full.txt` for the whole site);
  append `.md` to any page URL for its Markdown.

## Project skills

Load these on demand for work in this repository:

- `.agents/skills/solid-app/SKILL.md` - app architecture, Worker/Hono,
  integrations, security headers, request guards, performance.
- `.agents/skills/solid-ui/SKILL.md` - `src/ui` components, recipes,
  Storybook, component tests.
- `.agents/skills/solid-testing/SKILL.md` - Vitest projects, MSW fixtures,
  reactivity budgets, Playwright E2E, performance collection.
- `.agents/skills/solid-performance/SKILL.md` - performance guard, budgets,
  RUM/lab measurement, and current known performance issues.
- `.agents/skills/solid-context/SKILL.md` - project context and provider
  conventions.
- `.agents/skills/daisyui/SKILL.md` - official daisyUI 5 component, theme and
  usage rules. Load the relevant component guide before writing JSX with
  daisyUI classes.

General Solid 2.0 skills are vendored in `.agents/skills/` from
`lxsmnsyc/solid-skills` (see `skills-lock.json`): `app-setup`,
`async-boundaries`, `community-primitives`, `components-jsx`, `derived-state`,
`observability`, `reactivity`, `testing`, `typescript`. The project also uses
the `performance-optimization` skill.

## Code validation loop

Run the single full validation command before reporting a change as complete:

```bash
pnpm verify       # full gate: fast checks + build + Sonda analyze
```

`pnpm verify:fast` runs the quick part alone (format/lint/type checks, Tailwind
language-server diagnostics, i18n checks, and all Vitest projects). CI runs
`pnpm verify`, which adds `vp run build` and `vp run analyze`.

`vp run analyze` is the only build that enables source maps and the Sonda
plugin. It writes HTML reports for the Worker and client builds to `.sonda/`;
open the client report and check that the change did not grow the client bundle
unexpectedly. Mention any notable bundle size change in the final summary.

## Hono CLI

Run `npx hono --help` first, and use the CLI instead of a dev server.
