import type { ComponentProps } from "@solidjs/web";
import { action, createSignal, refresh, type Component } from "solid-js";
import { authClient } from "~/integrations/better-auth/auth-client";
import { useAuthContext } from "~/integrations/better-auth/auth-context";
import { m } from "~/paraglide/messages.js";
import { Button } from "~/ui/button/button";
import { FormError } from "~/ui/form-error/form-error";
import { parseAuthException, parseFormException, type FormIssues } from "~/ui/utils/forms";

export const SignOutButton: Component = () => {
  const authContext = useAuthContext();

  const [issues, setIssues] = createSignal<FormIssues | undefined>(undefined, {
    name: "signOutButton.issues",
  });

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
      <Button>{m.auth_sign_out()}</Button>
      <FormError message={issues()?.error} />
    </form>
  );
};
