import { describe, expect, it } from "vite-plus/test";
import { factory } from "~/worker/factory";
import { securityHeaders } from ".";
import { renderHeadersFile, securityHeadersFor } from "./policy";

const app = factory
  .createApp()
  .use("*", securityHeaders)
  .get("/", (context) => context.text("ok"))
  .delete("/empty", (context) => context.body(null, 204));

const get = (origin: string) => app.request(`${origin}/`);

describe("security headers middleware", () => {
  it("adds the policy to a successful response", async () => {
    const response = await get("https://example.com");
    const expected = securityHeadersFor({ dev: import.meta.env.DEV, secure: true });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("ok");

    for (const [name, value] of Object.entries(expected)) {
      expect(response.headers.get(name)).toBe(value);
    }
  });

  it("omits HSTS on plain HTTP", async () => {
    const response = await get("http://localhost:4173");

    expect(response.headers.get("strict-transport-security")).toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("leaves empty responses empty", async () => {
    const response = await app.request("https://example.com/empty", { method: "DELETE" });

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("securityHeadersFor", () => {
  it("locks down framing, sniffing and referrers", () => {
    const headers = securityHeadersFor();
    const csp = headers["Content-Security-Policy"];

    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(headers["Cross-Origin-Resource-Policy"]).toBe("same-origin");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("img-src 'self' data: https://i.scdn.co");
  });

  it("only allows inline code and WebSockets in development", () => {
    const production = securityHeadersFor()["Content-Security-Policy"];
    const development = securityHeadersFor({ dev: true })["Content-Security-Policy"];

    expect(production).not.toContain("'unsafe-inline'");
    expect(production).not.toContain("ws:");
    expect(development).toContain("connect-src 'self' ws: wss:");
    expect(development).toContain("script-src 'self' 'unsafe-inline'");
  });

  it("adds HSTS only for secure requests", () => {
    expect(securityHeadersFor({ secure: true })["Strict-Transport-Security"]).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(securityHeadersFor()["Strict-Transport-Security"]).toBeUndefined();
  });
});

describe("renderHeadersFile", () => {
  it("renders one Cloudflare rule with every production header", () => {
    const file = renderHeadersFile();
    const lines = file.trimEnd().split("\n");

    expect(lines[0]).toBe("/*");
    expect(file).toContain(
      `  Content-Security-Policy: ${securityHeadersFor()["Content-Security-Policy"]}\n`,
    );
    expect(file).toContain("  Strict-Transport-Security: max-age=31536000; includeSubDomains\n");

    for (const name of Object.keys(securityHeadersFor({ secure: true }))) {
      expect(lines.some((line) => line.trimStart().startsWith(`${name}: `))).toBe(true);
    }
  });
});
