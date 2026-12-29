import { configureClientErrors } from "solid-js";
import { reportClientError } from "./modules/performance/client/report-client-errors";

configureClientErrors({ onError: reportClientError });

// Field data is always on in production; `?vitals` turns it on for a local
// build so the payload can be inspected. Loaded lazily to stay off the LCP path.
if (import.meta.env.PROD || new URLSearchParams(location.search).has("vitals")) {
  void import("./modules/performance/client/report-web-vitals.ts").then(({ reportWebVitals }) =>
    reportWebVitals(),
  );
}
