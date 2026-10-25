import { Errored, Loading, Show } from "solid-js";
import { ErrorFallback } from "./modules/common/error-fallback";
import { AuthContextProvider, useAuthContext } from "./integrations/better-auth/auth-context";
import { SignInForm } from "./modules/auth/sign-in-form";
import { I18nContextProvider } from "./integrations/i18n";
import { DashboardContainer } from "./modules/dashboard/dashboard-container";
import { HonoClientContextProvider } from "./integrations/hono-client/hono-client-context";

const AuthenticatedApp = () => {
  const { session } = useAuthContext();

  return (
    <Show when={session()} fallback={<SignInForm />}>
      <DashboardContainer />
    </Show>
  );
};

export const App = () => {
  return (
    <I18nContextProvider>
      <HonoClientContextProvider>
        <Errored fallback={ErrorFallback}>
          <Loading>
            <AuthContextProvider>
              <AuthenticatedApp />
            </AuthContextProvider>
          </Loading>
        </Errored>
      </HonoClientContextProvider>
    </I18nContextProvider>
  );
};
