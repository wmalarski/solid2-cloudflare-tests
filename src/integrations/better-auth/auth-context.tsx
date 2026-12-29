import {
  createContext,
  createMemo,
  Errored,
  Loading,
  onCleanup,
  useContext,
  type Component,
  type ParentProps,
} from "solid-js";
import { ErrorFallback } from "~/modules/common/error-fallback";
import { LoadingFallback } from "~/modules/common/loading-fallback";
import { authClient } from "./auth-client";

export const createSessionResource = () => {
  return createMemo(
    async () => {
      const controller = new AbortController();
      onCleanup(() => controller.abort());

      const { data, error } = await authClient.getSession({
        fetchOptions: { signal: controller.signal },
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
