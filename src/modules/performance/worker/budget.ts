import budget from "../../../../performance-budget.json";
import type { WebVitalName, WebVitalRating } from "../contract";

/** `[good, poor]` boundaries from `performance-budget.json`. */
export const webVitalBudget: Record<WebVitalName, readonly number[]> = budget.webVitals;

/** Applies the same boundaries `web-vitals` uses, but from our budget file. */
export const rateWebVital = (name: WebVitalName, value: number): WebVitalRating => {
  const [good, poor] = webVitalBudget[name];

  if (value <= good) {
    return "good";
  }

  if (value <= poor) {
    return "needs-improvement";
  }

  return "poor";
};
