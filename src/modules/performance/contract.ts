import * as v from "valibot";
import { webVitalNames } from "./worker/budget";

export const webVitalsMetricSchema = v.object({
  name: v.picklist(webVitalNames),
  value: v.pipe(v.number(), v.finite(), v.minValue(0)),
  delta: v.pipe(v.number(), v.finite(), v.minValue(0)),
  id: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
  navigationType: v.optional(v.pipe(v.string(), v.maxLength(32))),
});

export const webVitalsReportSchema = v.object({
  path: v.pipe(v.string(), v.maxLength(512)),
  connection: v.optional(v.pipe(v.string(), v.maxLength(32))),
  metrics: v.pipe(v.array(webVitalsMetricSchema), v.minLength(1), v.maxLength(10)),
});

export const clientErrorSchema = v.object({
  name: v.pipe(v.string(), v.maxLength(128)),
  message: v.pipe(v.string(), v.maxLength(2_048)),
  stack: v.optional(v.pipe(v.string(), v.maxLength(8_192))),
});

export const clientErrorReportSchema = v.object({
  path: v.pipe(v.string(), v.maxLength(512)),
  connection: v.optional(v.pipe(v.string(), v.maxLength(32))),
  error: clientErrorSchema,
  ownerPath: v.optional(v.pipe(v.string(), v.maxLength(1_024))),
  boundaryPath: v.optional(v.pipe(v.string(), v.maxLength(1_024))),
});
