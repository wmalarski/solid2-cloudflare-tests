import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { reportClientError } from "./report-client-errors";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("reportClientError", () => {
  it("posts serialized error details to the RUM errors endpoint", async () => {
    const beacon = vi.spyOn(navigator, "sendBeacon").mockReturnValue(true);
    vi.spyOn(console, "error").mockImplementation(() => {});

    reportClientError(new Error("boom"), {
      ownerPath: ["App", "Board"],
      boundaryPath: ["App"],
    });

    expect(beacon).toHaveBeenCalledOnce();
    const [endpoint, blob] = beacon.mock.calls[0] as [string, Blob];
    expect(endpoint).toBe("/api/rum/errors");
    expect(blob.type).toBe("application/json");

    const body = JSON.parse(await blob.text());
    expect(body).toMatchObject({
      path: location.pathname,
      error: {
        name: "Error",
        message: "boom",
      },
      ownerPath: "App > Board",
      boundaryPath: "App",
    });
    expect(body.error.stack).toContain("boom");
  });

  it("serializes non-Error values without throwing", async () => {
    const beacon = vi.spyOn(navigator, "sendBeacon").mockReturnValue(true);
    vi.spyOn(console, "error").mockImplementation(() => {});

    reportClientError("plain failure");

    const [, blob] = beacon.mock.calls[0] as [string, Blob];
    const body = JSON.parse(await blob.text());
    expect(body.error).toEqual({ name: "Error", message: "plain failure" });
  });
});
