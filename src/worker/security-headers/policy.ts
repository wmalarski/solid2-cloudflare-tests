/**
 * Content Security Policy and companion response headers.
 *
 * This module is the single source of truth for two delivery paths:
 *
 * - the Worker middleware (`./index.ts`), for `/api/*` and anything else the
 *   Worker renders or proxies;
 * - the `_headers` file generated at build time (`vite.config.ts`), for static
 *   assets that Cloudflare serves without invoking the Worker.
 *
 * Keep it dependency-free: `vite.config.ts` imports it in the Node build.
 */

type CspDirectives = Record<string, readonly string[]>;

/**
 * Production policy.
 *
 * - `img-src` allows the Spotify image CDN because album artwork comes from the
 *   API as absolute `https://i.scdn.co/...` URLs.
 * - `script-src` stays at `'self'`: the bundle is a same-origin module and the
 *   built HTML contains no inline scripts.
 * - `style-src` stays at `'self'`: styles ship in the Tailwind CSS file. Solid
 *   writes element styles through the CSSOM, which CSP does not govern.
 * - `upgrade-insecure-requests` is deliberately absent: Cloudflare only serves
 *   over HTTPS and HSTS covers the upgrade, while the directive would break the
 *   local `pnpm preview` / E2E suite, which runs over HTTP.
 */
const BASE_DIRECTIVES: CspDirectives = {
  "default-src": ["'self'"],
  "base-uri": ["'self'"],
  "connect-src": ["'self'"],
  "font-src": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "frame-src": ["'none'"],
  "img-src": ["'self'", "data:", "https://i.scdn.co"],
  "manifest-src": ["'self'"],
  "media-src": ["'self'"],
  "object-src": ["'none'"],
  "script-src": ["'self'"],
  "style-src": ["'self'"],
  "worker-src": ["'self'"],
};

/**
 * Dev-only relaxations: Vite serves unbundled modules, injects stylesheets at
 * runtime and talks to the browser over a WebSocket. None of this exists in the
 * production build.
 */
const DEV_DIRECTIVES: CspDirectives = {
  "connect-src": ["'self'", "ws:", "wss:"],
  "script-src": ["'self'", "'unsafe-inline'"],
  "style-src": ["'self'", "'unsafe-inline'"],
};

const PERMISSIONS_POLICY = [
  "accelerometer=()",
  "camera=()",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "payment=()",
  "usb=()",
].join(", ");

const serializeCsp = (directives: CspDirectives) =>
  Object.entries(directives)
    .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
    .join("; ");

export type SecurityHeaderOptions = {
  /** Relax the CSP for Vite's dev client. */
  dev?: boolean;
  /** Only send HSTS when the request is already on HTTPS. */
  secure?: boolean;
};

export const securityHeadersFor = ({
  dev = false,
  secure = false,
}: SecurityHeaderOptions = {}): Record<string, string> => {
  const directives = dev ? { ...BASE_DIRECTIVES, ...DEV_DIRECTIVES } : BASE_DIRECTIVES;

  const headers: Record<string, string> = {
    "Content-Security-Policy": serializeCsp(directives),
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": PERMISSIONS_POLICY,
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-Permitted-Cross-Domain-Policies": "none",
    "X-XSS-Protection": "0",
  };

  if (secure) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }

  return headers;
};

/**
 * Renders the Cloudflare `_headers` file for statically served assets.
 *
 * Assets only exist on Cloudflare, which always serves them over HTTPS, so this
 * uses the production policy and always includes HSTS.
 */
export const renderHeadersFile = (): string => {
  const lines = ["/*"];

  for (const [name, value] of Object.entries(securityHeadersFor({ secure: true }))) {
    lines.push(`  ${name}: ${value}`);
  }

  return `${lines.join("\n")}\n`;
};
