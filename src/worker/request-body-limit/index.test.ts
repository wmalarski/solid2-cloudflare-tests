import { describe, expect, it } from "vite-plus/test";
import routes from "~/worker";
import { factory } from "~/worker/factory";
import { MAX_JSON_BODY_BYTES, requestBodyLimit } from ".";

const app = factory
  .createApp()
  .use("/api/*", requestBodyLimit)
  .get("/api/ping", (context) => context.text("pong"))
  .post("/api/empty", (context) => context.text("ok"))
  .post("/api/echo", async (context) => context.json(await context.req.json()));

const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request("https://example.com/api/echo", { method: "POST", body, headers });

const jsonBody = (length: number) => JSON.stringify({ note: "x".repeat(length) });

describe("request body limit middleware", () => {
  it("accepts a declared length within the limit", async () => {
    const body = jsonBody(32);
    const response = await app.request(
      post(body, {
        "content-length": String(body.length),
        "content-type": "application/json",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ note: "x".repeat(32) });
  });

  it("rejects a declared length over the limit", async () => {
    // The body itself is small: the header alone must trigger the rejection.
    const response = await app.request(
      post(jsonBody(1), { "content-length": String(MAX_JSON_BODY_BYTES + 1) }),
    );

    expect(response.status).toBe(413);
    expect(await response.text()).toContain("must not exceed");
  });

  it("rejects a streamed body over the limit", async () => {
    const response = await app.request(post("x".repeat(MAX_JSON_BODY_BYTES + 1)));

    expect(response.status).toBe(413);
  });

  it("accepts a streamed body within the limit and replays it downstream", async () => {
    const body = jsonBody(32);
    const response = await app.request(post(body, { "content-type": "application/json" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ note: "x".repeat(32) });
  });

  it("lets bodyless posts through", async () => {
    const response = await app.request("https://example.com/api/empty", { method: "POST" });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("ok");
  });

  it("ignores requests without a body", async () => {
    const response = await app.request("https://example.com/api/ping");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("pong");
  });

  it("rejects a malformed Content-Length header", async () => {
    const response = await app.request(post(jsonBody(1), { "content-length": "not-a-number" }));

    expect(response.status).toBe(400);
  });
});

describe("app wiring", () => {
  // `/api/rum` is registered before the other API routes, so the limit has to
  // be mounted ahead of every route to cover it too.
  it.each(["/api/rum", "/api/tasks"])("limits oversized bodies on %s", async (path) => {
    const response = await routes.request(`https://example.com${path}`, {
      body: "x".repeat(MAX_JSON_BODY_BYTES + 1),
      headers: { "content-type": "application/json" },
      method: "POST",
    });

    expect(response.status).toBe(413);
  });
});
