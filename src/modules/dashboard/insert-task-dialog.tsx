import type { ComponentProps, JSX } from "@solidjs/web";
import { action, createSignal, createUniqueId, type Component } from "solid-js";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { TaskFields, taskFieldsSchema } from "./task-fields";
import { parseFormValidationError, transformFormData, type FormIssues } from "~/ui/utils/forms";
import * as v from "valibot";
import { useTasksContext } from "./data-contexts/tasks-context";
import {
  closeDialog,
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "~/ui/dialog/dialog";
import { PlusIcon } from "~/ui/icons/plus-icon";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { parseResponse } from "hono/client";
import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";

type FormSubmitEvent = Parameters<JSX.EventHandler<HTMLFormElement, SubmitEvent>>[0];

type InsertTaskDialogProps = {
  album: SimplifiedAlbum;
};

export const InsertTaskDialog: Component<InsertTaskDialogProps> = (props) => {
  const { t } = useI18n();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const onSubmitEnd = () => {
    closeDialog(dialogId);
  };

  return (
    <>
      <DialogTrigger color="secondary" size="sm" for={dialogId}>
        <PlusIcon class="size-4" />
        {t("currentlyPlaying.addTask.trigger")}
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("currentlyPlaying.addTask.title")}</DialogTitle>
          <DialogDescription>{t("currentlyPlaying.addTask.description")}</DialogDescription>
          <InsertTaskForm album={props.album} formId={formId} onSubmitEnd={onSubmitEnd} />
          <DialogActions>
            <DialogClose />
            <Button color="primary" form={formId} type="submit">
              {t("common.save")}
            </Button>
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

type InsertTaskFormProps = {
  formId: string;
  album: SimplifiedAlbum;
  onSubmitEnd: () => void;
};

const InsertTaskForm: Component<InsertTaskFormProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [issues, setIssues] = createSignal<FormIssues>();
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  const submit = action(function* (event: FormSubmitEvent) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const parsed = v.safeParse(
      transformFormData(taskFieldsSchema, { numbers: ["rate"] }),
      formData,
    );

    if (!parsed.success) {
      setIssues(parseFormValidationError(parsed.issues));
      return;
    }

    yield parseResponse(
      honoClient.api.tasks.$post({
        json: { albumId: props.album.id, ...parsed.output, taskId: crypto.randomUUID() },
      }),
    );

    const status = parsed.output.status;
    yield tasksContext.columns[status].reload();

    props.onSubmitEnd();
  }) as (event: FormSubmitEvent) => Promise<void>;

  // Process affordance, not a guess at server data: write it from the event
  // handler so it shows now, and clear it when the action settles.
  const onSubmit: ComponentProps<"form">["onSubmit"] = (event) => {
    setIsSubmitting(true);
    void submit(event).finally(() => setIsSubmitting(false));
  };

  return (
    <form onSubmit={onSubmit} id={props.formId}>
      <TaskFields pending={isSubmitting()} issues={issues()} />
    </form>
  );
};
