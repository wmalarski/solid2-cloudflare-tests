import { methodNotAllowed } from "hono/method-not-allowed";
import type { AppEnv } from "~/worker/factory";
import { factory } from "~/worker/factory";

type App = ReturnType<typeof factory.createApp>;

/**
 * Answers `405` with an `Allow` header when a path exists for another method.
 *
 * Without it, `PUT /api/rum` or `POST /api/tasks` falls through to `notFound`
 * and reads as a missing route, which hides a client bug. Only paths that are
 * registered for *some* method are affected: unknown paths keep their 404, and
 * `/api/auth/*` is registered with `.all()`, so better-auth keeps answering
 * every method itself.
 *
 * Only a 404 can be rewritten, so a route group that guards every method with
 * `.use(...)` — `/api/albums`, `/api/artists`, `/api/player` — answers 401/403
 * first and shows its 405 to authenticated callers only. `/api/tasks` and
 * `/api/rum` have no such guard and answer 405 to everyone.
 *
 * Must be mounted before the routes it guards and passed the app it is mounted
 * on; Hono builds the method table from `app.routes` on the first request.
 */
export const methodNotAllowedFor = (app: App) =>
  methodNotAllowed<AppEnv>({
    app,
    onMethodNotAllowed: (context, methods) =>
      context.json({ message: "Method not allowed", requestId: context.get("requestId") }, 405, {
        Allow: methods.join(", "),
      }),
  });
