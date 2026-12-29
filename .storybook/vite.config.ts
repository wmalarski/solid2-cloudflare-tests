import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";

/**
 * Vite config used only by Storybook.
 *
 * The root `vite.config.ts` wires up the Cloudflare Worker plugin, which
 * Storybook has no use for. This config keeps the plugins Storybook needs
 * (Paraglide + Tailwind + daisyUI); the Solid compiler is added in
 * `.storybook/main.ts` so the Vitest story runner gets it too.
 */
export default {
  define: {
    "globalThis.__PARAGLIDE_STATIC_LOCALE__": JSON.stringify("en"),
  },
  plugins: [paraglideVitePlugin({ project: "./project.inlang" }), tailwindcss()],
};
