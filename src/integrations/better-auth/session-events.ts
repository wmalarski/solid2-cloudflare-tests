type SessionExpiredHandler = () => void;

const handlers = new Set<SessionExpiredHandler>();

/** Subscribes to centralized API 401 notifications; returns an unsubscribe function. */
export const onSessionExpired = (handler: SessionExpiredHandler) => {
  handlers.add(handler);

  return () => {
    handlers.delete(handler);
  };
};

/** Called by the Hono client fetch wrapper whenever the API answers 401. */
export const notifySessionExpired = () => {
  for (const handler of handlers) {
    handler();
  }
};
