import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { schema } from "~/integrations/drizzle/schema";
import type { AppConfig } from "~/worker/env/schema";
import type { DbInstance } from "../drizzle/init";

type InitBetterAuthArgs = {
  config: AppConfig;
  db: DbInstance;
};

export const initBetterAuth = ({ config, db }: InitBetterAuthArgs) => {
  return betterAuth({
    baseURL: config.BETTER_AUTH_URL,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [config.BETTER_AUTH_URL],
    socialProviders: {
      spotify: {
        clientId: config.SPOTIFY_CLIENT_ID,
        clientSecret: config.SPOTIFY_CLIENT_SECRET,
        scope: ["user-read-currently-playing", "user-modify-playback-state"],
      },
    },
    advanced: {
      ipAddress: {
        // Cloudflare terminates the connection and sets CF-Connecting-IP at the
        // edge; it does not add X-Forwarded-For, which is the only header Better
        // Auth trusts by default. Without this every request shares one
        // "no-trusted-ip" bucket.
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    rateLimit: {
      // Better Auth only turns this on when NODE_ENV === "production", and a
      // Worker has no runtime NODE_ENV (it is statically replaced at build time
      // and the Vite build does not do that), so the default was off in
      // production. Enable it explicitly instead of depending on NODE_ENV.
      enabled: true,
      // Counters are per isolate: they raise the cost of brute forcing an auth
      // endpoint, but they do not coordinate across Cloudflare's edge. Keep an
      // edge rate limiting rule in front of /api/auth/* for a global quota.
      storage: "memory",
    },
  });
};

export type AuthInstance = ReturnType<typeof initBetterAuth>;

export type AccessTokens = Awaited<ReturnType<AuthInstance["api"]["getAccessToken"]>>;
