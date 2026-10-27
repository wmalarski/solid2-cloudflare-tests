import { HTTPException } from "hono/http-exception";
import { describe, expect, it } from "vite-plus/test";
import { onErrorFallback } from "~/worker/errors";
import { factory } from "~/worker/factory";
import { methodNotAllowedFor } from ".";

const app = factory.createApp();

const routes = app
  .use("*", (context, next) => {
    context.set("requestId", "test-request-id");

    return next();
  })
  .use("*", methodNotAllowedFor(app))
  .get("/api/albums", (context) => context.text("albums"))
  .post("/api/rum", (context) => context.text("rum"))
  .delete("/api/tasks/:taskId", (context) => context.text("deleted"))
  // Mirrors a route group that guards every method before routing, like
  // `/api/albums` does with `authorizedMiddleware`.
  .use("/api/guarded/*", async () => {
    throw new HTTPException(401, { message: "Unauthorized" });
  })
  .get("/api/guarded/items", (context) => context.text("items"))
  .onError(onErrorFallback);

const request = (path: string, method: string) =>
  routes.request(`https://example.com${path}`, { method });

describe("method not allowed middleware", () => {
  it("answers 405 with an Allow header for a known path", async () => {
    const response = await request("/api/rum", "PUT");

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
    expect(await response.json()).toEqual({
      message: "Method not allowed",
      requestId: "test-request-id",
    });
  });

  it("lists every method the path accepts", async () => {
    const response = await request("/api/albums", "POST");

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, HEAD");
  });

  it("matches parameterised paths", async () => {
    expect((await request("/api/tasks/abc", "DELETE")).status).toBe(200);
    expect((await request("/api/tasks/abc", "POST")).status).toBe(405);
  });

  it("leaves unknown paths as 404", async () => {
    const response = await request("/api/does-not-exist", "POST");

    expect(response.status).toBe(404);
  });

  it("leaves a path with no methods as 404", async () => {
    expect((await request("/api/tasks", "GET")).status).toBe(404);
  });

  it("leaves a route guard's own answer alone", async () => {
    // A guard mounted for every method answers before the 404 exists, so there
    // is nothing for this middleware to rewrite.
    const response = await request("/api/guarded/items", "POST");

    expect(response.status).toBe(401);
    expect(response.headers.get("Allow")).toBeNull();
  });

  it("leaves the supported methods alone", async () => {
    expect((await request("/api/albums", "GET")).status).toBe(200);
    expect((await request("/api/rum", "POST")).status).toBe(200);
  });
});
