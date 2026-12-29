import { sValidator } from "@hono/standard-validator";
import { logError } from "~/integrations/logger";
import { factory } from "~/worker/factory";
import { clientErrorReportSchema } from "../contract";
import { clientErrorRateLimit } from "./rate-limit";

export const clientErrorsRoute = factory
  .createApp()
  .use(clientErrorRateLimit)
  .post("/", sValidator("json", clientErrorReportSchema), (context) => {
    const requestId = context.get("requestId");
    const { boundaryPath, connection, error, ownerPath, path } = context.req.valid("json");

    logError("client_error", {
      requestId,
      connection,
      path,
      error,
      ownerPath,
      boundaryPath,
    });

    return context.body(null, 204);
  });
