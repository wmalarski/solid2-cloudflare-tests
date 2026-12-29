---
name: solid-ui
description: "Project conventions for components in src/ui and feature modules of this Solid 2.0 app. Use when adding, changing or reviewing a component, a tailwind-variants recipe, a Storybook story, a component behaviour test, component styling, i18n usage, or a component that needs context."
---

# UI components

## Layout and patterns

- Generic primitives live in `src/ui/<component>/` as:
  - `<component>.tsx` - the Solid 2.0 component.
  - `<component>.recipe.ts` - a `tailwind-variants/lite` (`tv` from `src/ui/utils/tv.ts`) recipe using Tailwind and daisyUI classes.
  - `<component>.stories.tsx` - Storybook stories.
  - `<component>.browser.test.tsx` - Vitest browser-mode behaviour tests.
- Feature composition lives in `src/modules/<feature>/`, with `client/` for browser code, `worker/` for Worker routes, and topic folders under `client/` as needed (`data-contexts/`, `primitives/`, `tasks/`, `currently-playing-section/`).
- `@solidjs/web` is the JSX runtime (`"jsxImportSource": "@solidjs/web"` in `tsconfig.app.json`), and `~/*` aliases `src/*`.
- Read props instead of destructuring them, and pass values (`count={count()}`) instead of accessors. See the `components-jsx` skill for `lazy`, `clientOnly`, and compiler-inlineable JSX.
- When a component wraps a native element and accepts recipe variants, omit the variant props from the spread and forward them to the recipe:

```tsx
const buttonOmit = ["behaviour", "color", "isLoading", "shape", "size", "variant"] as const;
export type ButtonProps = ComponentVariantProps<"button", typeof buttonRecipe>;

export const Button: Component<ButtonProps> = (props) => {
  const withoutVariants = omit(props, ...buttonOmit);

  return (
    <button
      {...withoutVariants}
      class={buttonRecipe({
        behaviour: props.behaviour,
        class: props.class,
        color: props.color,
        isLoading: props.isLoading,
        shape: props.shape,
        size: props.size,
        variant: props.variant,
      })}
    />
  );
};
```

- Build class names through the recipe (or `class` array/object form); do not concatenate class strings or use `classList`.
- Use `createUniqueId()` for ids; do not use `crypto.randomUUID()` for UI ids.
- Contexts and providers follow the project's `solid-context` skill. Existing examples include `FieldRoot` / `useFieldContext` in `src/ui/field/field.tsx`, `AuthContextProvider`, and `HonoClientContextProvider`.
- Translations come from Paraglide: import `{ m }` from `~/paraglide/messages.js` and call the typed message function (e.g. `m.common_close_dialog()`). There is no i18n context provider. Locale-aware date and artist formatting lives in `src/integrations/i18n/formatters.ts`.
- Use the official daisyUI skill in `.agents/skills/daisyui/SKILL.md` (and its component guides) for daisyUI component structure, modifiers, semantic colors and themes.
- `pnpm check:tailwind` runs Tailwind language-server diagnostics over all files discovered from `src/storybook.css` (the superset stylesheet). Use `pnpm exec tailwind-lint --config ./src/storybook.css --auto --fix` for safe canonical/deprecated-class fixes.

## CSS sources

- `src/index.css` is the production client stylesheet. It uses `source(none)` with explicit application sources and a restricted daisyUI `include` list to keep unused components out of the client bundle.
- `src/storybook.css` serves Storybook and browser tests and scans/includes the full UI library.
- When an app module starts importing another `src/ui` component, add its directory to `src/index.css` and its daisyUI component to the `include` list in both CSS files.

## Storybook

The `src/ui` component library is documented with [Storybook](https://storybook.js.org) using the `storybook-solidjs-vite` framework (Solid 2).

```bash
pnpm storybook        # dev server on http://localhost:6006
pnpm build-storybook  # static build into ./storybook-static
pnpm test-storybook   # run story tests (Vitest browser mode + Playwright)
```

Configuration lives in `.storybook/`:

- `main.ts` - stories/addons/framework and the `~/*` alias.
- `vite.config.ts` - Storybook-only Vite config (Paraglide + Tailwind + daisyUI). The app's root `vite.config.ts` is not used because it wires up the Cloudflare Worker plugin, which Storybook does not need.
- `preview.tsx` - global theme decorator and imports the Storybook/library stylesheet (`src/storybook.css`).

Stories are colocated with the components as `src/ui/**/*.stories.tsx`. Visual review lives in Storybook (`pnpm storybook`). Interactive stories (`Dialog`, `AlertDialog`, the controlled `Menu` dropdown) assert behaviour with `play` functions from `storybook/test`; run them with `pnpm test-storybook`.

## Component tests

The `src/ui` components have behaviour tests colocated as `src/ui/**/*.browser.test.tsx`. They run in [Vitest browser mode](https://vitest.dev/guide/browser) against a real Chromium page via Playwright, which lets them exercise real DOM behaviour.

```bash
pnpm test-browser     # run all browser-mode tests (including src/ui)
```

- Assert behaviour with DOM matchers (`@vitest/browser` jest-dom matchers such as `toHaveClass`, `toHaveTextContent`, `toBeVisible`).
- The `src/ui` tests intentionally keep no screenshot assertions, because they proved flaky. Screenshot helpers are used by composed-UI browser tests instead (see the `solid-testing` skill).
- Render UI primitives with `renderUi` from `~/testing/render`. It attaches a `data-testid="ui-container"` container to `document.body`.
- Components that talk to the Hono API should use `renderWithProviders` from `~/testing` instead, which also provides the Hono client context and MSW worker.
- `src/testing/test-setup.ts` loads the library CSS, resets MSW, and tears down the DOM and reactive roots after each test.
- Remember Solid 2.0's write lag: call `flush()` before asserting on reactive state written earlier. See the `testing` skill for Vitest project configuration and diagnostics assertions.

## Related

- `components-jsx` - `lazy`, `clientOnly`, compiler JSX rules.
- `solid-context` - context and provider conventions in this repository.
- `solid-testing` - integration tests, MSW, reactivity budgets, E2E and performance collection.
- `async-boundaries` - where `Loading` and `Errored` wrap component output that reads async state.
