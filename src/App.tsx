import { Errored, Loading, Show } from "solid-js";
import "./index.css";
import { ErrorFallback } from "./modules/common/error-fallback";
import { AuthContextProvider, useAuthContext } from "./integrations/better-auth/auth-context";
import { SignInForm } from "./modules/auth/client/sign-in-form";
import { DashboardContainer } from "./modules/dashboard/client/dashboard-container";
import { HonoClientContextProvider } from "./integrations/hono-client/hono-client-context";
import { LoadingFallback } from "./modules/common/loading-fallback";

const AuthenticatedApp = () => {
  const { session } = useAuthContext();

  return (
    <Show when={session()} fallback={<SignInForm />}>
      <DashboardContainer />
    </Show>
  );
};

export default function App() {
  return (
    <HonoClientContextProvider>
      <Errored fallback={ErrorFallback}>
        <Loading fallback={<LoadingFallback />}>
          <AuthContextProvider>
            <AuthenticatedApp />
          </AuthContextProvider>
        </Loading>
      </Errored>
    </HonoClientContextProvider>
  );
}
