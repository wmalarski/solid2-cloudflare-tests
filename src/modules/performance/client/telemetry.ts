/** Coarse connection class, so poor performance or errors can be blamed on the network. */
export const connectionType = () => {
  const connection = (navigator as Navigator & { connection?: { effectiveType?: string } })
    .connection;

  return connection?.effectiveType;
};

/**
 * Sends a small JSON telemetry payload without blocking the page.
 *
 * A beacon survives page teardown; when it is unavailable the request falls
 * back to a keepalive fetch. Telemetry is diagnostics, never user-facing, so
 * failures are dropped.
 */
export const sendTelemetry = (endpoint: string, payload: unknown) => {
  const body = JSON.stringify(payload);

  try {
    if (navigator.sendBeacon?.(endpoint, new Blob([body], { type: "application/json" }))) {
      return;
    }
  } catch {
    // Fall through to fetch.
  }

  void fetch(endpoint, {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => {
    // Diagnostics are never user-facing: drop failed reports.
  });
};
