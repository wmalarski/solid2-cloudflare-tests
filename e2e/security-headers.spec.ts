import { expect, test } from "./fixtures";

/**
 * Security headers must be applied by both delivery paths:
 *
 * - the document and static assets are served directly by Cloudflare, so they
 *   come from the generated `_headers` file;
 * - `/api/*` is routed through the Worker, whose middleware adds them.
 *
 * See `src/worker/security-headers/policy.ts` for the policy itself.
 */
const assertSecurityHeaders = (
  headers: Record<string, string>,
  { hsts = true }: { hsts?: boolean } = {},
) => {
  const csp = headers["content-security-policy"];

  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["cross-origin-resource-policy"]).toBe("same-origin");

  if (hsts) {
    expect(headers["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");
  }

  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("script-src 'self'");
};

test.describe("security headers", () => {
  test("are served with the document", async ({ request }) => {
    const response = await request.get("/");

    expect(response.ok()).toBe(true);
    assertSecurityHeaders(response.headers());
  });

  test("are served with API responses", async ({ request }) => {
    const response = await request.get("/api/does-not-exist");

    expect(response.status()).toBe(404);
    // The Worker only sends HSTS when the request itself is HTTPS; the preview
    // server used by the suite is plain HTTP. HTTPS behaviour is unit-tested in
    // `src/worker/security-headers/index.worker.test.tsx`.
    assertSecurityHeaders(response.headers(), { hsts: false });
  });
});
