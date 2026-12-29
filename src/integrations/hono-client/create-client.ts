import { hc } from "hono/client";
import { notifySessionExpired } from "../better-auth/session-events";
import type { AppType } from "../../worker";

const fetchWithSessionExpiry: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);

  if (response.status === 401) {
    notifySessionExpired();
  }

  return response;
};

export const createHonoClient = () => {
  return hc<AppType>("/", {
    fetch: fetchWithSessionExpiry,
    init: {
      // credentials: "include", // Required for sending cookies cross-origin
    },
  });
};

export type HonoClient = ReturnType<typeof createHonoClient>;
