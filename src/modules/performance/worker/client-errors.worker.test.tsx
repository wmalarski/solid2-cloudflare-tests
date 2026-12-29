import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { clientErrorsRoute } from "./client-errors";

const post = (body: unknown) =>
  clientErrorsRoute.request("/", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.11" },
    body: JSON.stringify(body),
  });

const report = (overrides: Record<string, unknown> = {}) => ({
  path: "/dashboard",
  connection: "4g",
  error: {
    name: "Error",
    message: "Failed to load session",
    stack: "Error: Failed to load session\n    at auth-context.tsx:26:15",
  },
  ownerPath: "AuthContextProvider > createSessionResource",
  boundaryPath: "App",
  ...overrides,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/rum/errors", () => {
  it("accepts a report and logs a structured client error", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await post(report());

    expect(response.status).toBe(204);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"event":"client_error"'));
    const line = JSON.parse(error.mock.calls[0]?.[0] as string);
    expect(line).toMatchObject({
      level: "error",
      event: "client_error",
      path: "/dashboard",
      connection: "4g",
      ownerPath: "AuthContextProvider > createSessionResource",
      boundaryPath: "App",
      error: {
        name: "Error",
        message: "Failed to load session",
      },
    });
  });

  it("rejects malformed or oversized reports", async () => {
    expect((await post(report({ error: undefined }))).status).toBe(400);
    expect(
      (
        await post(
          report({
            error: { name: "Error", message: "x".repeat(2_049) },
          }),
        )
      ).status,
    ).toBe(400);
  });
});
