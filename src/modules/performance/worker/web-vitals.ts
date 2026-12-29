import { sValidator } from "@hono/standard-validator";
import { logInfo, logWarn } from "~/integrations/logger";
import type { WebVitalName } from "~/modules/performance/contract";
import { rateWebVital } from "~/modules/performance/worker/budget";
import { factory } from "~/worker/factory";
import { webVitalsReportSchema } from "./contract";
import { webVitalsRateLimit } from "./rate-limit";

const roundValue = (name: WebVitalName, value: number) =>
  name === "CLS" ? Math.round(value * 1_000) / 1_000 : Math.round(value);

export const webVitalsRoute = factory
  .createApp()
  .use(webVitalsRateLimit)
  .post("/", sValidator("json", webVitalsReportSchema), (context) => {
    const requestId = context.get("requestId");
    const { connection, metrics, path } = context.req.valid("json");

    for (const metric of metrics) {
      const rating = rateWebVital(metric.name, metric.value);
      const fields = {
        requestId,
        connection,
        delta: roundValue(metric.name, metric.delta),
        id: metric.id,
        metric: metric.name,
        navigationType: metric.navigationType,
        path,
        rating,
        value: roundValue(metric.name, metric.value),
      };

      if (rating === "poor") {
        logWarn("web_vital_budget_exceeded", fields);
      } else {
        logInfo("web_vital", fields);
      }
    }

    return context.body(null, 204);
  });
