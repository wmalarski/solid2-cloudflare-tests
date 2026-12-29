import { describe, expect, it } from "vite-plus/test";
import { onErrorFallback } from "~/worker/errors";
import { factory } from "~/worker/factory";
import { csrfProtection } from ".";

const app = factory
  .createApp()
  .use("/api/*", csrfProtection)
  .get("/api/rum", (context) => context.text("ok"))
  .post("/api/rum", async (context) => context.json(await context.req.json()))
  .onError(onErrorFallback);

const crossSite = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };
const sameSite = { origin: "https://example.com", "sec-fetch-site": "same-origin" };

const request = (method: string, headers: Record<string, string>, body?: string) =>
  app.request("https://example.com/api/rum", { method, headers, body });

describe("csrf middleware", () => {
  it("blocks a cross-site text/plain post", async () => {
    const response = await request("POST", { ...crossSite, "content-type": "text/plain" }, "{}");

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      message: "Cross-site request blocked",
      requestId: "unknown",
    });
  });

  it("blocks a cross-site multipart post", async () => {
    const response = await request(
      "POST",
      { ...crossSite, "content-type": "multipart/form-data; boundary=x" },
      "--x--",
    );

    expect(response.status).toBe(403);
  });

  it("blocks a post whose content type is missing", async () => {
    // `hono/csrf` treats an absent content type as `text/plain`, the shape a
    // form with no `enctype` sends.
    const response = await request("POST", crossSite, "{}");

    expect(response.status).toBe(403);
  });

  it("blocks a request that carries neither origin nor sec-fetch-site", async () => {
    const response = await request("POST", { "content-type": "text/plain" }, "{}");

    expect(response.status).toBe(403);
  });

  it("allows the same origin", async () => {
    const response = await request("POST", { ...sameSite, "content-type": "text/plain" }, "{}");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({});
  });

  it("allows a cross-site JSON post, which only a preflight can send", async () => {
    // A cross-origin `application/json` request needs a CORS preflight, and the
    // app never answers one, so the browser drops it before it arrives.
    const response = await request(
      "POST",
      { ...crossSite, "content-type": "application/json" },
      "{}",
    );

    expect(response.status).toBe(200);
  });

  it("answers before routing, so an unknown path sees the same 403", async () => {
    // The guard runs ahead of the router by design: an unsafe form-shaped
    // request is rejected before the app can decide the path is missing.
    const response = await app.request("https://example.com/api/does-not-exist", {
      method: "POST",
      headers: { ...crossSite, "content-type": "text/plain" },
      body: "{}",
    });

    expect(response.status).toBe(403);
  });

  it("leaves safe methods alone", async () => {
    const response = await request("GET", crossSite);

    expect(response.status).toBe(200);
  });
});
