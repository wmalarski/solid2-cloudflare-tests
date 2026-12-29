import { sValidator } from "@hono/standard-validator";
import * as v from "valibot";
import { logError } from "~/integrations/logger";
import { factory } from "~/worker/factory";
import { clientErrorRateLimit } from "./rate-limit";

const errorSchema = v.object({
  name: v.pipe(v.string(), v.maxLength(128)),
  message: v.pipe(v.string(), v.maxLength(2_048)),
  stack: v.optional(v.pipe(v.string(), v.maxLength(8_192))),
});

const reportSchema = v.object({
  path: v.pipe(v.string(), v.maxLength(512)),
  connection: v.optional(v.pipe(v.string(), v.maxLength(32))),
  error: errorSchema,
  ownerPath: v.optional(v.pipe(v.string(), v.maxLength(1_024))),
  boundaryPath: v.optional(v.pipe(v.string(), v.maxLength(1_024))),
});

export const clientErrorsRoute = factory
  .createApp()
  .use(clientErrorRateLimit)
  .post("/", sValidator("json", reportSchema), (context) => {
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
