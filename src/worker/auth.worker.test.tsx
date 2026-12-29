import { drizzle } from "drizzle-orm/d1";
import { describe, expect, it } from "vite-plus/test";
import { initBetterAuth } from "~/integrations/better-auth/init";
import { schema } from "~/integrations/drizzle/schema";
import type { AppConfig } from "~/worker/env/schema";

const config: AppConfig = {
  BETTER_AUTH_URL: "http://localhost:8787",
  BETTER_AUTH_SECRET: "8f4c1d9a6b2e7f30a5c8d1e4b7f0a3c6d9e2b5f8",
  SPOTIFY_CLIENT_ID: "spotify-client-id",
  SPOTIFY_CLIENT_SECRET: "spotify-client-secret",
};

/**
 * The adapter is only queried by auth routes that read data; rate limiting and
 * `/ok` never touch it, so a placeholder D1 client is enough here.
 */
const createAuth = () => initBetterAuth({ config, db: drizzle({} as D1Database, { schema }) });

const ok = (auth: ReturnType<typeof createAuth>, ip: string) =>
  auth.handler(
    new Request(`${config.BETTER_AUTH_URL}/api/auth/ok`, {
      headers: { "cf-connecting-ip": ip },
    }),
  );

describe("better-auth rate limiting", () => {
  it("is enabled explicitly, not through NODE_ENV", async () => {
    const context = await createAuth().$context;

    // A Worker has no runtime NODE_ENV, so Better Auth's
    // `enabled: isProduction` default silently disabled this in production.
    expect(context.rateLimit.enabled).toBe(true);
    expect(context.rateLimit.storage).toBe("memory");
    expect(context.options.advanced?.ipAddress?.ipAddressHeaders).toEqual(["cf-connecting-ip"]);
  });

  it("buckets requests per CF-Connecting-IP", async () => {
    const auth = createAuth();
    const limitedIp = "198.51.100.10";

    let response: Response | undefined;
    for (let request = 0; request < 101; request += 1) {
      response = await ok(auth, limitedIp);
    }

    expect(response?.status).toBe(429);
    expect(response?.headers.get("x-retry-after")).toBeTruthy();

    // A second client must not inherit the first client's bucket. This fails if
    // the limiter cannot resolve CF-Connecting-IP and falls back to the shared
    // "no-trusted-ip" key.
    expect((await ok(auth, "198.51.100.11")).status).toBe(200);
  });
});
