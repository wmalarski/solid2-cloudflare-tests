import type { ComponentProps } from "@solidjs/web";
import { action, createSignal, refresh, type Component } from "solid-js";
import { authClient } from "~/integrations/better-auth/auth-client";
import { useAuthContext } from "~/integrations/better-auth/auth-context";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { FormError } from "~/ui/form-error/form-error";
import { parseAuthException, parseFormException, type FormIssues } from "~/ui/utils/forms";

export const SignOutButton: Component = () => {
  const { t } = useI18n();

  const authContext = useAuthContext();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = action(function* (event) {
    event.preventDefault();
    setIssues(undefined);

    try {
      const { error } = yield authClient.signOut();

      if (error) {
        setIssues(parseAuthException(error));
        return;
      }

      yield refresh(authContext.session);
    } catch (error) {
      setIssues(parseFormException(error));
    }
  });

  return (
    <form class="flex items-center gap-2" onSubmit={onSubmit}>
      <Button>{t("auth.signOut")}</Button>
      <FormError message={issues()?.error} />
    </form>
  );
};
