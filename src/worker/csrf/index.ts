import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { factory } from "~/worker/factory";

const guard = csrf();

/**
 * Blocks cross-site form posts on `/api/*`.
 *
 * The API only reads JSON, and a browser cannot send `application/json`
 * cross-origin without a preflight this app never approves. What a hostile page
 * *can* send is a form: `text/plain`, `multipart/form-data` or
 * `application/x-www-form-urlencoded`, and `c.req.json()` parses the body
 * without looking at the content type. A crafted `text/plain` form therefore
 * reaches the cookie-authenticated handlers (`PUT /api/player/start-resume`,
 * `DELETE /api/tasks/:id`) unless something rejects it.
 *
 * `hono/csrf` does exactly that: on unsafe methods it rejects form-shaped
 * requests whose `Origin` and `Sec-Fetch-Site` are not same-origin. JSON
 * requests pass through untouched, which is fine because the preflight already
 * stops them cross-site.
 *
 * Like any CSRF guard mounted ahead of the router, it answers before the route
 * is known: an unsafe form-shaped request to a path that does not exist gets
 * the same 403 instead of a 404. JSON clients still see the 404.
 *
 * Hono throws its own `Response("Forbidden")` with no message, which
 * `onErrorFallback` would render as "Request failed", so the 403 is translated
 * to the API's error shape here.
 */
export const csrfProtection = factory.createMiddleware(async (context, next) => {
  try {
    await guard(context, next);
  } catch (error) {
    if (error instanceof HTTPException && error.status === 403) {
      throw new HTTPException(403, { message: "Cross-site request blocked" });
    }

    throw error;
  }
});
