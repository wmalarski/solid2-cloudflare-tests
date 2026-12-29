/**
 * The Core Web Vitals the client reports and the Worker evaluates.
 *
 * Kept as a tuple so `v.picklist` can infer the union of names. The `Record`
 * in the Worker budget fails to compile if a name is added without a matching
 * budget.
 */
export const webVitalNames = ["CLS", "FCP", "INP", "LCP", "TTFB"] as const;

export type WebVitalName = (typeof webVitalNames)[number];

export type WebVitalRating = "good" | "needs-improvement" | "poor";
