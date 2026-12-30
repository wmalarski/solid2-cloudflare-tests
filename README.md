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

Builds the app for production to Cloudflare's `.cloudflare/output/v1` build output.<br>
It correctly bundles Solid in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.<br>
Your app is ready to be deployed!

### `pnpm verify`

Runs the full validation gate: format/lint/type checks, Tailwind and i18n
checks, all Vitest projects, production build, and Sonda analysis with bundle
budgets. `pnpm verify:fast` runs only the quick part. CI runs `pnpm verify`.

### `vp run analyze`

Builds the app with source maps enabled and runs the [Sonda](https://sonda.dev)
bundle analyzer. Reports for the Worker and client builds are written to
`.sonda/` (open the generated HTML file for the build you are inspecting).

Sonda and source maps are enabled only for this command; `vp dev` and
`vp run build` stay lean.

## Development guides

Detailed contributor and agent guides live in `.agents/skills/` so they load on
demand instead of on every task:

- [App architecture, Worker/Hono, security and performance](.agents/skills/solid-app/SKILL.md)
- [UI components, recipes, Storybook and component tests](.agents/skills/solid-ui/SKILL.md)
- [Testing, MSW, reactivity budgets, E2E and performance collection](.agents/skills/solid-testing/SKILL.md)
- [Performance guard, budgets, RUM and current performance issues](.agents/skills/solid-performance/SKILL.md)
- [Solid context and provider conventions](.agents/skills/solid-context/SKILL.md)

Agent instructions live in [AGENTS.md](AGENTS.md). Solid 2.0 skills from
`solid-js`, `@solidjs/web`, `@solidjs/diagnostics` and `lxsmnsyc/solid-skills`
are configured in `opencode.jsonc` and `.agents/skills/` (see `skills-lock.json`).

## Deployment

Learn more about deploying your application with the [documentations](https://vite.dev/guide/static-deploy.html)
