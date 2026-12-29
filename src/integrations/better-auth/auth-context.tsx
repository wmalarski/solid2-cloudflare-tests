import {
  action,
  createContext,
  Errored,
  Loading,
  onSettled,
  refresh,
  useContext,
  type Component,
  type ParentProps,
} from "solid-js";
import { ErrorFallback } from "~/modules/common/error-fallback";
import { LoadingFallback } from "~/modules/common/loading-fallback";
import { createRequestResource } from "~/utils/request-resource";
import { authClient } from "./auth-client";
import { onSessionExpired } from "./session-events";

export const createSessionResource = () => {
  return createRequestResource(
    async (signal) => {
      const { data, error } = await authClient.getSession({
        fetchOptions: { signal },
      });

      if (error) {
        throw new Error(error.message || error.statusText || "Failed to load session", {
          cause: error,
        });
      }

      return data;
    },
    { name: "auth.session" },
  );
};

const createAuthContext = () => {
  const session = createSessionResource();
  let expiringSession = false;

  const expireSession = action(async function* () {
    if (expiringSession) {
      return;
    }

    expiringSession = true;

    try {
      try {
        yield authClient.signOut();
      } catch {
        // The session may already be gone; still re-read it below.
      }

      yield refresh(session);
    } finally {
      expiringSession = false;
    }
  });

  onSettled(() => {
    return onSessionExpired(() => {
      void expireSession().catch(() => {
        // The session resource owns any surfaced error.
      });
    });
  });

  return { session };
};

type AuthContextValue = ReturnType<typeof createAuthContext>;

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuthContext = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("AuthContext is not defined");
  }

  return context;
};

export const AuthContextProvider: Component<ParentProps> = (props) => {
  const value = createAuthContext();

  return (
    <Errored fallback={ErrorFallback}>
      <Loading fallback={<LoadingFallback />}>
        <AuthContext value={value}>{props.children}</AuthContext>
      </Loading>
    </Errored>
  );
};
