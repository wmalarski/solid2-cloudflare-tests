import type { ClientErrorContext } from "solid-js";
import { connectionType, sendTelemetry } from "./telemetry";

/**
 * Client-side error reporting.
 *
 * `configureClientErrors` (wired in `src/client-setup.ts`) hands us every error an
 * `<Errored>` boundary catches. Reports are posted to `/api/rum/errors`, where
 * the Worker logs one structured `client_error` line. Reporting is best-effort
 * and never takes the app down.
 */

const ENDPOINT = "/api/rum/errors";

// Keep payloads bounded before they cross the wire; the Worker schema enforces
// the same limits.
const MAX_NAME = 128;
const MAX_MESSAGE = 2_048;
const MAX_STACK = 8_192;
const MAX_PATH = 1_024;

const truncate = (value: string, max: number) => value.slice(0, max);

const serializeError = (error: unknown) => {
  if (error instanceof Error) {
    return {
      name: truncate(error.name || "Error", MAX_NAME),
      message: truncate(error.message || error.name || "Unknown error", MAX_MESSAGE),
      ...(error.stack ? { stack: truncate(error.stack, MAX_STACK) } : {}),
    };
  }

  let message: string;

  try {
    message = typeof error === "string" ? error : (JSON.stringify(error) ?? String(error));
  } catch {
    try {
      message = String(error);
    } catch {
      message = "Unserializable error";
    }
  }

  return {
    name: "Error",
    message: truncate(message || "Unknown error", MAX_MESSAGE),
  };
};

const joinPath = (path: string[] | undefined) =>
  path?.length ? truncate(path.join(" > "), MAX_PATH) : undefined;

export const reportClientError = (error: unknown, context: ClientErrorContext = {}) => {
  if (import.meta.env.DEV) {
    // oxlint-disable-next-line no-console
    console.error("ERROR", error);
  }

  try {
    sendTelemetry(ENDPOINT, {
      path: location.pathname,
      connection: connectionType(),
      error: serializeError(error),
      ownerPath: joinPath(context.ownerPath),
      boundaryPath: joinPath(context.boundaryPath),
    });
  } catch {
    // Error reporting must never interrupt rendering the fallback.
  }
};
