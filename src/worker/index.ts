import { dbMiddleware } from "~/integrations/drizzle/middleware";
import { factory } from "./factory";
import { authMiddleware, sessionMiddleware } from "~/integrations/better-auth/middleware";
import { albumsRoute } from "~/modules/dashboard/worker/albums";
import { artistsRoute } from "~/modules/dashboard/worker/artists";
import { playerRoute } from "~/modules/dashboard/worker/player";
import { tasksRoute } from "~/modules/dashboard/worker/tasks";
import { envMiddleware } from "./env/middleware";
import { SpotifyError, onSpotifyError } from "~/integrations/spotify/errors";
import { onEnvValidationError, EnvValidationError } from "./env/errors";
import { onErrorFallback } from "./errors";
import { csrfProtection } from "./csrf";
import { methodNotAllowedFor } from "./method-not-allowed";
import { requestBodyLimit } from "./request-body-limit";
import { requestLogger } from "./request-logger";
import { securityHeaders } from "./security-headers";
import { clientErrorsRoute } from "../modules/performance/worker/client-errors";
import { webVitalsRoute } from "../modules/performance/worker/web-vitals";

const app = factory.createApp();

const routes = app
  .use("*", requestLogger, securityHeaders)
  .use("*", methodNotAllowedFor(app))
  .use("/api/*", csrfProtection)
  .use("/api/*", requestBodyLimit)
  .route("/api/rum/errors", clientErrorsRoute)
  .route("/api/rum", webVitalsRoute)
  .use("/api/*", envMiddleware, dbMiddleware, authMiddleware)
  .all("/api/auth/*", async (context) => {
    const auth = context.get("auth");
    return auth.handler(context.req.raw);
  })
  .use("/api/*", sessionMiddleware)
  .route("/api/albums", albumsRoute)
  .route("/api/artists", artistsRoute)
  .route("/api/player", playerRoute)
  .route("/api/tasks", tasksRoute)
  .notFound((context) => {
    if (context.req.path.startsWith("/api/")) {
      return context.json({ message: "Not found", requestId: context.get("requestId") }, 404);
    }
    return context.env.ASSETS.fetch(context.req.raw);
  })
  .onError((error, context) => {
    switch (true) {
      case error instanceof EnvValidationError:
        return onEnvValidationError(error, context);
      case error instanceof SpotifyError:
        return onSpotifyError(error, context);
      default:
        return onErrorFallback(error, context);
    }
  });

export default routes;

export type AppType = typeof routes;
