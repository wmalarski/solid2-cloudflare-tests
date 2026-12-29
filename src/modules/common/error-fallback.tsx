import { type Accessor, createMemo, onSettled } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { Card, CardBody } from "~/ui/card/card";
import { cardTitleRecipe } from "~/ui/card/card.recipe";
import { XCircleIcon } from "~/ui/icons/x-circle-icon";

const useErrorMessage = (error: Accessor<unknown>) => {
  return createMemo(
    () => {
      const value = error();
      return value instanceof Error ? value.message : String(value);
    },
    { name: "error.message" },
  );
};

export const ErrorFallback = (error: Accessor<unknown>, reset: VoidFunction) => {
  const { t } = useI18n();
  const message = useErrorMessage(error);

  onSettled(() => {
    // oxlint-disable-next-line no-console
    console.error("ERROR", error());
  });

  return (
    <div class="flex w-full justify-center pt-10">
      <Card class="w-full max-w-md" variant="bordered">
        <CardBody class="items-center">
          <XCircleIcon class="size-10 text-error" />
          <header class="flex items-center justify-between gap-2 text-error">
            <h2 class={cardTitleRecipe()}>{t("error.title")}</h2>
          </header>
          <span class="text-center">{t("error.description", { message: message() })}</span>
          <Button onClick={reset}>{t("error.reload")}</Button>
        </CardBody>
      </Card>
    </div>
  );
};

/** Compact error card for section, column and dialog boundaries. */
export const InlineErrorFallback = (error: Accessor<unknown>, reset: VoidFunction) => {
  const { t } = useI18n();
  const message = useErrorMessage(error);

  onSettled(() => {
    // oxlint-disable-next-line no-console
    console.error("ERROR", error());
  });

  return (
    <Card class="w-full" size="sm" variant="bordered">
      <CardBody class="items-center gap-2 py-4 text-center">
        <XCircleIcon class="size-6 text-error" />
        <h2 class={cardTitleRecipe()}>{t("error.title")}</h2>
        <span class="text-sm">{t("error.description", { message: message() })}</span>
        <Button onClick={reset} size="sm">
          {t("error.reload")}
        </Button>
      </CardBody>
    </Card>
  );
};
