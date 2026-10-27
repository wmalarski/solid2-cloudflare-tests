import { factory } from "~/worker/factory";
import { securityHeadersFor } from "./policy";

/**
 * Adds security headers to every response the Worker returns.
 *
 * Runs after the handler instead of before it so it also covers error responses
 * and bodies streamed from the assets binding, whose headers are immutable.
 * Static assets do not reach the Worker (`run_worker_first` only matches
 * `/api/*`); they get the same policy from the generated `_headers` file.
 *
 * Deliberately not `hono/secure-headers`: that middleware writes through
 * `context.res.headers`, which throws on the immutable headers of a `fetch`
 * response, and its options are resolved once at construction, so it cannot
 * make HSTS conditional on the request protocol. The policy itself stays in
 * `./policy.ts`, shared with the `_headers` file.
 */
export const securityHeaders = factory.createMiddleware(async (context, next) => {
  await next();

  const headers = securityHeadersFor({
    dev: import.meta.env.DEV,
    secure: new URL(context.req.url).protocol === "https:",
  });

  const response = context.res;
  const responseHeaders = new Headers(response.headers);

  for (const [name, value] of Object.entries(headers)) {
    responseHeaders.set(name, value);
  }

  context.res = new Response(response.body, {
    headers: responseHeaders,
    status: response.status,
    statusText: response.statusText,
  });
});
