import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from "web-vitals";
import { connectionType, sendTelemetry } from "./telemetry";

/**
 * Field data (RUM) for Core Web Vitals.
 *
 * Samples are batched and posted to `/api/rum`, where the Worker logs them and
 * flags anything over the budgets in `performance-budget.json`. Reporting is
 * best-effort: it never blocks rendering, and a failed request is swallowed.
 *
 * Enabled by `src/client-setup.ts` in production builds, or in development with
 * `?vitals` in the URL.
 */

const ENDPOINT = "/api/rum";
const FLUSH_DELAY_MS = 1_000;
const MAX_BATCH = 10;

/** The subset of a `web-vitals` metric that leaves the browser. */
type WebVitalSample = Pick<Metric, "name" | "value" | "delta" | "id" | "navigationType">;

let batch: WebVitalSample[] = [];
let timer: number | undefined;

const send = (samples: WebVitalSample[]) => {
  sendTelemetry(ENDPOINT, {
    path: location.pathname,
    connection: connectionType(),
    metrics: samples,
  });
};

const flush = () => {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }

  if (batch.length === 0) {
    return;
  }

  const samples = batch;
  batch = [];
  send(samples);
};

const enqueue = (metric: Metric) => {
  batch.push({
    name: metric.name,
    value: metric.value,
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
  });

  if (batch.length >= MAX_BATCH) {
    flush();
    return;
  }

  timer ??= window.setTimeout(flush, FLUSH_DELAY_MS);
};

export const reportWebVitals = () => {
  onCLS(enqueue);
  onFCP(enqueue);
  onINP(enqueue);
  onLCP(enqueue);
  onTTFB(enqueue);

  addEventListener("pagehide", flush, { capture: true });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flush();
    }
  });
};
