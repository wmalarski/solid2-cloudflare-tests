import type { Page, Request } from "@playwright/test";
import { HttpResponse, http } from "msw/http";
import { setupServer } from "msw/node";
import { authHandlers } from "~/modules/auth/tests/handlers";
import { dashboardHandlers } from "~/modules/dashboard/tests/handlers";
import type { TaskStatus } from "~/modules/dashboard/client/primitives/validation";
import { webVitalsHandlers } from "~/modules/performance/tests/handlers";
import { getMockDb, resetMockDb, seedMockDb } from "~/testing/msw/db";
import type { MockTask } from "~/modules/dashboard/tests/fixtures";

/**
 * Reuses the Vitest MSW handlers for Playwright E2E tests.
 *
 * The handlers normally run in the browser through `setupWorker`. In E2E the
 * production bundle is served by `pnpm preview` and has no service worker, so
 * the same handlers run in the Playwright test process through `setupServer`
 * instead. A `page.route` bridge forwards every browser `/api/**` request to
 * Node's patched `fetch`, then fulfils the browser request with MSW's response.
 *
 * MSW keeps relative handler paths as-is in Node unless a `location` exists.
 * The bridge installs one from the first request's origin, which lets the
 * existing `/api/...` handlers match without a second set of absolute paths.
 *
 * The board needs an authenticated session and a real one requires Spotify
 * OAuth. The session handler below is the only E2E-specific handler; task and
 * player behaviour, fixtures and the mutable mock DB are shared with the
 * integration tests.
 */

const CREATED_AT = "2026-01-01T00:00:00.000Z";

const SESSION = {
  session: {
    createdAt: CREATED_AT,
    expiresAt: "2030-01-01T00:00:00.000Z",
    id: "e2e-session",
    ipAddress: "127.0.0.1",
    token: "e2e-session-token",
    updatedAt: CREATED_AT,
    userId: "e2e-user",
  },
  user: {
    createdAt: CREATED_AT,
    email: "e2e@example.com",
    emailVerified: true,
    id: "e2e-user",
    image: null,
    name: "E2E User",
    updatedAt: CREATED_AT,
  },
};

const sessionHandler = () => http.get("/api/auth/get-session", () => HttpResponse.json(SESSION));

/** The shared handler list, plus the authenticated session the board needs. */
const server = setupServer(
  sessionHandler(),
  ...dashboardHandlers,
  ...authHandlers,
  ...webVitalsHandlers,
);

export const startMsw = (): void => {
  server.listen({ onUnhandledFrame: "error" });
};

export const stopMsw = (): void => {
  server.close();
};

/** Restores the default handlers and seeded D1 data between tests. */
export const resetMsw = (): void => {
  server.resetHandlers();
  resetMockDb();
};

/**
 * Makes MSW resolve relative handler paths against the app origin.
 *
 * `setupServer` normally runs in Node where `location` is undefined, so
 * `normalizePath` leaves `/api/tasks` relative and it never matches an absolute
 * request URL. A URL instance is enough: MSW only reads `href` and `origin`.
 */
const installLocation = (url: string): void => {
  if (typeof globalThis.location !== "undefined") {
    return;
  }

  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: new URL(url),
  });
};

const REQUEST_HEADERS_TO_DROP = new Set([
  "connection",
  "content-length",
  "host",
  "transfer-encoding",
]);

const RESPONSE_HEADERS_TO_DROP = new Set([
  "content-encoding",
  "content-length",
  "transfer-encoding",
]);

const requestHeaders = async (request: Request): Promise<Record<string, string>> => {
  const headers = await request.allHeaders();

  for (const name of REQUEST_HEADERS_TO_DROP) {
    delete headers[name];
  }

  return headers;
};

const responseHeaders = (response: Response): Record<string, string> => {
  const headers = Object.fromEntries(response.headers);

  for (const name of RESPONSE_HEADERS_TO_DROP) {
    delete headers[name];
  }

  return headers;
};

export type BoardRequest = {
  body: unknown;
  method: string;
  page: number | null;
  startSeed: number | null;
  status: TaskStatus | null;
};

export type TaskBoardMock = {
  /** Every `/api/tasks` request, in the order the app made them. */
  requests: BoardRequest[];
  /** The mutable mock-DB dataset; `PUT`/`DELETE` mutate it like D1 would. */
  readonly tasks: MockTask[];
};

const isTaskRequest = (pathname: string): boolean =>
  pathname === "/api/tasks" || pathname.startsWith("/api/tasks/");

const recordTaskRequest = (requests: BoardRequest[], request: Request, url: URL): void => {
  if (!isTaskRequest(url.pathname)) {
    return;
  }

  const rawPage = url.searchParams.get("page");
  const rawSeed = url.searchParams.get("startSeed");

  requests.push({
    body: request.method() === "PUT" ? request.postDataJSON() : undefined,
    method: request.method(),
    page: rawPage === null ? null : Number(rawPage),
    startSeed: rawSeed === null ? null : Number(rawSeed),
    status: url.searchParams.get("status") as TaskStatus | null,
  });
};

/**
 * Seeds the shared mock DB and installs the MSW bridge on a page.
 *
 * Call before `page.goto()`; Playwright keeps routes for the whole page.
 */
export const mockTaskBoard = async (page: Page, tasks: MockTask[]): Promise<TaskBoardMock> => {
  seedMockDb({ tasks });

  const requests: BoardRequest[] = [];

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    installLocation(request.url());
    recordTaskRequest(requests, request, url);

    const response = await fetch(request.url(), {
      body: request.postData() ?? undefined,
      headers: await requestHeaders(request),
      method: request.method(),
      redirect: "manual",
    });

    await route.fulfill({
      body:
        response.status === 204 || response.status === 304
          ? undefined
          : Buffer.from(await response.arrayBuffer()),
      headers: responseHeaders(response),
      status: response.status,
    });
  });

  return {
    requests,
    get tasks() {
      return getMockDb().tasks;
    },
  };
};
