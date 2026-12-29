import { action, createSignal, type Component } from "solid-js";
import type { ComponentProps } from "@solidjs/web";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { authClient } from "~/integrations/better-auth/auth-client";
import { FormError } from "~/ui/form-error/form-error";
import { parseAuthException, parseFormException, type FormIssues } from "~/ui/utils/forms";

export const SignInForm: Component = () => {
  const { t } = useI18n();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = action(function* (event) {
    event.preventDefault();
    setIssues(undefined);

    try {
      const { error } = yield authClient.signIn.social({ provider: "spotify" });

      if (error) {
        setIssues(parseAuthException(error));
      }
    } catch (error) {
      setIssues(parseFormException(error));
    }
  });

  return (
    <form class="w-full p-10 flex flex-col items-center justify-center gap-4" onSubmit={onSubmit}>
      <FormError message={issues()?.error} />
      <Button>{t("auth.signInWithSpotify")}</Button>
    </form>
  );
};
