import { Errored, lazy, Loading, Show } from "solid-js";
import "./index.css";
import { ErrorFallback } from "./modules/common/error-fallback";
import { AuthContextProvider, useAuthContext } from "./integrations/better-auth/auth-context";
import { SignInForm } from "./modules/auth/client/sign-in-form";
import { HonoClientContextProvider } from "./integrations/hono-client/hono-client-context";
import { LoadingFallback } from "./modules/common/loading-fallback";

const DashboardContainer = lazy(() => import("./modules/dashboard/client/dashboard-container"), {
  export: "DashboardContainer",
});

const AuthenticatedApp = () => {
  const { session } = useAuthContext();

  return (
    <Show when={session()} fallback={<SignInForm />}>
      <Errored fallback={ErrorFallback}>
        <Loading fallback={<LoadingFallback />}>
          <DashboardContainer />
        </Loading>
      </Errored>
    </Show>
  );
};

export default function App() {
  return (
    <HonoClientContextProvider>
      <AuthContextProvider>
        <AuthenticatedApp />
      </AuthContextProvider>
    </HonoClientContextProvider>
  );
}
